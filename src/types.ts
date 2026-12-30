export type IncidentCategory =
  | 'fatality'
  | 'arson'
  | 'cocktail'
  | 'clash'
  | 'arrest';

export type ViewRoute =
  | 'map'
  | 'overview'
  | 'districts'
  | 'reports'
  | 'statistics'
  | 'about';

export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type TimelineMode = 'cumulative' | 'single';

export interface IncidentRecord {
  id: string;
  districtId: string;
  district: string;
  districtEn: string;
  division: string;
  location: string;
  lat: number;
  lng: number;
  dateLabel: string;
  startDayIndex: number; // 1..59 (1 = Nov 1, 30 = Nov 30, 31 = Dec 1, 59 = Dec 29)
  endDayIndex: number;
  categories: IncidentCategory[];
  primaryCategory: IncidentCategory;
  severity: number; // 1..4
  summary: string;
  details: string;
  isApproxDate?: boolean;
  origin: 'curated' | 'citizen' | 'crawled';
  isoDate?: string; // YYYY-MM-DD (Asia/Dhaka)
  sourceName?: string;
  sourceDomain?: string;
  sourceUrl?: string;
  crawledAt?: string;
  reporterNote?: string;
  authorId?: string;
  isPublic?: boolean;
}

export interface DistrictInfo {
  id: string;
  name: string;
  nameEn: string;
  division: string;
  lat: number;
  lng: number;
  hasConfirmedEvent: boolean;
}

export interface UpazilaInfo {
  id: string;
  districtId: string;
  name: string;
  nameEn: string;
  lat: number;
  lng: number;
}

export interface NewsSource {
  id: string;
  nameBn: string;
  nameEn: string;
  domain: string;
  url?: string;
  rssUrl?: string;
  type:
    | 'national_daily'
    | 'english_daily'
    | 'online_portal'
    | 'official_agency'
    | 'tv_channel'
    | 'regional_local'
    | 'radio'
    | string;
}

export interface SourceCrawlStatus {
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

export interface CrawlStatusSnapshot {
  isCrawling: boolean;
  lastCrawlStartedAt: string | null;
  lastCrawlFinishedAt: string | null;
  lastCrawlNewItems: number;
  totalSources: number;
  checkedCount: number;
  okCount: number;
  emptyCount: number;
  errorCount: number;
  totalCrawledReports: number;
  autoIntervalMs: number;
  todayIso: string;
  availableDates: { isoDate: string; count: number }[];
  sources: SourceCrawlStatus[];
}

export interface MacroCategory {
  id: string;
  orderBn: string;
  labelBn: string;
  labelEn: string;
  color: string;
}

export interface SubCategory {
  id: number;
  macroId: string;
  nameBn: string;
  nameEn: string;
  keywords: string[];
  mappedCategory: string;
  severity: number;
}

export interface FilterState {
  search: string;
  division: string; // 'all' or Bangla division name
  districtId: string; // 'all' or district id
  categories: IncidentCategory[]; // empty = all
  minSeverity: number; // 1..4
  origin: 'all' | 'curated' | 'crawled' | 'citizen';
  selectedDate: string; // '' = all dates, or YYYY-MM-DD
}
