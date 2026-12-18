/**
 * OpalTrack — Smart App & Website Auto-Categorization Engine
 * Categorizes Windows executables and domains into German-labeled categories
 * with productivity scores (for Focus Score calculation).
 */

const CATEGORIES = {
  productivity: {
    id: 'productivity',
    label: 'Produktivität',
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.14)',
    score: 1.0,
    description: 'Schreiben, Tabellen, Planung & Notizen'
  },
  development: {
    id: 'development',
    label: 'Entwicklung',
    color: '#8B5CF6',
    bg: 'rgba(139, 92, 246, 0.15)',
    score: 1.0,
    description: 'IDEs, Terminals, Git & Dev-Tools'
  },
  communication: {
    id: 'communication',
    label: 'Kommunikation',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.14)',
    score: 0.45,
    description: 'E-Mail, Chat & Video-Meetings'
  },
  social: {
    id: 'social',
    label: 'Social Media',
    color: '#F472B6',
    bg: 'rgba(244, 114, 182, 0.15)',
    score: -0.6,
    description: 'Feeds, Kurzvideos & Netzwerke'
  },
  entertainment: {
    id: 'entertainment',
    label: 'Unterhaltung',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.15)',
    score: -0.45,
    description: 'Streaming, Videos, Musik & Podcasts'
  },
  gaming: {
    id: 'gaming',
    label: 'Gaming',
    color: '#FB7185',
    bg: 'rgba(251, 113, 133, 0.15)',
    score: -0.5,
    description: 'Spiele & Launcher'
  },
  browser: {
    id: 'browser',
    label: 'Browser',
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.14)',
    score: 0.1,
    description: 'Allgemeines Surfen'
  },
  other: {
    id: 'other',
    label: 'Sonstiges',
    color: '#A1A1AA',
    bg: 'rgba(161, 161, 170, 0.14)',
    score: 0.0,
    description: 'System-Tools & Sonstiges'
  }
};

const APP_FRIENDLY_NAMES = {
  'code': 'Visual Studio Code',
  'cursor': 'Cursor',
  'devenv': 'Visual Studio',
  'idea64': 'IntelliJ IDEA',
  'pycharm64': 'PyCharm',
  'webstorm64': 'WebStorm',
  'rider64': 'Rider',
  'windowsterminal': 'Windows Terminal',
  'powershell': 'PowerShell',
  'pwsh': 'PowerShell',
  'cmd': 'Eingabeaufforderung',
  'wt': 'Windows Terminal',
  'git-bash': 'Git Bash',
  'chrome': 'Google Chrome',
  'msedge': 'Microsoft Edge',
  'firefox': 'Mozilla Firefox',
  'brave': 'Brave Browser',
  'opera': 'Opera',
  'operagx': 'Opera GX',
  'vivaldi': 'Vivaldi',
  'arc': 'Arc Browser',
  'discord': 'Discord',
  'slack': 'Slack',
  'teams': 'Microsoft Teams',
  'ms-teams': 'Microsoft Teams',
  'zoom': 'Zoom',
  'telegram': 'Telegram',
  'whatsapp': 'WhatsApp',
  'outlook': 'Microsoft Outlook',
  'thunderbird': 'Thunderbird',
  'signal': 'Signal',
  'notion': 'Notion',
  'obsidian': 'Obsidian',
  'onenote': 'OneNote',
  'winword': 'Microsoft Word',
  'excel': 'Microsoft Excel',
  'powerpnt': 'PowerPoint',
  'figma': 'Figma',
  'adobe photoshop': 'Photoshop',
  'photoshop': 'Photoshop',
  'illustrator': 'Illustrator',
  'premiere': 'Premiere Pro',
  'afterfx': 'After Effects',
  'blender': 'Blender',
  'spotify': 'Spotify',
  'vlc': 'VLC Media Player',
  'mpv': 'mpv',
  'netflix': 'Netflix',
  'steam': 'Steam',
  'steamwebhelper': 'Steam',
  'epicgameslauncher': 'Epic Games',
  'battle.net': 'Battle.net',
  'riotclientservices': 'Riot Client',
  'valorant': 'VALORANT',
  'valorant-win64-shipping': 'VALORANT',
  'cs2': 'Counter-Strike 2',
  'minecraft': 'Minecraft',
  'javaw': 'Minecraft / Java',
  'fortniteclient-win64-shipping': 'Fortnite',
  'gta5': 'GTA V',
  'cyberpunk2077': 'Cyberpunk 2077',
  'explorer': 'Windows Explorer',
  'notepad': 'Editor',
  'notepad++': 'Notepad++',
  'calc': 'Rechner',
  'taskmgr': 'Task-Manager',
  'obs64': 'OBS Studio'
};

