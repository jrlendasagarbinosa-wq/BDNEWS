import type { IncidentCategory, IncidentRecord, Language } from '../types';

export const MAX_DAY_INDEX = 59; // Nov 1 (1) -> Dec 29 (59)

export const CATEGORY_ORDER: IncidentCategory[] = [
  'fatality',
  'arson',
  'cocktail',
  'clash',
  'arrest',
];

export interface CategoryMeta {
  id: IncidentCategory;
  labelBn: string;
  shortLabelBn: string;
  labelEn: string;
  shortLabelEn: string;
  descBn: string;
  descEn: string;
  color: string;
  darkColor: string;
  macroId: string;
}

export const CATEGORY_META: Record<IncidentCategory, CategoryMeta> = {
  fatality: {
    id: 'fatality',
    labelBn: 'প্রাণহানি / গুরুতর সংঘর্ষ',
    shortLabelBn: 'প্রাণহানি',
    labelEn: 'Fatal / Critical Clash',
    shortLabelEn: 'Fatal',
    descBn: 'নিহতের খবর বা বড় ধরনের প্রাণঘাতী সংঘর্ষ ও হামলা',
    descEn: 'Reported fatalities or lethal armed clashes',
    color: '#B91C1C',
    darkColor: '#F87171',
    macroId: 'political_violence',
  },
  arson: {
    id: 'arson',
    labelBn: 'অগ্নিসংযোগ / পেট্রলবোমা',
    shortLabelBn: 'অগ্নিসংযোগ',
    labelEn: 'Arson / Petrol Bomb',
    shortLabelEn: 'Arson',
    descBn: 'বাস, ট্রেন, ভবন, কার্যালয় বা যানবাহনে অগ্নিসংযোগ ও পেট্রলবোমা',
    descEn: 'Vehicle, rail, office, or residence arson attacks',
    color: '#C2410C',
    darkColor: '#FB923C',
    macroId: 'political_violence',
  },
  cocktail: {
    id: 'cocktail',
    labelBn: 'ককটেল / বিস্ফোরণ',
    shortLabelBn: 'ককটেল',
    labelEn: 'Cocktail / Blast',
    shortLabelEn: 'Blast',
    descBn: 'ককটেল, হাতবোমা বা বিস্ফোরক নিক্ষেপ ও উদ্ধার',
    descEn: 'Crude bomb explosions, throws, or recoveries',
    color: '#A16207',
    darkColor: '#FACC15',
    macroId: 'political_violence',
  },
  clash: {
    id: 'clash',
    labelBn: 'মিছিল / অবরোধ / হামলা',
    shortLabelBn: 'মিছিল-অবরোধ',
    labelEn: 'Protest / Blockade / Attack',
    shortLabelEn: 'Protest',
    descBn: 'মশাল মিছিল, সড়ক-রেল অবরোধ, ভাঙচুর ও ধাওয়া-পাল্টা ধাওয়া',
    descEn: 'Processions, highway/rail blockades, vandalism, and clashes',
    color: '#334155',
    darkColor: '#94A3B8',
    macroId: 'protest_disruption',
  },
  arrest: {
    id: 'arrest',
    labelBn: 'গ্রেপ্তার / অভিযান / মামলা',
    shortLabelBn: 'গ্রেপ্তার',
    labelEn: 'Arrest / Operation / Case',
    shortLabelEn: 'Arrest',
    descBn: 'আটক, গ্রেপ্তার, যৌথ অভিযান, উদ্ধার বা মামলা দায়ের',
    descEn: 'Detentions, joint security drives, seizures, or filed cases',
    color: '#0F766E',
    darkColor: '#2DD4BF',
    macroId: 'crime_law_order',
  },
};

export interface DivisionMeta {
  bn: string;
  en: string;
  center: [number, number];
  zoom: number;
}

export const DIVISIONS: DivisionMeta[] = [
  { bn: 'ঢাকা', en: 'Dhaka', center: [23.81, 90.22], zoom: 8.6 },
  { bn: 'চট্টগ্রাম', en: 'Chattogram', center: [22.65, 91.62], zoom: 7.9 },
  { bn: 'রাজশাহী', en: 'Rajshahi', center: [24.48, 88.95], zoom: 8.5 },
  { bn: 'রংপুর', en: 'Rangpur', center: [25.8, 89.0], zoom: 8.5 },
  { bn: 'খুলনা', en: 'Khulna', center: [23.15, 89.18], zoom: 8.4 },
  { bn: 'বরিশাল', en: 'Barishal', center: [22.45, 90.35], zoom: 8.6 },
  { bn: 'সিলেট', en: 'Sylhet', center: [24.75, 91.65], zoom: 8.6 },
  { bn: 'ময়মনসিংহ', en: 'Mymensingh', center: [24.85, 90.3], zoom: 8.7 },
];

