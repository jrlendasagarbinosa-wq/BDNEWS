import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type IncidentCategory = 'fatality' | 'arson' | 'cocktail' | 'clash' | 'arrest';

interface SourceItem {
  id: string;
  nameBn: string;
  nameEn: string;
  domain: string;
  url: string;
  rssUrl?: string;
  type: string;
}

interface DistrictItem {
  id: string;
  name: string;
  nameEn: string;
  division: string;
  lat: number;
  lng: number;
}

interface UpazilaItem {
  id: string;
  districtId: string;
  name: string;
  nameEn: string;
  lat: number;
  lng: number;
}

interface CrawledIncident {
  id: string;
  districtId: string;
  district: string;
  districtEn: string;
  division: string;
  location: string;
  lat: number;
  lng: number;
  dateLabel: string;
  isoDate: string; // YYYY-MM-DD (Asia/Dhaka)
  startDayIndex: number; // 1..59 for Nov-Dec or clamped to 59 for newer
  endDayIndex: number;
  categories: IncidentCategory[];
  primaryCategory: IncidentCategory;
  severity: number;
  summary: string;
  details: string;
  origin: 'crawled';
  sourceName: string;
  sourceDomain: string;
  sourceUrl: string;
  crawledAt: string;
}

interface SourceCrawlStatus {
  id: string;
  nameBn: string;
  domain: string;
  type: string;
  status: 'idle' | 'ok' | 'empty' | 'error';
  lastCheckedAt: string | null;
  itemsFound: number;
  mode?: 'rss' | 'html';
  error?: string;
}

const DATA_DIR = path.resolve(__dirname, 'src/data');
const CACHE_FILE = path.resolve(__dirname, '.crawler_cache.json');
const PORT = Number(process.env.PORT) || 3000;
const AUTO_CRAWL_INTERVAL_MS = 3 * 60 * 1000; // Every 3 minutes
const FETCH_TIMEOUT_MS = 5500;
const MAX_RESPONSE_BYTES = 1_200_000;

const sources: SourceItem[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'sources.json'), 'utf8')
);
const districts: DistrictItem[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'districts.json'), 'utf8')
);
const upazilas: UpazilaItem[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'upazilas.json'), 'utf8')
);

const ALLOWED_DOMAINS = new Set<string>();
for (const s of sources) {
  const clean = s.domain.toLowerCase().replace(/^www\./, '');
  ALLOWED_DOMAINS.add(clean);
  ALLOWED_DOMAINS.add(`www.${clean}`);
  if (s.rssUrl) {
    try {
      const h = new URL(s.rssUrl).hostname.toLowerCase();
      ALLOWED_DOMAINS.add(h);
    } catch {
      // ignore invalid static rss url
    }
  }
}

// Fast lookup maps for Bangladesh geography
const districtById = new Map<string, DistrictItem>(
  districts.map((d) => [d.id, d])
);

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function toBnNum(val: string | number): string {
  return String(val).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

function getDhakaTodayIso(): string {
  const now = new Date();
  const dhakaMs = now.getTime() + 6 * 60 * 60 * 1000;
  return new Date(dhakaMs).toISOString().slice(0, 10);
}

function isoToDhakaDate(rawDateStr?: string): string {
  if (!rawDateStr) return getDhakaTodayIso();
  const d = new Date(rawDateStr);
  if (Number.isNaN(d.getTime())) return getDhakaTodayIso();
  const dhakaMs = d.getTime() + 6 * 60 * 60 * 1000;
  return new Date(dhakaMs).toISOString().slice(0, 10);
}

function isoToBnLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const [, m, d] = parts;
  const monthName = BN_MONTHS[(m ?? 1) - 1] ?? '';
  return `${toBnNum(d)} ${monthName}`;
}

function isoToDayIndex(isoDate: string): number {
  if (isoDate.startsWith('2026-11-')) {
    const d = Number(isoDate.slice(8, 10));
    return Math.max(1, Math.min(30, d));
  }
  if (isoDate.startsWith('2026-12-')) {
    const d = Number(isoDate.slice(8, 10));
    return Math.max(31, Math.min(59, 30 + d));
  }
  return 59;
}

// Strict SSRF-safe URL validator (allowlist + scheme + private-IP check)
function isAllowedPublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const bare = host.replace(/^www\./, '');
    return ALLOWED_DOMAINS.has(host) || ALLOWED_DOMAINS.has(bare);
  } catch {
    return false;
  }
}

function decodeEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

function stripTags(input: string): string {
  return decodeEntities(input.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHttpUrl(candidate: string, base: string): string | null {
  try {
    const resolved = new URL(candidate, base);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

// Crime & incident keyword classifiers (Bangla + English)
const CATEGORY_RULES: { cat: IncidentCategory; sev: number; re: RegExp }[] = [
  {
    cat: 'fatality',
    sev: 4,
    re: /হত্যা|খুন|নিহত|মরদেহ|লাশ উদ্ধার|গুলিবিদ্ধ|গণপিটুনিতে মৃত্যু|মৃত্যুদণ্ড|murder|killed|shot dead|dead body|homicide|fatal/i,
  },
  {
    cat: 'arson',
    sev: 3,
    re: /অগ্নিসংযোগ|বাসে আগুন|ট্রাকে আগুন|গাড়িতে আগুন|গাড়িতে আগুন|বাড়িতে আগুন|বাড়িতে আগুন|কার্যালয়ে আগুন|পেট্রলবোমা|পেট্রোলবোমা|দগ্ধ|আগুন দিয়েছে|arson|petrol bomb|torched|set on fire|molotov/i,
  },
  {
    cat: 'cocktail',
    sev: 3,
    re: /ককটেল|হাতবোমা|বোমা বিস্ফোরণ|বোমা উদ্ধার|বিস্ফোরণ|বিস্ফোরক|গ্রেনেড|cocktail|crude bomb|blast|explosion|explosive|grenade/i,
  },
  {
    cat: 'clash',
    sev: 2,
    re: /সংঘর্ষ|হামলা|ভাঙচুর|অবরোধ|হরতাল|মশাল মিছিল|ছিনতাই|ডাকাতি|চাঁদাবাজি|অপহরণ|ধর্ষণ|যৌন নির্যাতন|চুরি|মারধর|দাঙ্গা|ধাঁওয়া|ধাওয়া|গুলি|অস্ত্রসহ|সন্ত্রাসী|clash|attack|vandalism|blockade|robbery|mugging|snatching|extortion|kidnap|abduct|rape|assault|theft|protest|violence/i,
  },
  {
    cat: 'arrest',
    sev: 1,
    re: /গ্রেপ্তার|গ্রেফতার|আটক|যৌথ অভিযান|মামলা দায়ের|মামলা|অভিযান|ইয়াবা|ফেনসিডিল|গাঁজা|মাদক|অস্ত্র উদ্ধার|র‍্যাব|পুলিশের অভিযান|বিজিবি|arrest|detained|raid|seized|narcotics|yaba|arms recovered|filed case|police operation/i,
  },
];

function classifyHeadline(text: string): {
  matched: boolean;
  categories: IncidentCategory[];
  primaryCategory: IncidentCategory;
  severity: number;
} {
  const hits: { cat: IncidentCategory; sev: number }[] = [];
  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(text)) {
      hits.push({ cat: rule.cat, sev: rule.sev });
    }
  }
  if (hits.length === 0) {
    return {
      matched: false,
      categories: [],
      primaryCategory: 'clash',
      severity: 1,
    };
  }
  hits.sort((a, b) => b.sev - a.sev);
  return {
    matched: true,
    categories: hits.map((h) => h.cat),
    primaryCategory: hits[0].cat,
    severity: hits[0].sev,
  };
}

// Match headline against 64 districts & 534 upazilas
function geolocateText(
  text: string,
  sourceName: string
): {
  district: DistrictItem;
  location: string;
  lat: number;
  lng: number;
} | null {
  const lower = text.toLowerCase();

  // 1. Check districts (prefer longer names first so "নারায়ণগঞ্জ" doesn't collide)
  for (const d of districts) {
    if (text.includes(d.name) || lower.includes(d.nameEn.toLowerCase())) {
      // Try finding an upazila inside that district for pinpoint location
      const up = upazilas.find(
        (u) =>
          u.districtId === d.id &&
          u.name.length >= 3 &&
          !u.name.includes('সদর') &&
          (text.includes(u.name) || lower.includes(u.nameEn.toLowerCase()))
      );
      return {
        district: d,
        location: up ? up.name : d.name,
        lat: up ? up.lat : d.lat,
        lng: up ? up.lng : d.lng,
      };
    }
  }

  // 2. Check upazilas directly (excluding overly generic short words)
  for (const u of upazilas) {
    if (u.name.length >= 4 && !u.name.includes('সদর') && text.includes(u.name)) {
      const d = districtById.get(u.districtId);
      if (d) {
        return { district: d, location: u.name, lat: u.lat, lng: u.lng };
      }
    }
  }

  // 3. Fallback: match outlet name for regional newspapers
  const srcMatch = districts.find(
    (d) => sourceName.includes(d.name) || sourceName.toLowerCase().includes(d.nameEn.toLowerCase())
  );
  if (srcMatch) {
    return {
      district: srcMatch,
      location: srcMatch.name,
      lat: srcMatch.lat,
      lng: srcMatch.lng,
    };
  }

  // Default to Dhaka capital only if crime keyword matched clearly and no place specified
  const dhaka = districtById.get('dhaka');
  if (dhaka) {
    return {
      district: dhaka,
      location: 'ঢাকা (জাতীয় প্রতিবেদন)',
      lat: dhaka.lat,
      lng: dhaka.lng,
    };
  }
  return null;
}

async function fetchWithLimits(url: string): Promise<string | null> {
  if (!isAllowedPublicUrl(url)) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; BangladeshCrimeMapBot/1.0; +https://bdcrimemap.local)',
        Accept: 'application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8',
      },
    });
    if (!res.ok) return null;
    if (res.url && !isAllowedPublicUrl(res.url)) return null;

    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const merged = Buffer.concat(chunks);
    return merged.toString('utf8');
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