const APP_CATEGORY_RULES = [
  { category: 'development', keys: ['code', 'cursor', 'devenv', 'idea', 'pycharm', 'webstorm', 'rider', 'clion', 'goland', 'phpstorm', 'sublime', 'neovim', 'nvim', 'vim', 'terminal', 'powershell', 'pwsh', 'cmd', 'wt', 'bash', 'wsl', 'docker', 'postman', 'insomnia', 'githubdesktop', 'sourcetree', 'gitkraken', 'dbeaver', 'pgadmin', 'androidstudio', 'unity', 'unreal', 'godot'] },
  { category: 'productivity', keys: ['notion', 'obsidian', 'onenote', 'evernote', 'winword', 'excel', 'powerpnt', 'acrobat', 'figma', 'photoshop', 'illustrator', 'indesign', 'premiere', 'afterfx', 'blender', 'canva', 'todoist', 'ticktick', 'linear', 'logseq', 'roam', 'libreoffice', 'soffice', 'notepad++', 'typora', 'keepass', 'bitwarden', '1password'] },
  { category: 'communication', keys: ['discord', 'slack', 'teams', 'ms-teams', 'zoom', 'telegram', 'whatsapp', 'outlook', 'thunderbird', 'signal', 'skype', 'webex', 'element', 'mail', 'hxoutlook'] },
  { category: 'entertainment', keys: ['spotify', 'vlc', 'mpv', 'netflix', 'primevideo', 'disneyplus', 'itunes', 'foobar', 'aimp', 'audacity', 'plex', 'kodi', 'twitch', 'obs64', 'medal'] },
  { category: 'gaming', keys: ['steam', 'epicgames', 'battle.net', 'riotclient', 'valorant', 'cs2', 'csgo', 'minecraft', 'fortnite', 'gta5', 'cyberpunk', 'eldenring', 'league', 'dota2', 'apex', 'overwatch', 'rocketleague', 'roblox', 'ubisoft', 'eaapp', 'gog', 'playnite'] },
  { category: 'browser', keys: ['chrome', 'msedge', 'firefox', 'brave', 'opera', 'operagx', 'vivaldi', 'arc', 'safari', 'chromium', 'zen'] },
  { category: 'social', keys: ['instagram', 'tiktok', 'twitter', 'facebook', 'snapchat', 'threads'] }
];

const DOMAIN_CATEGORY_RULES = [
  { category: 'development', keys: ['github.com', 'gitlab.com', 'stackoverflow.com', 'stackexchange.com', 'npmjs.com', 'pypi.org', 'developer.mozilla.org', 'docs.rs', 'localhost', '127.0.0.1', 'vercel.com', 'netlify.com', 'cloudflare.com', 'firebase.google.com', 'console.cloud.google.com', 'aws.amazon.com', 'codepen.io', 'codesandbox.io', 'replit.com', 'cursor.com', 'linear.app', 'jira', 'bitbucket.org', 'hub.docker.com', 'supabase.com', 'prisma.io', 'tailwindcss.com'] },
  { category: 'productivity', keys: ['notion.so', 'figma.com', 'canva.com', 'docs.google.com', 'sheets.google.com', 'slides.google.com', 'drive.google.com', 'calendar.google.com', 'chatgpt.com', 'chat.openai.com', 'claude.ai', 'gemini.google.com', 'perplexity.ai', 'deepl.com', 'wikipedia.org', 'overleaf.com', 'miro.com', 'trello.com', 'asana.com', 'airtable.com', 'obsidian.md', 'coursera.org', 'udemy.com', 'khanacademy.org', 'linkedin.com'] },
  { category: 'communication', keys: ['mail.google.com', 'gmail.com', 'outlook.live.com', 'outlook.office.com', 'web.whatsapp.com', 'web.telegram.org', 'discord.com', 'slack.com', 'teams.microsoft.com', 'meet.google.com', 'zoom.us', 'gmx.net', 'web.de', 'proton.me'] },
  { category: 'social', keys: ['instagram.com', 'tiktok.com', 'x.com', 'twitter.com', 'facebook.com', 'reddit.com', 'threads.net', 'snapchat.com', 'pinterest.com', 'bere.al', 'tumblr.com', '9gag.com'] },
  { category: 'entertainment', keys: ['youtube.com', 'youtu.be', 'netflix.com', 'twitch.tv', 'primevideo.com', 'disneyplus.com', 'open.spotify.com', 'soundcloud.com', 'ardmediathek.de', 'zdf.de', 'joyn.de', 'crunchyroll.com', 'vimeo.com', 'kick.com', 'music.youtube.com', 'tagesschau.de', 'spiegel.de', 'heise.de', 'golem.de'] },
  { category: 'gaming', keys: ['store.steampowered.com', 'steampowered.com', 'epicgames.com', 'nexusmods.com', 'op.gg', 'tracker.gg', 'chess.com', 'lichess.org', 'itch.io'] }
];

