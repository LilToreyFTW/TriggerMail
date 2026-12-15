import crypto from 'node:crypto';

export type SimulatedPlatform = 'steam' | 'epic' | 'battlenet' | 'riot';

export interface SimulatedRawEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  raw: string;
  receivedAt: string;
}

function randomDigits(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String(crypto.randomInt(0, 10));
  }
  return out;
}

function randomSteamCode(): string {
  const chars = '23456789BCDFGHJKMNPQRTVWXY';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

export function buildSimulatedEmail(platform: SimulatedPlatform, recipient: string): SimulatedRawEmail {
  const id = `sim_${crypto.randomUUID()}`;
  const receivedAt = new Date().toISOString();
  const boundary = `----TriggerMailBoundary_${crypto.randomBytes(6).toString('hex')}`;
  const token = crypto.randomBytes(16).toString('hex');

  if (platform === 'steam') {
    const code = randomSteamCode();
    const verifyUrl = `https://store.steampowered.com/account/confirmemail?token=${token}`;
    const from = 'Steam Support <noreply@steampowered.com>';
    const subject = 'Your Steam account: Access from new web or mobile device';
    const text = [
      'Dear TriggerMail Player,',
      '',
      'Here is the Steam Guard code you need to login to your account:',
      '',
      `Steam Guard code: ${code}`,
      '',
      'If you are verifying your email address for a new Steam account, click below:',
      verifyUrl,
      '',
      'The Steam Support Team',
      'https://help.steampowered.com',
    ].join('\r\n');

    const html = `
<!doctype html>
<html>
  <body style="background:#171a21;color:#c6d4df;font-family:Arial,sans-serif;padding:24px;">
    <div style="max-width:540px;margin:0 auto;background:#1b2838;border-radius:8px;padding:28px;border:1px solid #2a475e;">
      <div style="font-size:12px;letter-spacing:2px;color:#66c0f4;font-weight:bold;margin-bottom:12px;">STEAM GUARD</div>
      <h2 style="margin:0 0 12px;color:#ffffff;">Verify your Steam account</h2>
      <p style="margin:0 0 18px;line-height:1.5;">Use the Steam Guard code below to finish creating or signing into your Steam account:</p>
      <div style="background:#0e141b;border:1px solid #66c0f4;border-radius:6px;padding:16px;text-align:center;font-size:28px;font-weight:bold;letter-spacing:6px;color:#66c0f4;font-family:monospace;">
        ${code}
      </div>
      <p style="margin:20px 0 12px;">Or confirm directly via your verification link:</p>
      <a href="${verifyUrl}" style="display:inline-block;background:#66c0f4;color:#0e141b;font-weight:bold;text-decoration:none;padding:11px 20px;border-radius:4px;">Verify Email Address</a>
      <p style="margin-top:24px;font-size:12px;color:#8f98a0;">Simulated sample message for testing TriggerMail.</p>
    </div>
  </body>
</html>`.trim();

    return {
      id,
      from,
      to: recipient,
      subject,
      receivedAt,
      raw: buildMime({ from, to: recipient, subject, boundary, text, html }),
    };
  }

  if (platform === 'epic') {
    const code = randomDigits(6);
    const from = 'Epic Games <help@acct.epicgames.com>';
    const subject = `Your Epic Games verification code is ${code}`;
    const text = [
      'Hello,',
      '',
      'Please use the security code below to verify your Epic Games account email address:',
      '',
      `Verification code: ${code}`,
      '',
      'This code will expire in 10 minutes.',
      '',
      'Thank you,',
      'Epic Games Player Support',
    ].join('\r\n');

    const html = `
<!doctype html>
<html>
  <body style="background:#121212;color:#f5f5f5;font-family:Arial,sans-serif;padding:24px;">
    <div style="max-width:540px;margin:0 auto;background:#202020;border-radius:8px;padding:28px;border:1px solid #333;">
      <div style="font-size:12px;letter-spacing:2px;color:#0078f2;font-weight:bold;margin-bottom:10px;">EPIC GAMES</div>
      <h2 style="margin:0 0 12px;color:#ffffff;">Email Verification</h2>
      <p style="margin:0 0 18px;color:#cccccc;">Enter this 6-digit security code on the Epic Games sign-up screen:</p>
      <div style="background:#121212;border:1px solid #0078f2;border-radius:6px;padding:16px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:8px;color:#ffffff;font-family:monospace;">
        ${code}
      </div>
      <p style="margin-top:24px;font-size:12px;color:#999999;">Simulated sample message for testing TriggerMail.</p>
    </div>
  </body>
</html>`.trim();

    return {
      id,
      from,
      to: recipient,
      subject,
      receivedAt,
      raw: buildMime({ from, to: recipient, subject, boundary, text, html }),
    };
  }

  if (platform === 'battlenet') {
    const code = randomDigits(6);
    const verifyUrl = `https://account.battle.net/verify?token=${token}`;
    const from = 'Blizzard Entertainment <noreply@battle.net>';
    const subject = 'Battle.net Account Verification Code';
    const text = [
      'Greetings,',
      '',
      'Use the verification code below to confirm your Battle.net account:',
      '',
      `Security Code: ${code}`,
      '',
      `Confirm your email link: ${verifyUrl}`,
      '',
      'Blizzard Entertainment',
    ].join('\r\n');

    const html = `
<!doctype html>
<html>
  <body style="background:#0b111b;color:#d6e4f0;font-family:Arial,sans-serif;padding:24px;">
    <div style="max-width:540px;margin:0 auto;background:#132033;border-radius:8px;padding:28px;border:1px solid #1e4268;">
      <div style="font-size:12px;letter-spacing:2px;color:#00aeff;font-weight:bold;margin-bottom:10px;">BATTLE.NET</div>
      <h2 style="margin:0 0 12px;color:#ffffff;">Confirm Your Battle.net Account</h2>
      <p style="margin:0 0 16px;">Enter the following verification code to finish setting up your Battle.net email:</p>
      <div style="background:#0b111b;border:1px solid #00aeff;border-radius:6px;padding:16px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:8px;color:#00aeff;font-family:monospace;">
        ${code}
      </div>
      <p style="margin:20px 0 12px;">You can also click below to confirm directly:</p>
      <a href="${verifyUrl}" style="display:inline-block;background:#00aeff;color:#06121e;font-weight:bold;text-decoration:none;padding:11px 20px;border-radius:4px;">Verify Battle.net Email</a>
      <p style="margin-top:24px;font-size:12px;color:#8fa6bd;">Simulated sample message for testing TriggerMail.</p>
    </div>
  </body>
</html>`.trim();

    return {
      id,
      from,
      to: recipient,
      subject,
      receivedAt,
      raw: buildMime({ from, to: recipient, subject, boundary, text, html }),
    };
  }

  // riot
  const code = randomDigits(6);
  const from = 'Riot Games <noreply@mail.accounts.riotgames.com>';
  const subject = 'Riot Games Login & Sign-Up Verification Code';
  const text = [
    'Hey player,',
    '',
    'Here is your Riot Games verification code:',
    '',
    `Verification code: ${code}`,
    '',
    'Riot Games',
  ].join('\r\n');

  const html = `
<!doctype html>
<html>
  <body style="background:#111111;color:#f0f0f0;font-family:Arial,sans-serif;padding:24px;">
    <div style="max-width:540px;margin:0 auto;background:#1c1c1c;border-radius:8px;padding:28px;border:1px solid #d13639;">
      <div style="font-size:12px;letter-spacing:2px;color:#eb0029;font-weight:bold;margin-bottom:10px;">RIOT GAMES</div>
      <h2 style="margin:0 0 12px;color:#ffffff;">Account Verification Code</h2>
      <p style="margin:0 0 18px;color:#cccccc;">Use this code to verify your Riot Account:</p>
      <div style="background:#111111;border:1px solid #eb0029;border-radius:6px;padding:16px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:8px;color:#ffffff;font-family:monospace;">
        ${code}
      </div>
      <p style="margin-top:24px;font-size:12px;color:#999999;">Simulated sample message for testing TriggerMail.</p>
    </div>
  </body>
</html>`.trim();

  return {
    id,
    from,
    to: recipient,
    subject,
    receivedAt,
    raw: buildMime({ from, to: recipient, subject, boundary, text, html }),
  };
}

function buildMime(opts: {
  from: string;
  to: string;
  subject: string;
  boundary: string;
  text: string;
  html: string;
}): string {
  return [
    `From: ${opts.from}`,
    `To: ${opts.to}`,
    `Subject: ${opts.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${opts.boundary}"`,
    '',
    `--${opts.boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    '',
    opts.text,
    '',
    `--${opts.boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    '',
    opts.html,
    '',
    `--${opts.boundary}--`,
  ].join('\r\n');
}