interface ExtractedStory {
  title: string;
  description: string;
  link: string;
  pubDate?: string;
}

function parseRssOrAtom(xml: string, baseUrl: string): ExtractedStory[] {
  const stories: ExtractedStory[] = [];
  const itemMatches = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];

  for (const block of itemMatches.slice(0, 40)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch =
      block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ??
      block.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
    const linkTag =
      block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i) ??
      block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const dateMatch =
      block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) ??
      block.match(/<published[^>]*>([\s\S]*?)<\/published>/i) ??
      block.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i);

    const title = titleMatch ? stripTags(titleMatch[1]) : '';
    const rawLink = linkTag ? stripTags(linkTag[1]) : '';
    const link = rawLink ? sanitizeHttpUrl(rawLink, baseUrl) : null;
    if (title.length < 12 || title.length > 260 || !link) continue;

    stories.push({
      title,
      description: descMatch ? stripTags(descMatch[1]).slice(0, 360) : title,
      link,
      pubDate: dateMatch ? stripTags(dateMatch[1]) : undefined,
    });
  }
  return stories;
}

function parseHtmlHeadlines(html: string, baseUrl: string): ExtractedStory[] {
  const stories: ExtractedStory[] = [];
  const seenTitles = new Set<string>();
  const anchorRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;

  while ((m = anchorRe.exec(html)) !== null && stories.length < 60) {
    const href = m[1].trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
    const text = stripTags(m[2]);
    if (text.length < 18 || text.length > 220) continue;
    const norm = text.toLowerCase();
    if (seenTitles.has(norm)) continue;

    const fullUrl = sanitizeHttpUrl(href, baseUrl);
    if (!fullUrl) continue;
    seenTitles.add(norm);

    stories.push({
      title: text,
      description: text,
      link: fullUrl,
    });
  }
  return stories;
}

// Persistent in-memory store
let crawledReports: CrawledIncident[] = [];
const sourceStatusMap = new Map<string, SourceCrawlStatus>();
let isCrawling = false;
let lastCrawlStartedAt: string | null = null;
let lastCrawlFinishedAt: string | null = null;
let lastCrawlNewItems = 0;

for (const s of sources) {
  sourceStatusMap.set(s.id, {
    id: s.id,
    nameBn: s.nameBn,
    domain: s.domain,
    type: s.type,
    status: 'idle',
    lastCheckedAt: null,
    itemsFound: 0,
  });
}

// Load cache if present
try {
  if (fs.existsSync(CACHE_FILE)) {
    const cached = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (Array.isArray(cached?.reports)) {
      crawledReports = cached.reports.slice(0, 600);
    }
    if (cached?.lastCrawlFinishedAt) {
      lastCrawlFinishedAt = cached.lastCrawlFinishedAt;
    }
    if (Array.isArray(cached?.sourceStatuses)) {
      for (const st of cached.sourceStatuses as SourceCrawlStatus[]) {
        if (st && typeof st.id === 'string' && sourceStatusMap.has(st.id)) {
          sourceStatusMap.set(st.id, st);
        }
      }
    }
  }
} catch {
  // ignore corrupted cache
}

