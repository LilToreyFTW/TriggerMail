import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../server/index';

interface TestClient {
  request(
    method: string,
    urlPath: string,
    body?: unknown
  ): Promise<{ status: number; json: Record<string, any> }>;
}

function makeClient(baseUrl: string): TestClient {
  let cookieHeader = '';

  return {
    async request(method: string, urlPath: string, body?: unknown) {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (cookieHeader) {
        headers['Cookie'] = cookieHeader;
      }

      const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      const setCookie = res.headers.get('set-cookie');
      if (setCookie) {
        cookieHeader = setCookie.split(';')[0];
      }

      const text = await res.text();
      const json = text ? (JSON.parse(text) as Record<string, any>) : {};
      return { status: res.status, json };
    },
  };
}

test('TriggerMail API end-to-end suite', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'triggermail-test-'));
  const dbPath = path.join(tempDir, 'test.db');

  const { app, db } = createApp({ dbPath });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const user1 = makeClient(baseUrl);
  const user2 = makeClient(baseUrl);
  let primaryInboxId = '';

  await t.test('1. Register creates user + initial ZeroDrop inbox and authenticates /me', async () => {
    const reg = await user1.request('POST', '/api/auth/register', {
      username: 'player_one',
      password: 'password123',
    });

    assert.equal(reg.status, 201);
    assert.equal(reg.json.user.username, 'player_one');
    assert.equal(reg.json.inboxes.length, 1);
    assert.match(reg.json.inboxes[0].address, /@zerodrop-sandbox\.online$/);
    primaryInboxId = reg.json.inboxes[0].id;

    const me = await user1.request('GET', '/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.json.user.username, 'player_one');
    assert.equal(me.json.inboxes.length, 1);
  });

  await t.test('2. Create random & custom inboxes and reject duplicate custom handle', async () => {
    const randRes = await user1.request('POST', '/api/inboxes', {
      mode: 'random',
      platform: 'epic',
      label: 'Epic Alt',
    });
    assert.equal(randRes.status, 201);
    assert.match(randRes.json.inbox.address, /@zerodrop-sandbox\.online$/);
    assert.equal(randRes.json.inbox.platform, 'epic');

    const customRes = await user1.request('POST', '/api/inboxes', {
      mode: 'custom',
      handle: 'steam.hero.99',
      platform: 'steam',
      label: 'Steam Main',
    });
    assert.equal(customRes.status, 201);
    assert.equal(customRes.json.inbox.address, 'steam.hero.99@zerodrop-sandbox.online');

    const dupRes = await user1.request('POST', '/api/inboxes', {
      mode: 'custom',
      handle: 'steam.hero.99',
    });
    assert.equal(dupRes.status, 409);
  });

  await t.test('3. Simulate Steam, Epic, and Battle.net emails with OTP & magic link extraction', async () => {
    const steamRes = await user1.request('POST', `/api/inboxes/${primaryInboxId}/simulate`, {
      platform: 'steam',
    });
    assert.equal(steamRes.status, 201);
    assert.equal(steamRes.json.email.platform, 'steam');
    assert.match(steamRes.json.email.otp, /^[A-Z0-9]{5}$/);
    assert.match(steamRes.json.email.magicLink, /^https:\/\/store\.steampowered\.com/);
    assert.ok(steamRes.json.email.htmlBody.includes('STEAM GUARD'));
    assert.ok(steamRes.json.email.textBody.includes('Steam Guard code'));

    const epicRes = await user1.request('POST', `/api/inboxes/${primaryInboxId}/simulate`, {
      platform: 'epic',
    });
    assert.equal(epicRes.status, 201);
    assert.equal(epicRes.json.email.platform, 'epic');
    assert.match(epicRes.json.email.otp, /^\d{6}$/);

    const bnetRes = await user1.request('POST', `/api/inboxes/${primaryInboxId}/simulate`, {
      platform: 'battlenet',
    });
    assert.equal(bnetRes.status, 201);
    assert.equal(bnetRes.json.email.platform, 'battlenet');
    assert.match(bnetRes.json.email.otp, /^\d{6}$/);
    assert.match(bnetRes.json.email.magicLink, /^https:\/\/account\.battle\.net/);
  });

  await t.test('4. List, update, delete emails and enforce user isolation', async () => {
    const listRes = await user1.request('GET', `/api/emails?inboxId=${primaryInboxId}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json.emails.length, 3);

    const targetEmailId = listRes.json.emails[0].id;
    const patchRes = await user1.request('PATCH', `/api/emails/${targetEmailId}`, {
      isRead: true,
      isStarred: true,
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.json.email.isRead, true);
    assert.equal(patchRes.json.email.isStarred, true);

    // Second user registers and cannot read or delete user1's inbox/emails
    const reg2 = await user2.request('POST', '/api/auth/guest');
    assert.equal(reg2.status, 201);

    const isolatedEmails = await user2.request('GET', `/api/emails?inboxId=${primaryInboxId}`);
    assert.equal(isolatedEmails.status, 404);

    const isolatedPatch = await user2.request('PATCH', `/api/emails/${targetEmailId}`, {
      isRead: false,
    });
    assert.equal(isolatedPatch.status, 404);

    const delRes = await user1.request('DELETE', `/api/emails/${targetEmailId}`);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.json.ok, true);
  });

  await t.test('5. Live ZeroDrop sync and settings validation', async () => {
    const syncRes = await user1.request('POST', `/api/inboxes/${primaryInboxId}/sync`);
    assert.equal(syncRes.status, 200);
    assert.ok(Array.isArray(syncRes.json.emails));

    const getSettings = await user1.request('GET', '/api/settings');
    assert.equal(getSettings.status, 200);
    assert.equal(getSettings.json.config.domain, 'zerodrop-sandbox.online');

    const badDomain = await user1.request('PUT', '/api/settings', {
      domain: 'not a valid domain!!',
    });
    assert.equal(badDomain.status, 400);

    const badKey = await user1.request('PUT', '/api/settings', {
      apiKey: 'bad\nkey',
    });
    assert.equal(badKey.status, 400);
  });

  await t.test('6. Restore inboxes endpoint and Vercel serverless entrypoint export', async () => {
    const restoreRes = await user1.request('POST', '/api/inboxes/restore', {
      inboxes: [
        { address: 'steam.hero.99@zerodrop-sandbox.online', label: 'Duplicate', platform: 'steam' },
        { address: 'restored-gaming-01@zerodrop-sandbox.online', label: 'Restored', platform: 'riot' },
      ],
    });
    assert.equal(restoreRes.status, 200);
    const addresses = restoreRes.json.inboxes.map((i: { address: string }) => i.address);
    assert.ok(addresses.includes('restored-gaming-01@zerodrop-sandbox.online'));
    assert.equal(
      addresses.filter((a: string) => a === 'steam.hero.99@zerodrop-sandbox.online').length,
      1
    );

    const prevDbPath = process.env.DB_PATH;
    process.env.DB_PATH = path.join(tempDir, 'vercel-entry.db');
    let vercelDb: { close(): void } | undefined;
    try {
      const vercelMod = await import('../api/index');
      vercelDb = vercelMod.db;
      assert.equal(typeof vercelMod.default, 'function');
    } finally {
      vercelDb?.close();
      if (prevDbPath === undefined) {
        delete process.env.DB_PATH;
      } else {
        process.env.DB_PATH = prevDbPath;
      }
    }
  });
});