export const DIVISION_EN_MAP: Record<string, string> = Object.fromEntries(
  DIVISIONS.map((d) => [d.bn, d.en])
);

export const BANGLADESH_CENTER: [number, number] = [23.72, 90.35];
export const BANGLADESH_BOUNDS: [[number, number], [number, number]] = [
  [20.55, 87.9],
  [26.72, 92.8],
];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnNum(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatNum(value: number, lang: Language): string {
  return lang === 'bn' ? toBnNum(value) : value.toLocaleString('en-US');
}

export function dayIndexToDateLabel(dayIndex: number, lang: Language): string {
  const clamped = Math.max(1, Math.min(MAX_DAY_INDEX, Math.round(dayIndex)));
  if (clamped <= 30) {
    return lang === 'bn' ? `${toBnNum(clamped)} নভেম্বর` : `Nov ${clamped}`;
  }
  const decDay = clamped - 30;
  return lang === 'bn' ? `${toBnNum(decDay)} ডিসেম্বর` : `Dec ${decDay}`;
}

export function getSeverityLabel(severity: number, lang: Language): string {
  if (severity >= 4) return lang === 'bn' ? 'অতি উচ্চ' : 'Critical';
  if (severity === 3) return lang === 'bn' ? 'উচ্চ' : 'High';
  if (severity === 2) return lang === 'bn' ? 'মাঝারি' : 'Moderate';
  return lang === 'bn' ? 'সাধারণ' : 'Low';
}

export function getSeverityColor(severity: number, isDark: boolean): string {
  if (severity >= 4) return isDark ? '#F87171' : '#B91C1C';
  if (severity === 3) return isDark ? '#FB923C' : '#C2410C';
  if (severity === 2) return isDark ? '#FACC15' : '#A16207';
  return isDark ? '#2DD4BF' : '#0F766E';
}

export function getCategoryLabel(cat: IncidentCategory, lang: Language, short = false): string {
  const meta = CATEGORY_META[cat] ?? CATEGORY_META.clash;
  if (lang === 'bn') return short ? meta.shortLabelBn : meta.labelBn;
  return short ? meta.shortLabelEn : meta.labelEn;
}

export function getCategoryColor(cat: IncidentCategory, isDark: boolean): string {
  const meta = CATEGORY_META[cat] ?? CATEGORY_META.clash;
  return isDark ? meta.darkColor : meta.color;
}

export function getPinSvg(category: IncidentCategory, size: number): string {
  const half = size / 2;
  switch (category) {
    case 'fatality':
      return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M${half} 1.5 L${size - 1.5} ${half} L${half} ${size - 1.5} L1.5 ${half} Z" fill="currentColor" stroke="var(--pin-stroke)" stroke-width="2"/>
        <circle cx="${half}" cy="${half}" r="${Math.max(2, size * 0.14)}" fill="var(--pin-stroke)"/>
      </svg>`;
    case 'arson':
      return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M${half} 1.8 L${size - 1.8} ${size - 2.2} L1.8 ${size - 2.2} Z" fill="currentColor" stroke="var(--pin-stroke)" stroke-width="1.9" stroke-linejoin="round"/>
      </svg>`;
    case 'cocktail':
      return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="${half}" cy="${half}" r="${half - 2}" fill="currentColor" stroke="var(--pin-stroke)" stroke-width="2"/>
        <circle cx="${half}" cy="${half}" r="${Math.max(2, size * 0.16)}" fill="var(--pin-stroke)"/>
      </svg>`;
    case 'clash':
      return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2.2" y="2.2" width="${size - 4.4}" height="${size - 4.4}" rx="3" fill="currentColor" stroke="var(--pin-stroke)" stroke-width="1.9"/>
      </svg>`;
    case 'arrest':
    default:
      return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="${half}" cy="${half}" r="${half - 2.4}" fill="currentColor" stroke="var(--pin-stroke)" stroke-width="2"/>
      </svg>`;
  }
}

export function getDivisionName(bnName: string, lang: Language): string {
  if (lang === 'bn') return bnName;
  return DIVISION_EN_MAP[bnName] ?? bnName;
}

export function getDistrictName(ev: { district: string; districtEn: string }, lang: Language): string {
  return lang === 'bn' ? ev.district : ev.districtEn;
}

export function matchesIncidentDay(
  ev: IncidentRecord,
  currentDay: number,
  mode: 'cumulative' | 'single'
): boolean {
  if (mode === 'cumulative') {
    return ev.startDayIndex <= currentDay;
  }
  return ev.startDayIndex <= currentDay && ev.endDayIndex >= currentDay;
}

export const EMERGENCY_CONTACTS = [
  {
    number: '999',
    bnNumber: '৯৯৯',
    titleBn: 'জাতীয় জরুরি সেবা',
    titleEn: 'National Emergency Service',
    descBn: 'পুলিশ, অ্যাম্বুলেন্স ও ফায়ার সার্ভিস — ২৪ ঘণ্টা টোল-ফ্রি',
    descEn: 'Police, ambulance & fire service — 24/7 toll-free',
  },
  {
    number: '109',
    bnNumber: '১০৯',
    titleBn: 'নারী ও শিশু নির্যাতন প্রতিরোধ',
    titleEn: 'Women & Children Helpline',
    descBn: 'সহিংসতা ও নির্যাতনের ঘটনায় তাৎক্ষণিক সহায়তা',
    descEn: 'Immediate assistance for abuse and violence reports',
  },
  {
    number: '102',
    bnNumber: '১০২',
    titleBn: 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স',
    titleEn: 'Fire Service & Civil Defence',
    descBn: 'অগ্নিকাণ্ড ও উদ্ধার অভিযানের হটলাইন (বিকল্প: ১৬১৬৩)',
    descEn: 'Fire & rescue operations hotline (alt: 16163)',
  },
  {
    number: '16263',
    bnNumber: '১৬২৬৩',
    titleBn: 'স্বাস্থ্য বাতায়ন',
    titleEn: 'Health Consultation Line',
    descBn: 'আহতদের জরুরি চিকিৎসা ও অ্যাম্বুলেন্স পরামর্শ',
    descEn: 'Emergency medical advice & ambulance routing',
  },
  {
    number: '106',
    bnNumber: '১০৬',
    titleBn: 'দুর্নীতি দমন কমিশন (দুদক)',
    titleEn: 'Anti-Corruption Commission',
    descBn: 'চাঁদাবাজি ও সরকারি দুর্নীতির অভিযোগ জানান',
    descEn: 'Report public corruption and extortion',
  },
  {
    number: '333',
    bnNumber: '৩৩৩',
    titleBn: 'জাতীয় তথ্য ও নাগরিক সেবা',
    titleEn: 'National Information Line',
    descBn: 'জেলা প্রশাসন ও সরকারি সেবা সম্পর্কিত তথ্য',
    descEn: 'District administration & civic service guidance',
  },
];

export const SOURCE_TYPE_LABELS: Record<string, { bn: string; en: string }> = {
  national_daily: { bn: 'জাতীয় দৈনিক', en: 'National Daily' },
  english_daily: { bn: 'ইংরেজি দৈনিক', en: 'English Daily' },
  online_portal: { bn: 'অনলাইন পোর্টাল', en: 'Online Portal' },
  tv_channel: { bn: 'টিভি চ্যানেল', en: 'TV Channel' },
  official_agency: { bn: 'সংবাদ সংস্থা', en: 'Official Agency' },
  regional_local: { bn: 'স্থানীয় / আঞ্চলিক', en: 'Local / Regional' },
  radio: { bn: 'রেডিও', en: 'Radio' },
};

const BN_MONTH_NAMES = [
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

export function dayIndexToIsoDate(dayIndex: number): string {
  const clamped = Math.max(1, Math.min(MAX_DAY_INDEX, Math.round(dayIndex)));
  if (clamped <= 30) {
    return `2026-11-${String(clamped).padStart(2, '0')}`;
  }
  return `2026-12-${String(clamped - 30).padStart(2, '0')}`;
}

export function isoDateToDisplay(isoDate: string, lang: Language): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  if (lang === 'bn') {
    return `${toBnNum(d)} ${BN_MONTH_NAMES[m - 1] ?? ''}`;
  }
  const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${enMonths[m - 1] ?? ''} ${d}, ${y}`;
}

export function getIncidentIsoDate(ev: IncidentRecord): string {
  if (ev.isoDate) return ev.isoDate;
  return dayIndexToIsoDate(ev.startDayIndex);
}

export function getRelativeIsoDate(offsetDays: number): string {
  const now = new Date();
  const dhakaMs = now.getTime() + 6 * 60 * 60 * 1000 + offsetDays * 86_400_000;
  return new Date(dhakaMs).toISOString().slice(0, 10);
}

export function incidentMatchesSelectedDate(ev: IncidentRecord, selectedDate: string): boolean {
  if (!selectedDate) return true;
  if (ev.isoDate) return ev.isoDate === selectedDate;
  const startIso = dayIndexToIsoDate(ev.startDayIndex);
  const endIso = dayIndexToIsoDate(ev.endDayIndex);
  return selectedDate >= startIso && selectedDate <= endIso;
}