const BROWSER_PROCESSES = new Set([
  'chrome', 'msedge', 'firefox', 'brave', 'opera', 'operagx', 'vivaldi', 'arc', 'chromium', 'zen', 'safari'
]);

// Maps well-known window title suffixes/keywords to clean domain names when extension is not active
const TITLE_DOMAIN_HINTS = [
  { pattern: /\bYouTube\b/i, domain: 'youtube.com' },
  { pattern: /\bGitHub\b/i, domain: 'github.com' },
  { pattern: /\bNetflix\b/i, domain: 'netflix.com' },
  { pattern: /\bTwitch\b/i, domain: 'twitch.tv' },
  { pattern: /\bReddit\b/i, domain: 'reddit.com' },
  { pattern: /\bInstagram\b/i, domain: 'instagram.com' },
  { pattern: /\bTikTok\b/i, domain: 'tiktok.com' },
  { pattern: /\bDiscord\b/i, domain: 'discord.com' },
  { pattern: /\bWhatsApp\b/i, domain: 'web.whatsapp.com' },
  { pattern: /\bTelegram\b/i, domain: 'web.telegram.org' },
  { pattern: /\bChatGPT\b/i, domain: 'chatgpt.com' },
  { pattern: /\bClaude\b/i, domain: 'claude.ai' },
  { pattern: /\bGemini\b/i, domain: 'gemini.google.com' },
  { pattern: /\bPerplexity\b/i, domain: 'perplexity.ai' },
  { pattern: /\bGmail\b/i, domain: 'mail.google.com' },
  { pattern: /\bGoogle Docs\b/i, domain: 'docs.google.com' },
  { pattern: /\bGoogle Drive\b/i, domain: 'drive.google.com' },
  { pattern: /\bGoogle Sheets\b/i, domain: 'sheets.google.com' },
  { pattern: /\bGoogle Calendar\b/i, domain: 'calendar.google.com' },
  { pattern: /\bGoogle Maps\b/i, domain: 'maps.google.com' },
  { pattern: /\bStack Overflow\b/i, domain: 'stackoverflow.com' },
  { pattern: /\bWikipedia\b/i, domain: 'wikipedia.org' },
  { pattern: /\bNotion\b/i, domain: 'notion.so' },
  { pattern: /\bFigma\b/i, domain: 'figma.com' },
  { pattern: /\bSpotify\b/i, domain: 'open.spotify.com' },
  { pattern: /\bAmazon\b/i, domain: 'amazon.de' },
  { pattern: /\bLinkedIn\b/i, domain: 'linkedin.com' },
  { pattern: /\bDeepL\b/i, domain: 'deepl.com' },
  { pattern: /\bCanva\b/i, domain: 'canva.com' },
  { pattern: /\bPrime Video\b/i, domain: 'primevideo.com' },
  { pattern: /\bDisney\+\b/i, domain: 'disneyplus.com' },
  { pattern: /\bCrunchyroll\b/i, domain: 'crunchyroll.com' },
  { pattern: /\bChess\.com\b/i, domain: 'chess.com' },
  { pattern: /\bLichess\b/i, domain: 'lichess.org' },
  { pattern: /\bHeise\b/i, domain: 'heise.de' },
  { pattern: /\bSpiegel\b/i, domain: 'spiegel.de' },
  { pattern: /\bTagesschau\b/i, domain: 'tagesschau.de' },
  { pattern: /\b\/ X\b|\bon X\b|\bTwitter\b/i, domain: 'x.com' },
  { pattern: /\bFacebook\b/i, domain: 'facebook.com' },
  { pattern: /\bPinterest\b/i, domain: 'pinterest.com' },
  { pattern: /\bMDN\b/i, domain: 'developer.mozilla.org' },
  { pattern: /\blocalhost\b/i, domain: 'localhost' }
];