function saveCache() {
  try {
    fs.writeFileSync(
      CACHE_FILE,
      JSON.stringify({
        lastCrawlFinishedAt,
        reports: crawledReports.slice(0, 600),
        sourceStatuses: [...sourceStatusMap.values()],
      })
    );
  } catch {
    // ignore write errors
  }
}

function normalizeTitleKey(t: string): string {
  return t
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 80);
}

async function crawlSingleSource(
  source: SourceItem,
  targetDate?: string
): Promise<CrawledIncident[]> {
  const nowIso = new Date().toISOString();
  let mode: 'rss' | 'html' = 'rss';
  let stories: ExtractedStory[] = [];

  if (source.rssUrl) {
    const xml = await fetchWithLimits(source.rssUrl);
    if (xml) {
      stories = parseRssOrAtom(xml, source.url);
    }
  }

  if (stories.length === 0) {
    mode = 'html';
    const html = await fetchWithLimits(source.url);
    if (html) {
      if (html.includes('<rss') || html.includes('<feed')) {
        stories = parseRssOrAtom(html, source.url);
        mode = 'rss';
      } else {
        stories = parseHtmlHeadlines(html, source.url);
      }
    }
  }

  if (stories.length === 0) {
    sourceStatusMap.set(source.id, {
      id: source.id,
      nameBn: source.nameBn,
      domain: source.domain,
      type: source.type,
      status: 'error',
      lastCheckedAt: nowIso,
      itemsFound: 0,
      mode,
      error: 'Unreachable or blocked',
    });
    return [];
  }

  const found: CrawledIncident[] = [];
  for (const st of stories) {
    const fullText = `${st.title} ${st.description}`;
    const cls = classifyHeadline(fullText);
    if (!cls.matched) continue;

    const geo = geolocateText(fullText, source.nameBn);
    if (!geo) continue;

    const isoDate = targetDate && !st.pubDate ? targetDate : isoToDhakaDate(st.pubDate);
    if (targetDate && st.pubDate && isoDate !== targetDate) {
      // Allow stories matching target date, skip unrelated old dates when explicitly requested
      continue;
    }

    const dayIndex = isoToDayIndex(isoDate);
    const idSeed = `${source.id}-${normalizeTitleKey(st.title).replace(/\s+/g, '-')}`;

    found.push({
      id: `crawl-${idSeed}`.slice(0, 120),
      districtId: geo.district.id,
      district: geo.district.name,
      districtEn: geo.district.nameEn,
      division: geo.district.division,
      location: geo.location,
      lat: geo.lat,
      lng: geo.lng,
      dateLabel: isoToBnLabel(isoDate),
      isoDate,
      startDayIndex: dayIndex,
      endDayIndex: dayIndex,
      categories: cls.categories,
      primaryCategory: cls.primaryCategory,
      severity: cls.severity,
      summary: st.title,
      details: `${st.description} — সূত্র: ${source.nameBn} (${source.domain})`,
      origin: 'crawled',
      sourceName: source.nameBn,
      sourceDomain: source.domain,
      sourceUrl: st.link,
      crawledAt: nowIso,
    });
  }

  sourceStatusMap.set(source.id, {
    id: source.id,
    nameBn: source.nameBn,
    domain: source.domain,
    type: source.type,
    status: found.length > 0 ? 'ok' : 'empty',
    lastCheckedAt: nowIso,
    itemsFound: found.length,
    mode,
  });

  return found;
}

