export interface GamingPlatformInfo {
  id: string;
  name: string;
  shortLabel: string;
  color: string;
  bgTint: string;
  borderTint: string;
  signupUrl: string;
  verificationType: string;
  description: string;
}

export const GAMING_PLATFORMS: GamingPlatformInfo[] = [
  {
    id: 'steam',
    name: 'Steam',
    shortLabel: 'STEAM',
    color: '#66c0f4',
    bgTint: 'rgba(102, 192, 244, 0.14)',
    borderTint: 'rgba(102, 192, 244, 0.35)',
    signupUrl: 'https://store.steampowered.com/join/',
    verificationType: '5-char Steam Guard code & confirm link',
    description: 'Valve Steam account creation, Steam Guard codes, and device confirmations.',
  },
  {
    id: 'epic',
    name: 'Epic Games',
    shortLabel: 'EPIC',
    color: '#e2e8f0',
    bgTint: 'rgba(226, 232, 240, 0.12)',
    borderTint: 'rgba(226, 232, 240, 0.30)',
    signupUrl: 'https://www.epicgames.com/id/register',
    verificationType: '6-digit verification code',
    description: 'Epic Games Store, Fortnite, and Unreal Engine account verification.',
  },
  {
    id: 'battlenet',
    name: 'Battle.net',
    shortLabel: 'B.NET',
    color: '#00aeff',
    bgTint: 'rgba(0, 174, 255, 0.14)',
    borderTint: 'rgba(0, 174, 255, 0.35)',
    signupUrl: 'https://account.battle.net/creation/',
    verificationType: '6-digit Blizzard code & confirm link',
    description: 'Blizzard Battle.net registration for Overwatch, Diablo, and World of Warcraft.',
  },
  {
    id: 'riot',
    name: 'Riot Games',
    shortLabel: 'RIOT',
    color: '#f43f5e',
    bgTint: 'rgba(244, 63, 94, 0.14)',
    borderTint: 'rgba(244, 63, 94, 0.35)',
    signupUrl: 'https://auth.riotgames.com/',
    verificationType: '6-digit security code',
    description: 'Riot Account sign-up and 2FA login codes for VALORANT and League of Legends.',
  },
  {
    id: 'ea',
    name: 'EA App',
    shortLabel: 'EA',
    color: '#fb923c',
    bgTint: 'rgba(251, 146, 60, 0.14)',
    borderTint: 'rgba(251, 146, 60, 0.35)',
    signupUrl: 'https://www.ea.com/register',
    verificationType: '6-digit EA verification code',
    description: 'Electronic Arts account creation for Apex Legends, EA FC, and Battlefield.',
  },
  {
    id: 'ubisoft',
    name: 'Ubisoft Connect',
    shortLabel: 'UBI',
    color: '#818cf8',
    bgTint: 'rgba(129, 140, 248, 0.14)',
    borderTint: 'rgba(129, 140, 248, 0.35)',
    signupUrl: 'https://account.ubisoft.com/',
    verificationType: '6-digit code & email confirm',
    description: 'Ubisoft Connect registration for Rainbow Six Siege and Assassin’s Creed.',
  },
  {
    id: 'playstation',
    name: 'PlayStation',
    shortLabel: 'PSN',
    color: '#3b82f6',
    bgTint: 'rgba(59, 130, 246, 0.14)',
    borderTint: 'rgba(59, 130, 246, 0.35)',
    signupUrl: 'https://www.playstation.com/',
    verificationType: 'Verification link',
    description: 'PlayStation Network account verification and security alerts.',
  },
  {
    id: 'xbox',
    name: 'Xbox / Microsoft',
    shortLabel: 'XBOX',
    color: '#22c55e',
    bgTint: 'rgba(34, 197, 94, 0.14)',
    borderTint: 'rgba(34, 197, 94, 0.35)',
    signupUrl: 'https://signup.live.com/',
    verificationType: '4–7 digit Microsoft security code',
    description: 'Xbox Live & Microsoft Gaming account verification codes.',
  },
  {
    id: 'nintendo',
    name: 'Nintendo',
    shortLabel: 'NINT',
    color: '#ef4444',
    bgTint: 'rgba(239, 68, 68, 0.14)',
    borderTint: 'rgba(239, 68, 68, 0.35)',
    signupUrl: 'https://accounts.nintendo.com/register',
    verificationType: '4-digit Nintendo verification code',
    description: 'Nintendo Account sign-up codes for Switch Online and eShop.',
  },
  {
    id: 'discord',
    name: 'Discord',
    shortLabel: 'DISC',
    color: '#6366f1',
    bgTint: 'rgba(99, 102, 241, 0.14)',
    borderTint: 'rgba(99, 102, 241, 0.35)',
    signupUrl: 'https://discord.com/register',
    verificationType: 'Verify email magic link',
    description: 'Discord gaming community registration and new-location verification.',
  },
  {
    id: 'roblox',
    name: 'Roblox',
    shortLabel: 'RBLX',
    color: '#94a3b8',
    bgTint: 'rgba(148, 163, 184, 0.14)',
    borderTint: 'rgba(148, 163, 184, 0.35)',
    signupUrl: 'https://www.roblox.com/',
    verificationType: 'Email verification link / code',
    description: 'Roblox account email verification and 2-step login codes.',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    shortLabel: 'TWCH',
    color: '#a855f7',
    bgTint: 'rgba(168, 85, 247, 0.14)',
    borderTint: 'rgba(168, 85, 247, 0.35)',
    signupUrl: 'https://www.twitch.tv/signup',
    verificationType: '6-digit Twitch login code',
    description: 'Twitch sign-up and Prime Gaming Drops account verification.',
  },
];

export function getPlatformMeta(platformId: string): GamingPlatformInfo {
  const found = GAMING_PLATFORMS.find((p) => p.id === platformId.toLowerCase());
  if (found) return found;
  return {
    id: 'other',
    name: 'Other / General',
    shortLabel: 'MAIL',
    color: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.12)',
    borderTint: 'rgba(56, 189, 248, 0.3)',
    signupUrl: '',
    verificationType: 'OTP / Magic Link',
    description: 'General incoming verification or newsletter email.',
  };
}
