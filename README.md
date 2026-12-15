# TriggerMail

A full-stack gaming verification & webmail application powered by [`zerodrop-client`](https://www.npmjs.com/package/zerodrop-client). Users can sign up for an account (or launch a 1-click guest inbox), create instant or custom email addresses, and receive sign-up verification codes and confirmation links from Steam, Epic Games, Battle.net, Riot Games, and other platforms.

## Features

- **User Accounts & Instant Guest Mode**: Register with username/password + optional custom email handle, sign in, or jump straight in with a 1-click guest inbox.
- **ZeroDrop Integration (`zerodrop-client`)**:
  - Instant inbox generation via `ZeroDrop.generateInbox()`.
  - Real-time waiting via `ZeroDrop.waitForLatest()` (SSE + polling fallback).
  - Continuous background live SSE stream (`/api/inboxes/:id/stream`) pushing new emails straight to the UI.
  - Persistent SQLite email history (`node:sqlite`) so received emails stay saved even after ZeroDrop's 30-minute free retention.
- **Gaming Platform Intelligence**:
  - Auto-detects Steam, Epic Games, Battle.net, Riot Games, EA, Ubisoft, PlayStation, Xbox, Nintendo, Discord, Roblox, and Twitch.
  - Auto-extracts verification codes (including 5-character alphanumeric Steam Guard codes and 4–8 digit OTPs) and magic/verification links with 1-click copy.
  - Includes a **Gaming Signup Hub** with quick-copy + open sign-up actions and built-in simulated test emails (`Steam`, `Epic Games`, `Battle.net`, `Riot Games`).
- **Safe HTML Email Rendering**: Renders HTML emails inside a sandboxed `<iframe>` (`sandbox="allow-popups allow-popups-to-escape-sandbox"`).

## Quick Start

```bash
npm.cmd install
npm.cmd run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:3001`

## Production Build

```bash
npm.cmd run build
npm.cmd start
```

## Optional ZeroDrop API Key & Custom Domain

Out of the box, TriggerMail works with zero configuration on `@zerodrop-sandbox.online` (note: ZeroDrop's keyless sandbox limits each sender to 5 different inboxes per day).

To lift that limit and make inboxes private — or use your own custom domain if a gaming site blocks shared sandbox domains:

1. Get a free API key at [zerodrop.dev/keys](https://zerodrop.dev/keys) (or a Workspace domain at [zerodrop.dev](https://zerodrop.dev)).
2. Configure them directly in the app under **Settings** (gear icon in the bottom-left sidebar), or set them in `.env`:

```env
ZERODROP_API_KEY=zd_xxxx_...
ZERODROP_DOMAIN=mail.yourdomain.com
```