async function runCrawlBatch(options?: {
  batch?: string;
  sourceId?: string;
  targetDate?: string;
}) {
  if (isCrawling) {
    return {
      started: false,
      message: 'Crawl already in progress',
    };
  }

  isCrawling = true;
  lastCrawlStartedAt = new Date().toISOString();
  lastCrawlNewItems = 0;

  try {
    let targets: SourceItem[] = sources;
    if (options?.sourceId) {
      targets = sources.filter((s) => s.id === options.sourceId);
    } else if (options?.batch === 'fast') {
      targets = sources.filter((s) => Boolean(s.rssUrl) || s.type === 'national_daily').slice(0, 28);
    } else if (
      options?.batch &&
      ['national_daily', 'english_daily', 'online_portal', 'tv_channel', 'regional_local', 'official_agency', 'radio'].includes(
        options.batch
      )
    ) {
      targets = sources.filter((s) => s.type === options.batch);
    }

    const existingKeys = new Set(
      crawledReports.map((r) => `${r.isoDate}:${normalizeTitleKey(r.summary)}`)
    );
    const newlyAdded: CrawledIncident[] = [];

    // Run in controlled concurrency batches of 10
    const CONCURRENCY = 10;
    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      const slice = targets.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(
        slice.map((src) => crawlSingleSource(src, options?.targetDate))
      );
      for (const res of results) {
        if (res.status !== 'fulfilled') continue;
        for (const item of res.value) {
          const dedupKey = `${item.isoDate}:${normalizeTitleKey(item.summary)}`;
          if (existingKeys.has(dedupKey)) continue;
          existingKeys.add(dedupKey);
          newlyAdded.push(item);
        }
      }
    }

    if (newlyAdded.length > 0) {
      crawledReports = [...newlyAdded, ...crawledReports]
        .sort((a, b) => b.isoDate.localeCompare(a.isoDate) || b.crawledAt.localeCompare(a.crawledAt))
        .slice(0, 600);
      lastCrawlNewItems = newlyAdded.length;
    }

    lastCrawlFinishedAt = new Date().toISOString();
    saveCache();

    return {
      started: true,
      sourcesChecked: targets.length,
      newItems: newlyAdded.length,
      totalCrawledReports: crawledReports.length,
      finishedAt: lastCrawlFinishedAt,
    };
  } finally {
    isCrawling = false;
  }
}

function getStatusSnapshot() {
  const statuses = [...sourceStatusMap.values()];
  const okCount = statuses.filter((s) => s.status === 'ok').length;
  const emptyCount = statuses.filter((s) => s.status === 'empty').length;
  const errorCount = statuses.filter((s) => s.status === 'error').length;
  const checkedCount = okCount + emptyCount + errorCount;

  const datesMap = new Map<string, number>();
  for (const r of crawledReports) {
    datesMap.set(r.isoDate, (datesMap.get(r.isoDate) ?? 0) + 1);
  }

  return {
    isCrawling,
    lastCrawlStartedAt,
    lastCrawlFinishedAt,
    lastCrawlNewItems,
    totalSources: sources.length,
    checkedCount,
    okCount,
    emptyCount,
    errorCount,
    totalCrawledReports: crawledReports.length,
    autoIntervalMs: AUTO_CRAWL_INTERVAL_MS,
    todayIso: getDhakaTodayIso(),
    availableDates: [...datesMap.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([isoDate, count]) => ({ isoDate, count })),
    sources: statuses,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/crawl/status', (_req, res) => {
    res.json(getStatusSnapshot());
  });

  app.get('/api/crawl/reports', (req, res) => {
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    if (rawDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
      return;
    }
    const items = rawDate
      ? crawledReports.filter((r) => r.isoDate === rawDate)
      : crawledReports;
    res.json({
      date: rawDate || null,
      count: items.length,
      reports: items,
    });
  });

  app.post('/api/crawl/run', async (req, res) => {
    const body = req.body ?? {};
    const batch = typeof body.batch === 'string' ? body.batch : 'all';
    const sourceId = typeof body.sourceId === 'string' ? body.sourceId : undefined;
    const targetDate =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : undefined;

    if (sourceId && !sourceStatusMap.has(sourceId)) {
      res.status(400).json({ error: 'Unknown news source ID.' });
      return;
    }

    const result = await runCrawlBatch({ batch, sourceId, targetDate });
    res.json({
      ...result,
      status: getStatusSnapshot(),
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`বাংলাদেশের ক্রাইম ম্যাপ server running on http://0.0.0.0:${PORT}`);
    // Initial fast crawl 1.5s after boot so live data populates immediately
    setTimeout(() => {
      void runCrawlBatch({ batch: 'fast' });
    }, 1500);
    // Full 152-source sweep 12s after boot so every outlet is checked promptly
    setTimeout(() => {
      void runCrawlBatch({ batch: 'all' });
    }, 12_000);
    // Automatic periodic crawl every 3 minutes across all 152 declared sources
    setInterval(() => {
      void runCrawlBatch({ batch: 'all' });
    }, AUTO_CRAWL_INTERVAL_MS);
  });
}

void startServer();