function normalizeProcessName(raw) {
  if (!raw) return 'unknown';
  return String(raw)
    .trim()
    .replace(/\.exe$/i, '')
    .toLowerCase();
}

function getFriendlyAppName(processName) {
  const norm = normalizeProcessName(processName);
  if (APP_FRIENDLY_NAMES[norm]) return APP_FRIENDLY_NAMES[norm];
  // Clean up capitalization
  return norm
    .split(/[-_\s.]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') || 'Unbekannt';
}

function isBrowserProcess(processName) {
  return BROWSER_PROCESSES.has(normalizeProcessName(processName));
}

function normalizeDomain(rawUrlOrDomain) {
  if (!rawUrlOrDomain) return null;
  let str = String(rawUrlOrDomain).trim().toLowerCase();
  if (!str || str.startsWith('chrome://') || str.startsWith('edge://') || str.startsWith('about:') || str.startsWith('moz-extension://') || str.startsWith('chrome-extension://')) {
    return null;
  }
  try {
    if (!str.includes('://')) str = 'https://' + str;
    const u = new URL(str);
    let host = u.hostname.replace(/^www\./, '');
    if (!host || host === 'newtab' || host === 'new-tab-page') return null;
    return host;
  } catch {
    return null;
  }
}

function extractDomainFromTitle(windowTitle) {
  if (!windowTitle) return null;
  const title = String(windowTitle);

  // Strip common browser suffixes
  const cleaned = title
    .replace(/\s*[-–—|]\s*(Google Chrome|Microsoft Edge|Mozilla Firefox|Brave|Opera GX|Opera|Vivaldi|Arc|Chromium|Zen Browser).*$/i, '')
    .trim();

  // Check incognito / private browsing
  if (/\b(Inkognito|Incognito|InPrivate|Privates Fenster|Private Browsing)\b/i.test(title)) {
    return '__PRIVATE__';
  }

  // Try direct domain regex in title (e.g. "something - github.com")
  const domainMatch = cleaned.match(/\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|de|org|net|io|ai|app|dev|co|tv|gg|me|so|ch|at|eu|edu|gov))\b/i);
  if (domainMatch) {
    return domainMatch[1].toLowerCase().replace(/^www\./, '');
  }

  // Try well-known title hints
  for (const hint of TITLE_DOMAIN_HINTS) {
    if (hint.pattern.test(cleaned)) {
      return hint.domain;
    }
  }

  return null;
}

function categorizeApp(processName, customOverrides = {}) {
  const norm = normalizeProcessName(processName);
  if (customOverrides[norm] && CATEGORIES[customOverrides[norm]]) {
    return customOverrides[norm];
  }
  for (const rule of APP_CATEGORY_RULES) {
    if (rule.keys.some(k => norm === k || norm.includes(k))) {
      return rule.category;
    }
  }
  return 'other';
}

function categorizeDomain(domain, customOverrides = {}) {
  const norm = normalizeDomain(domain) || String(domain || '').toLowerCase();
  if (customOverrides[norm] && CATEGORIES[customOverrides[norm]]) {
    return customOverrides[norm];
  }
  for (const rule of DOMAIN_CATEGORY_RULES) {
    if (rule.keys.some(k => norm === k || norm.endsWith('.' + k) || norm.includes(k))) {
      return rule.category;
    }
  }
  return 'browser';
}

function calculateFocusScore(categorySecondsMap) {
  let total = 0;
  let weighted = 0;
  for (const [catId, seconds] of Object.entries(categorySecondsMap || {})) {
    if (!seconds || seconds <= 0) continue;
    const cat = CATEGORIES[catId] || CATEGORIES.other;
    total += seconds;
    weighted += seconds * cat.score;
  }
  if (total === 0) return 100;
  // Map weighted average [-0.6 .. +1.0] smoothly to [15 .. 100]
  const avg = weighted / total;
  const raw = Math.round(((avg + 0.6) / 1.6) * 85 + 15);
  return Math.max(5, Math.min(100, raw));
}

module.exports = {
  CATEGORIES,
  APP_FRIENDLY_NAMES,
  BROWSER_PROCESSES,
  normalizeProcessName,
  getFriendlyAppName,
  isBrowserProcess,
  normalizeDomain,
  extractDomainFromTitle,
  categorizeApp,
  categorizeDomain,
  calculateFocusScore
};
