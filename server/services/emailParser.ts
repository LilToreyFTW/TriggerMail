import { simpleParser } from 'mailparser';

export function detectGamingPlatform(from: string, subject: string, body: string): string {
  const haystack = `${from}\n${subject}\n${body}`.toLowerCase();

  if (
    haystack.includes('steampowered.com') ||
    haystack.includes('valvesoftware.com') ||
    haystack.includes('steam guard') ||
    /\bsteam\b/.test(haystack)
  ) {
    return 'steam';
  }
  if (haystack.includes('epicgames.com') || haystack.includes('epic games')) {
    return 'epic';
  }
  if (
    haystack.includes('blizzard.com') ||
    haystack.includes('battle.net') ||
    haystack.includes('battlenet')
  ) {
    return 'battlenet';
  }
  if (
    haystack.includes('riotgames.com') ||
    haystack.includes('riot games') ||
    haystack.includes('valorant') ||
    haystack.includes('league of legends')
  ) {
    return 'riot';
  }
  if (haystack.includes('ea.com') || haystack.includes('electronic arts')) {
    return 'ea';
  }
  if (haystack.includes('ubisoft.com') || haystack.includes('uplay')) {
    return 'ubisoft';
  }
  if (haystack.includes('playstation.com') || haystack.includes('sonyentertainmentnetwork')) {
    return 'playstation';
  }
  if (
    haystack.includes('xbox.com') ||
    haystack.includes('accountprotection.microsoft.com') ||
    /\bxbox\b/.test(haystack)
  ) {
    return 'xbox';
  }
  if (haystack.includes('nintendo.com') || haystack.includes('nintendo.net')) {
    return 'nintendo';
  }
  if (haystack.includes('discord.com') || haystack.includes('discordapp.com')) {
    return 'discord';
  }
  if (haystack.includes('roblox.com')) {
    return 'roblox';
  }
  if (haystack.includes('rockstargames.com')) {
    return 'rockstar';
  }
  if (haystack.includes('twitch.tv')) {
    return 'twitch';
  }
  return 'other';
}

export function extractEnhancedOtp(
  platform: string,
  existingOtp: string | null,
  subject: string,
  textBody: string
): string | null {
  if (existingOtp && existingOtp.trim()) {
    return existingOtp.trim();
  }

  const combined = `${subject}\n${textBody}`;

  // Steam Guard codes are typically 5 uppercase alphanumeric characters (e.g. K7X2M)
  if (platform === 'steam' || /steam\s*guard|access\s*code/i.test(combined)) {
    const labeledSteam = combined.match(
      /(?:steam\s*guard\s*code|access\s*code|login\s*code|verification\s*code)\s*[:\-]?\s*\n*\s*([A-Z0-9]{5})\b/i
    );
    if (labeledSteam?.[1]) {
      return labeledSteam[1].toUpperCase();
    }

    const standaloneLines = textBody.split(/\r?\n/).map((l) => l.trim());
    for (const line of standaloneLines) {
      if (/^[A-Z0-9]{5}$/.test(line) && /[A-Z]/.test(line)) {
        return line;
      }
    }
  }

  // General 4-8 digit OTP near code/verification context
  const contextMatch = combined.match(
    /(?:verification\s*code|security\s*code|one-?time\s*(?:code|password|passcode)|login\s*code|passcode|pin|otp|code\s*is)\s*[:\-]?\s*\n*\s*(\d{4,8})\b/i
  );
  if (contextMatch?.[1]) {
    return contextMatch[1];
  }

  // Standalone 6-digit line fallback
  const lines = textBody.split(/\r?\n/).map((l) => l.trim());
  for (const line of lines) {
    if (/^\d{6}$/.test(line)) {
      return line;
    }
  }

  return null;
}

const VERIFY_LINK_KEYWORDS =
  /(verify|confirm|activate|validate|token=|auth|login|signin|sign-in|signup|email|account|magic)/i;
const EXCLUDE_LINK_KEYWORDS =
  /(unsubscribe|privacy|terms|support\.|help\.|logo|icon|facebook|twitter|x\.com|instagram|youtube|discord\.gg|\.png|\.jpg|\.jpeg|\.gif|\.svg|fonts\.googleapis)/i;

export function extractEnhancedMagicLink(
  existingLink: string | null,
  textBody: string,
  htmlBody: string
): string | null {
  if (existingLink && existingLink.trim()) {
    return existingLink.trim();
  }

  const candidates: string[] = [];
  const urlRegex = /https?:\/\/[^\s"'<>()]+/gi;

  for (const source of [htmlBody, textBody]) {
    if (!source) continue;
    const matches = source.match(urlRegex) || [];
    for (const rawUrl of matches) {
      const cleaned = rawUrl.replace(/[.,;!?]+$/, '');
      if (!candidates.includes(cleaned)) {
        candidates.push(cleaned);
      }
    }
  }

  for (const url of candidates) {
    if (EXCLUDE_LINK_KEYWORDS.test(url)) continue;
    if (VERIFY_LINK_KEYWORDS.test(url)) {
      return url;
    }
  }

  return null;
}

export async function parseRawEmail(
  raw: string,
  fallbackBody: string
): Promise<{ textBody: string; htmlBody: string; subject?: string; from?: string }> {
  const looksMime =
    raw &&
    (raw.includes('Content-Type:') ||
      raw.includes('MIME-Version:') ||
      /^From:\s/im.test(raw) ||
      /^Subject:\s/im.test(raw));

  if (!looksMime) {
    const cleanText = (fallbackBody || raw || '').trim();
    return {
      textBody: cleanText,
      htmlBody: '',
    };
  }

  try {
    const parsed = await simpleParser(raw);
    const textBody = (parsed.text || fallbackBody || '').trim();
    const htmlBody = typeof parsed.html === 'string' ? parsed.html.trim() : '';
    const subject = parsed.subject?.trim();
    const from = parsed.from?.text?.trim();
    return {
      textBody: textBody || stripHtmlTags(htmlBody),
      htmlBody,
      subject,
      from,
    };
  } catch {
    const cleanText = (fallbackBody || raw || '').trim();
    return {
      textBody: cleanText,
      htmlBody: '',
    };
  }
}

function stripHtmlTags(html: string): string {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeHtmlForSandbox(html: string): string {
  if (!html) return '';
  // Defense-in-depth: strip scripts & inline event handlers even though iframe sandbox omits allow-scripts
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  const baseTag = '<base target="_blank" rel="noopener noreferrer">';
  const defaultStyle =
    '<style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;margin:0;padding:16px;color:#0f172a;background:#ffffff;line-height:1.5;word-break:break-word;}img{max-width:100%;height:auto;}a{color:#0284c7;}</style>';

  if (/<head[^>]*>/i.test(withoutScripts)) {
    return withoutScripts.replace(/<head[^>]*>/i, (match) => `${match}${baseTag}${defaultStyle}`);
  }
  return `<!doctype html><html><head><meta charset="utf-8">${baseTag}${defaultStyle}</head><body>${withoutScripts}</body></html>`;
}
