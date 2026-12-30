import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Globe,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BANGLADESH_CENTER,
  CATEGORY_ORDER,
  DIVISIONS,
  MAX_DAY_INDEX,
  dayIndexToDateLabel,
  dayIndexToIsoDate,
  formatNum,
  getCategoryColor,
  getCategoryLabel,
  getDistrictName,
  getIncidentIsoDate,
  getPinSvg,
  getRelativeIsoDate,
  getSeverityColor,
  incidentMatchesSelectedDate,
  isoDateToDisplay,
  matchesIncidentDay,
} from '../lib/constants';
import { FreeMapCanvas } from './FreeMapCanvas';
import type {
  CrawlStatusSnapshot,
  DistrictInfo,
  FilterState,
  IncidentCategory,
  IncidentRecord,
  Language,
  ThemeMode,
  TimelineMode,
} from '../types';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

interface MapWorkspaceProps {
  allIncidents: IncidentRecord[];
  filteredIncidents: IncidentRecord[];
  districts: DistrictInfo[];
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  onResetFilters: () => void;
  currentDay: number;
  onDayChange: (day: number) => void;
  timelineMode: TimelineMode;
  onTimelineModeChange: (mode: TimelineMode) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playSpeed: 1 | 2 | 4;
  onPlaySpeedChange: (speed: 1 | 2 | 4) => void;
  lang: Language;
  onToggleLang: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectIncident: (inc: IncidentRecord) => void;
  focusTarget: IncidentRecord | null;
  onClearFocusTarget: () => void;
  crawlStatus: CrawlStatusSnapshot | null;
  onTriggerCrawl: (opts?: { batch?: string; date?: string }) => void;
  gmpQuotaExceeded?: boolean;
}

interface HotspotCirclesProps {
  visibleIncidents: IncidentRecord[];
  districts: DistrictInfo[];
  enabled: boolean;
  strong: boolean;
  isDark: boolean;
  onSelectDistrict: (districtId: string) => void;
}

function DistrictHotspotCircles({
  visibleIncidents,
  districts,
  enabled,
  strong,
  isDark,
  onSelectDistrict,
}: HotspotCirclesProps) {
  const map = useMap();
  const circlesRef = useRef<google.maps.Circle[]>([]);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  useEffect(() => {
    // Cleanup previous circles
    for (const c of circlesRef.current) {
      c.setMap(null);
    }
    circlesRef.current = [];

    if (!map || !enabled || typeof google === 'undefined' || !google.maps?.Circle) {
      return;
    }

    const statsByDistrict: Record<string, { count: number; maxSev: number }> = {};
    for (const ev of visibleIncidents) {
      const cur = statsByDistrict[ev.districtId] ?? { count: 0, maxSev: 0 };
      cur.count += 1;
      cur.maxSev = Math.max(cur.maxSev, ev.severity);
      statsByDistrict[ev.districtId] = cur;
    }

    const nextCircles: google.maps.Circle[] = [];
    for (const dist of districts) {
      const st = statsByDistrict[dist.id];
      if (!st) continue;
      const color = getSeverityColor(st.maxSev, isDark);
      const radius = Math.min(46000, 9000 + Math.sqrt(st.count) * 7800);

      const circle = new google.maps.Circle({
        map,
        center: { lat: dist.lat, lng: dist.lng },
        radius,
        strokeColor: color,
        strokeOpacity: strong ? 0.65 : 0.3,
        strokeWeight: strong ? 1.6 : 0.9,
        fillColor: color,
        fillOpacity: strong ? 0.24 : 0.1,
        clickable: strong,
      });

      if (strong) {
        circle.addListener('click', () => {
          onSelectDistrictRef.current(dist.id);
        });
      }
      nextCircles.push(circle);
    }
    circlesRef.current = nextCircles;

    return () => {
      for (const c of circlesRef.current) {
        c.setMap(null);
      }
      circlesRef.current = [];
    };
  }, [map, visibleIncidents, districts, enabled, strong, isDark]);

  return null;
}

interface CameraControllerProps {
  centerLat: number;
  centerLng: number;
  zoom: number;
  triggerKey: string;
}

function CameraController({
  centerLat,
  centerLng,
  zoom,
  triggerKey,
}: CameraControllerProps) {
  const map = useMap();
  const lastKeyRef = useRef('');

  useEffect(() => {
    if (!map || !triggerKey || triggerKey === lastKeyRef.current) return;
    lastKeyRef.current = triggerKey;
    map.panTo({ lat: centerLat, lng: centerLng });
    map.setZoom(zoom);
  }, [map, centerLat, centerLng, zoom, triggerKey]);

  return null;
}

export function MapWorkspace({
  allIncidents,
  filteredIncidents,
  districts,
  filters,
  onFiltersChange,
  onResetFilters,
  currentDay,
  onDayChange,
  timelineMode,
  onTimelineModeChange,
  isPlaying,
  onTogglePlay,
  playSpeed,
  onPlaySpeedChange,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  onSelectIncident,
  focusTarget,
  onClearFocusTarget,
  crawlStatus,
  onTriggerCrawl,
  gmpQuotaExceeded = false,
}: MapWorkspaceProps) {
  const isDark = theme === 'dark';
  const [panelOpen, setPanelOpen] = useState(true);
  const [mapLayerMode, setMapLayerMode] = useState<'both' | 'pins' | 'hotspots'>('both');
  const [mapEngine, setMapEngine] = useState<'free' | 'google'>('free');
  const [hoveredMarker, setHoveredMarker] = useState<IncidentRecord | null>(null);
  const [camera, setCamera] = useState({
    lat: BANGLADESH_CENTER[0],
    lng: BANGLADESH_CENTER[1],
    zoom: 7,
    key: 'init',
  });

  useEffect(() => {
    if (gmpQuotaExceeded && mapEngine === 'google') {
      setMapEngine('free');
    }
  }, [gmpQuotaExceeded, mapEngine]);

  const useGoogleMaps = mapEngine === 'google' && Boolean(MAPS_API_KEY) && !gmpQuotaExceeded;

  const todayIso = crawlStatus?.todayIso || getRelativeIsoDate(0);
  const yesterdayIso = getRelativeIsoDate(-1);

  const availableDateButtons = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of allIncidents) {
      const iso = getIncidentIsoDate(ev);
      counts[iso] = (counts[iso] ?? 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 14)
      .map(([isoDate, count]) => ({ isoDate, count }));
  }, [allIncidents]);

  const visibleIncidents = useMemo(() => {
    if (filters.selectedDate) {
      return filteredIncidents.filter((ev) =>
        incidentMatchesSelectedDate(ev, filters.selectedDate)
      );
    }
    return filteredIncidents.filter((ev) =>
      matchesIncidentDay(ev, currentDay, timelineMode)
    );
  }, [filteredIncidents, currentDay, timelineMode, filters.selectedDate]);

  // Deterministic jitter for overlapping coordinates
  const positionedIncidents = useMemo(() => {
    const seen: Record<string, number> = {};
    return visibleIncidents.map((ev) => {
      const key = `${ev.lat.toFixed(3)}:${ev.lng.toFixed(3)}`;
      const collideIdx = seen[key] ?? 0;
      seen[key] = collideIdx + 1;
      let lat = ev.lat;
      let lng = ev.lng;
      if (collideIdx > 0) {
        const angle = collideIdx * 2.39996;
        const dist = 0.012 * Math.sqrt(collideIdx);
        lat += Math.sin(angle) * dist;
        lng += Math.cos(angle) * dist;
      }
      return { ev, lat, lng };
    });
  }, [visibleIncidents]);

  const dailyHistogram = useMemo(() => {
    const counts = new Array<number>(MAX_DAY_INDEX).fill(0);
    for (const ev of filteredIncidents) {
      const s = Math.max(1, Math.min(MAX_DAY_INDEX, ev.startDayIndex));
      const e = Math.max(s, Math.min(MAX_DAY_INDEX, ev.endDayIndex));
      for (let d = s; d <= e; d++) {
        counts[d - 1] += 1;
      }
    }
    return counts;
  }, [filteredIncidents]);

  const maxHistValue = useMemo(() => Math.max(1, ...dailyHistogram), [dailyHistogram]);

  const categoryCounts = useMemo(() => {
    const counts: Record<IncidentCategory, number> = {
      fatality: 0,
      arson: 0,
      cocktail: 0,
      clash: 0,
      arrest: 0,
    };
    const base = filters.selectedDate
      ? allIncidents.filter((ev) => incidentMatchesSelectedDate(ev, filters.selectedDate))
      : allIncidents.filter((ev) => matchesIncidentDay(ev, currentDay, timelineMode));

    for (const ev of base) {
      if (filters.division !== 'all' && ev.division !== filters.division) continue;
      if (filters.districtId !== 'all' && ev.districtId !== filters.districtId) continue;
      if (ev.severity < filters.minSeverity) continue;
      if (filters.origin !== 'all' && ev.origin !== filters.origin) continue;
      counts[ev.primaryCategory] = (counts[ev.primaryCategory] || 0) + 1;
    }
    return counts;
  }, [
    allIncidents,
    currentDay,
    timelineMode,
    filters.selectedDate,
    filters.division,
    filters.districtId,
    filters.minSeverity,
    filters.origin,
  ]);

  // Move Google Map camera when division/district filter changes
  useEffect(() => {
    if (filters.districtId !== 'all') {
      const dist = districts.find((d) => d.id === filters.districtId);
      if (dist) {
        setCamera({
          lat: dist.lat,
          lng: dist.lng,
          zoom: 10,
          key: `dist-${dist.id}`,
        });
        return;
      }
    }
    if (filters.division !== 'all') {
      const div = DIVISIONS.find((d) => d.bn === filters.division);
      if (div) {
        setCamera({
          lat: div.center[0],
          lng: div.center[1],
          zoom: Math.round(div.zoom),
          key: `div-${div.bn}`,
        });
      }
    }
  }, [filters.division, filters.districtId, districts]);

  useEffect(() => {
    if (!focusTarget) return;
    if (focusTarget.isoDate) {
      onFiltersChange({ ...filters, selectedDate: focusTarget.isoDate });
    } else if (focusTarget.startDayIndex > currentDay) {
      onDayChange(focusTarget.startDayIndex);
    }
    setCamera({
      lat: focusTarget.lat,
      lng: focusTarget.lng,
      zoom: 12,
      key: `ev-${focusTarget.id}-${Date.now()}`,
    });
    setHoveredMarker(focusTarget);
    onSelectIncident(focusTarget);
    onClearFocusTarget();
  }, [
    focusTarget,
    currentDay,
    filters,
    onDayChange,
    onFiltersChange,
    onSelectIncident,
    onClearFocusTarget,
  ]);

  const toggleCategory = (cat: IncidentCategory) => {
    const exists = filters.categories.includes(cat);
    const next = exists
      ? filters.categories.filter((c) => c !== cat)
      : [...filters.categories, cat];
    onFiltersChange({ ...filters, categories: next });
  };

  const handleSelectDate = (isoDate: string) => {
    onFiltersChange({ ...filters, selectedDate: isoDate });
    if (isoDate.startsWith('2026-11-')) {
      onDayChange(Math.max(1, Math.min(30, Number(isoDate.slice(8, 10)))));
    } else if (isoDate.startsWith('2026-12-')) {
      onDayChange(Math.max(31, Math.min(59, 30 + Number(isoDate.slice(8, 10)))));
    }
  };

  const districtsInDivision = useMemo(() => {
    const list =
      filters.division === 'all'
        ? districts
        : districts.filter((d) => d.division === filters.division);
    return [...list].sort((a, b) =>
      lang === 'bn'
        ? a.name.localeCompare(b.name, 'bn')
        : a.nameEn.localeCompare(b.nameEn)
    );
  }, [districts, filters.division, lang]);

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.division !== 'all' ||
    filters.districtId !== 'all' ||
    filters.categories.length > 0 ||
    filters.minSeverity > 1 ||
    filters.origin !== 'all' ||
    filters.selectedDate !== '';

  const activeDateHeader = filters.selectedDate
    ? isoDateToDisplay(filters.selectedDate, lang)
    : dayIndexToDateLabel(currentDay, lang);

  return (
    <div className="relative flex h-[calc(100vh-61px)] w-full overflow-hidden bg-[#E9ECEA] dark:bg-[#111312]">
      {/* Left Date-Driven News & Filter Workspace Panel */}
      <aside
        className={`relative z-[950] flex h-full shrink-0 flex-col border-r border-[#DCE2DE] bg-white transition-transform duration-200 dark:border-[#272D29] dark:bg-[#161918] ${
          panelOpen
            ? 'w-[340px] lg:w-[376px] translate-x-0'
            : 'w-0 -translate-x-full overflow-hidden border-r-0'
        }`}
      >
        {/* Top Row: Map Layer Mode + Lang + Theme */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E8ECE9] px-4 py-2.5 dark:border-[#242A27]">
          <div className="flex items-center gap-1 rounded-lg bg-[#F2F4F3] p-0.5 dark:bg-[#222825]">
            {(['both', 'pins', 'hotspots'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setMapLayerMode(mode)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  mapLayerMode === mode
                    ? 'bg-white text-[#183D34] shadow-xs dark:bg-[#111413] dark:text-[#34D399]'
                    : 'text-[#5C6861] hover:text-[#111815] dark:text-[#98A39D] dark:hover:text-[#F1F3F2]'
                }`}
              >
                {mode === 'both'
                  ? lang === 'bn'
                    ? 'উভয়'
                    : 'All'
                  : mode === 'pins'
                    ? lang === 'bn'
                      ? 'পিন'
                      : 'Pins'
                    : lang === 'bn'
                      ? 'হটস্পট'
                      : 'Heat'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label="Toggle language"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#DCE2DE] bg-white px-2.5 text-[12px] font-semibold text-[#183D34] hover:bg-[#F2F4F3] whitespace-nowrap dark:border-[#2F3632] dark:bg-[#1D221F] dark:text-[#E5E9E6]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'EN' : 'বাং'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#DCE2DE] bg-white text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:bg-[#1D221F] dark:text-[#E5E9E6]"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Live Auto-Crawl Control Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E8ECE9] bg-[#F4F7F5] px-4 py-2.5 text-[12px] dark:border-[#242A27] dark:bg-[#131816]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-semibold text-[#183D34] dark:text-[#34D399]">
              <span
                aria-hidden="true"
                className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                  crawlStatus?.isCrawling
                    ? 'animate-ping bg-[#D97706]'
                    : crawlStatus
                      ? 'animate-pulse bg-[#10B981]'
                      : 'bg-[#9CA6A0]'
                }`}
              />
              <span className="truncate">
                {crawlStatus?.isCrawling
                  ? lang === 'bn'
                    ? '১৫২টি গণমাধ্যম ক্রল হচ্ছে...'
                    : 'Crawling 152 outlets...'
                  : crawlStatus
                    ? lang === 'bn'
                      ? `অটো-ক্রল চালু · ${formatNum(crawlStatus.totalCrawledReports, lang)}টি নিউজ`
                      : `Auto-Crawl ON · ${crawlStatus.totalCrawledReports} live`
                    : lang === 'bn'
                      ? 'অটো-ক্রল চালু হচ্ছে...'
                      : 'Starting auto-crawl...'}
              </span>
            </div>
            <div className="font-mono-num truncate text-[11px] text-[#5C6861] dark:text-[#8E9A94]">
              {crawlStatus
                ? `${formatNum(crawlStatus.checkedCount, lang)}/${formatNum(crawlStatus.totalSources, lang)} ${
                    lang === 'bn' ? 'সূত্র পরীক্ষিত' : 'checked'
                  }`
                : lang === 'bn'
                  ? 'লাইভ ফিডের সাথে যুক্ত হচ্ছে...'
                  : 'Connecting to live feed...'}
              {crawlStatus?.lastCrawlFinishedAt &&
                ` · ${new Date(crawlStatus.lastCrawlFinishedAt).toLocaleTimeString(
                  lang === 'bn' ? 'bn-BD' : 'en-US',
                  { hour: '2-digit', minute: '2-digit' }
                )}`}
            </div>
          </div>

          <button
            type="button"
            disabled={crawlStatus?.isCrawling}
            onClick={() =>
              onTriggerCrawl({
                batch: 'fast',
                date: filters.selectedDate || undefined,
              })
            }
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md bg-[#183D34] px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#123029] disabled:opacity-50 whitespace-nowrap dark:bg-[#10B981] dark:text-[#0B1411]"
          >
            <RefreshCw className={`h-3 w-3 ${crawlStatus?.isCrawling ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'ক্রল করুন' : 'Crawl'}</span>
          </button>
        </div>

        {/* Clickable Date Selector */}
        <div className="space-y-2 border-b border-[#E8ECE9] px-4 py-3 dark:border-[#242A27]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1F2723] dark:text-[#E5E9E6]">
              <Calendar className="h-3.5 w-3.5 text-[#183D34] dark:text-[#34D399]" />
              {lang === 'bn' ? 'তারিখ নির্বাচন (ক্লিক করুন)' : 'Select Date'}
            </span>
            <input
              type="date"
              aria-label="Pick specific date"
              value={filters.selectedDate}
              onChange={(e) => handleSelectDate(e.target.value)}
              className="h-7 cursor-pointer rounded-md border border-[#DCE2DE] bg-white px-2 font-mono-num text-[11.5px] text-[#111815] dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
            />
          </div>

          <div className="custom-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, selectedDate: '' })}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap shrink-0 ${
                filters.selectedDate === ''
                  ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                  : 'bg-[#F2F4F3] text-[#3B4540] hover:bg-[#E4E8E5] dark:bg-[#222825] dark:text-[#C5CDC8]'
              }`}
            >
              {lang === 'bn' ? 'সব তারিখ' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectDate(todayIso)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap shrink-0 ${
                filters.selectedDate === todayIso
                  ? 'bg-[#B91C1C] text-white dark:bg-[#F87171] dark:text-[#1A0D0D]'
                  : 'bg-[#F2F4F3] text-[#3B4540] hover:bg-[#E4E8E5] dark:bg-[#222825] dark:text-[#C5CDC8]'
              }`}
            >
              {lang === 'bn' ? 'আজ' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectDate(yesterdayIso)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap shrink-0 ${
                filters.selectedDate === yesterdayIso
                  ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                  : 'bg-[#F2F4F3] text-[#3B4540] hover:bg-[#E4E8E5] dark:bg-[#222825] dark:text-[#C5CDC8]'
              }`}
            >
              {lang === 'bn' ? 'গতকাল' : 'Yesterday'}
            </button>
            {availableDateButtons.map(({ isoDate, count }) => (
              <button
                key={isoDate}
                type="button"
                onClick={() => handleSelectDate(isoDate)}
                className={`cursor-pointer rounded-md px-2 py-1 text-[11.5px] font-medium whitespace-nowrap shrink-0 ${
                  filters.selectedDate === isoDate
                    ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                    : 'bg-[#F2F4F3] text-[#3B4540] hover:bg-[#E4E8E5] dark:bg-[#222825] dark:text-[#C5CDC8]'
                }`}
              >
                {isoDateToDisplay(isoDate, lang)}{' '}
                <span className="font-mono-num opacity-75">({formatNum(count, lang)})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Search & Core Filters */}
        <div className="space-y-2.5 border-b border-[#E8ECE9] px-4 py-3 dark:border-[#242A27]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#76827B]" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              placeholder={
                lang === 'bn'
                  ? 'জেলা, থানা বা খবর খুঁজুন...'
                  : 'Search district, area, news...'
              }
              className="h-9 w-full rounded-lg border border-[#DCE2DE] bg-[#F8F9F8] pr-8 pl-9 text-[13px] text-[#111815] placeholder:text-[#76827B] focus:border-[#183D34] focus:bg-white focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
            />
            {filters.search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onFiltersChange({ ...filters, search: '' })}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#76827B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by division"
              value={filters.division}
              onChange={(e) =>
                onFiltersChange({ ...filters, division: e.target.value, districtId: 'all' })
              }
              className="h-8 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-2 text-[12.5px] text-[#1F2723] dark:border-[#2E3531] dark:bg-[#1D221F] dark:text-[#E5E9E6]"
            >
              <option value="all">{lang === 'bn' ? 'সকল বিভাগ' : 'All Divisions'}</option>
              {DIVISIONS.map((d) => (
                <option key={d.bn} value={d.bn}>
                  {lang === 'bn' ? d.bn : d.en}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by district"
              value={filters.districtId}
              onChange={(e) => onFiltersChange({ ...filters, districtId: e.target.value })}
              className="h-8 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-2 text-[12.5px] text-[#1F2723] dark:border-[#2E3531] dark:bg-[#1D221F] dark:text-[#E5E9E6]"
            >
              <option value="all">{lang === 'bn' ? 'সকল জেলা (৬৪)' : 'All Districts'}</option>
              {districtsInDivision.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'bn' ? d.name : d.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORY_ORDER.map((cat) => {
              const active = filters.categories.includes(cat);
              const color = getCategoryColor(cat, isDark);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#183D34] bg-[#183D34] text-white dark:border-[#34D399] dark:bg-[#34D399]/18 dark:text-[#ECFDF5]'
                      : 'border-[#DCE2DE] bg-[#F8F9F8] text-[#3B4540] dark:border-[#2C332F] dark:bg-[#1D221F] dark:text-[#C5CDC8]'
                  }`}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-xs"
                    style={{ backgroundColor: active ? '#FFFFFF' : color }}
                  />
                  <span>{getCategoryLabel(cat, lang, true)}</span>
                  <span className="font-mono-num text-[10.5px] opacity-75">
                    {formatNum(categoryCounts[cat] || 0, lang)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11.5px]">
            <div className="flex items-center gap-1">
              {(['all', 'crawled', 'curated'] as const).map((orig) => (
                <button
                  key={orig}
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, origin: orig })}
                  className={`cursor-pointer rounded px-2 py-0.5 font-medium transition-colors ${
                    filters.origin === orig
                      ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                      : 'bg-[#F2F4F3] text-[#49544E] dark:bg-[#222825] dark:text-[#AEB7B2]'
                  }`}
                >
                  {orig === 'all'
                    ? lang === 'bn'
                      ? 'সব'
                      : 'All'
                    : orig === 'crawled'
                      ? lang === 'bn'
                        ? 'লাইভ'
                        : 'Live'
                      : lang === 'bn'
                        ? 'আর্কাইভ'
                        : 'Archive'}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onResetFilters();
                  setCamera({
                    lat: BANGLADESH_CENTER[0],
                    lng: BANGLADESH_CENTER[1],
                    zoom: 7,
                    key: `reset-${Date.now()}`,
                  });
                }}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#B91C1C] hover:underline dark:text-[#F87171]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Feed Summary */}
        <div className="flex items-center justify-between border-b border-[#E8ECE9] bg-[#F8F9F8] px-4 py-2 text-[12px] text-[#525D57] dark:border-[#242A27] dark:bg-[#121514] dark:text-[#98A39D]">
          <span>
            <strong className="font-mono-num text-[#111815] dark:text-[#F1F3F2]">
              {formatNum(visibleIncidents.length, lang)}
            </strong>{' '}
            {filters.selectedDate
              ? lang === 'bn'
                ? `টি নিউজ (${activeDateHeader})`
                : `news (${activeDateHeader})`
              : lang === 'bn'
                ? 'টি দৃশ্যমান ঘটনা'
                : 'visible events'}
          </span>
          {filters.selectedDate && (
            <button
              type="button"
              disabled={crawlStatus?.isCrawling}
              onClick={() => onTriggerCrawl({ batch: 'all', date: filters.selectedDate })}
              className="cursor-pointer font-semibold text-[#183D34] hover:underline disabled:opacity-50 dark:text-[#34D399]"
            >
              {lang === 'bn' ? 'এই দিন ক্রল করুন' : 'Crawl date'}
            </button>
          )}
        </div>

        {/* Scrollable Date-Filtered News List */}
        <div className="custom-scroll flex-1 divide-y divide-[#ECEFEA] overflow-y-auto dark:divide-[#232926]">
          {visibleIncidents.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-[13.5px] font-medium text-[#3B4540] dark:text-[#C5CDC8]">
                {filters.selectedDate
                  ? lang === 'bn'
                    ? `${activeDateHeader} তারিখে কোনো নিউজ পাওয়া যায়নি`
                    : `No news found for ${activeDateHeader}`
                  : lang === 'bn'
                    ? 'এই ফিল্টারে কোনো ঘটনা পাওয়া যায়নি'
                    : 'No incidents match these filters'}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {filters.selectedDate && (
                  <button
                    type="button"
                    disabled={crawlStatus?.isCrawling}
                    onClick={() =>
                      onTriggerCrawl({ batch: 'fast', date: filters.selectedDate })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#183D34] px-3 py-1.5 text-[12px] font-semibold text-white dark:bg-[#10B981] dark:text-[#0B1411]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>
                      {lang === 'bn' ? 'এই তারিখের নিউজ ক্রল করুন' : 'Crawl this date'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="cursor-pointer rounded-lg border border-[#DCE2DE] px-3 py-1.5 text-[12px] font-medium text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2E3531] dark:text-[#34D399]"
                >
                  {lang === 'bn' ? 'সব তারিখ দেখুন' : 'Show All'}
                </button>
              </div>
            </div>
          ) : (
            visibleIncidents
              .slice()
              .sort((a, b) => {
                const da = getIncidentIsoDate(a);
                const db = getIncidentIsoDate(b);
                if (db !== da) return db.localeCompare(da);
                return b.severity - a.severity;
              })
              .slice(0, 150)
              .map((ev) => {
                const catColor = getCategoryColor(ev.primaryCategory, isDark);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      setCamera({
                        lat: ev.lat,
                        lng: ev.lng,
                        zoom: 12,
                        key: `click-${ev.id}-${Date.now()}`,
                      });
                      setHoveredMarker(ev);
                      onSelectIncident(ev);
                    }}
                    className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-[#F5F7F6] dark:hover:bg-[#1E2320]"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#637069] dark:text-[#929D97]">
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-xs"
                        style={{ backgroundColor: catColor }}
                      />
                      <span className="font-mono-num whitespace-nowrap">{ev.dateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium">{getDistrictName(ev, lang)}</span>
                      {ev.origin === 'crawled' && ev.sourceName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#B91C1C] dark:text-[#F87171]">
                            {ev.sourceName}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="line-clamp-2 text-[13.5px] leading-snug font-medium text-[#111815] dark:text-[#ECEFEE]">
                      {ev.summary}
                    </p>
                  </button>
                );
              })
          )}
        </div>
      </aside>

      {/* Main Map Viewport (Google Maps when key available, Free OSM/CARTO otherwise) */}
      <div className="relative flex-1 h-full">
        {useGoogleMaps ? (
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker']}
            language={lang}
            region="BD"
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              colorScheme={isDark ? 'DARK' : 'LIGHT'}
              defaultCenter={{ lat: BANGLADESH_CENTER[0], lng: BANGLADESH_CENTER[1] }}
              defaultZoom={7}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={true}
              fullscreenControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <CameraController
                centerLat={camera.lat}
                centerLng={camera.lng}
                zoom={camera.zoom}
                triggerKey={camera.key}
              />

              <DistrictHotspotCircles
                visibleIncidents={visibleIncidents}
                districts={districts}
                enabled={mapLayerMode === 'hotspots' || mapLayerMode === 'both'}
                strong={mapLayerMode === 'hotspots'}
                isDark={isDark}
                onSelectDistrict={(distId) =>
                  onFiltersChange({ ...filters, districtId: distId })
                }
              />

              {(mapLayerMode === 'pins' || mapLayerMode === 'both') &&
                positionedIncidents.map(({ ev, lat, lng }) => {
                  const size = ev.severity >= 4 ? 22 : ev.severity === 3 ? 18 : 15;
                  const color = getCategoryColor(ev.primaryCategory, isDark);
                  return (
                    <AdvancedMarker
                      key={ev.id}
                      position={{ lat, lng }}
                      zIndex={ev.severity * 100}
                      title={`${ev.dateLabel} · ${getDistrictName(ev, lang)} — ${ev.summary}`}
                      onClick={() => {
                        setHoveredMarker(ev);
                        onSelectIncident(ev);
                      }}
                    >
                      <div
                        className="cs-marker-pin"
                        style={{
                          color,
                          width: size,
                          height: size,
                          filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.32))',
                        }}
                        dangerouslySetInnerHTML={{
                          __html: getPinSvg(ev.primaryCategory, size),
                        }}
                      />
                    </AdvancedMarker>
                  );
                })}

              {hoveredMarker && (
                <InfoWindow
                  position={{ lat: hoveredMarker.lat, lng: hoveredMarker.lng }}
                  onCloseClick={() => setHoveredMarker(null)}
                >
                  <div className="max-w-[230px] p-1 font-sans text-[#111815]">
                    <div className="font-mono-num text-[11px] text-[#5C6861]">
                      {hoveredMarker.dateLabel} · {getDistrictName(hoveredMarker, lang)}
                    </div>
                    <div className="mt-1 text-[13px] font-semibold leading-snug">
                      {hoveredMarker.summary}
                    </div>
                    {hoveredMarker.sourceName && (
                      <div className="mt-1 text-[11px] font-medium text-[#B91C1C]">
                        {hoveredMarker.sourceName}
                      </div>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
        ) : (
          <FreeMapCanvas
            positionedIncidents={positionedIncidents}
            visibleIncidents={visibleIncidents}
            districts={districts}
            mapLayerMode={mapLayerMode}
            isDark={isDark}
            lang={lang}
            camera={camera}
            onSelectIncident={onSelectIncident}
            onSelectDistrict={(distId) =>
              onFiltersChange({ ...filters, districtId: distId })
            }
          />
        )}

        {/* Map Engine Switcher (OpenStreetMap default, Google Maps optional when key is set) */}
        {MAPS_API_KEY && !gmpQuotaExceeded && (
          <button
            type="button"
            onClick={() => setMapEngine((m) => (m === 'google' ? 'free' : 'google'))}
            className="absolute top-3 left-36 z-[900] hidden h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D7DED9] bg-white/95 px-3 text-[12px] font-semibold text-[#183D34] shadow-md backdrop-blur-sm transition-colors hover:bg-[#F2F4F3] sm:inline-flex dark:border-[#2E3531] dark:bg-[#181C1A]/95 dark:text-[#34D399]"
          >
            {useGoogleMaps ? 'OpenStreetMap' : 'Google Maps'}
          </button>
        )}

        {/* Sidebar Toggle Button */}
        <button
          type="button"
          onClick={() => setPanelOpen((p) => !p)}
          aria-label="Toggle filter sidebar"
          className="absolute top-3 left-3 z-[900] inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D7DED9] bg-white/95 px-3 text-[13px] font-medium text-[#183D34] shadow-md backdrop-blur-sm transition-colors hover:bg-[#F2F4F3] dark:border-[#2E3531] dark:bg-[#181C1A]/95 dark:text-[#F1F3F2]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">
            {panelOpen
              ? lang === 'bn'
                ? 'তালিকা লুকান'
                : 'Hide'
              : lang === 'bn'
                ? 'তারিখ ও নিউজ'
                : 'News Feed'}
          </span>
        </button>

        {/* Legend */}
        <div className="absolute top-3 right-3 z-[900] hidden rounded-lg border border-[#D7DED9] bg-white/92 px-3 py-2 text-[11.5px] shadow-md backdrop-blur-sm lg:block dark:border-[#2C332F] dark:bg-[#161918]/92">
          <div className="space-y-1.5">
            {CATEGORY_ORDER.map((cat) => (
              <div key={cat} className="flex items-center gap-2 text-[#2F3833] dark:text-[#D1D8D4]">
                <span
                  className="inline-flex h-3.5 w-3.5 items-center justify-center"
                  style={{ color: getCategoryColor(cat, isDark) }}
                  dangerouslySetInnerHTML={{ __html: getPinSvg(cat, 13) }}
                />
                <span className="whitespace-nowrap">
                  {getCategoryLabel(cat, lang, true)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Floating Chronological Timeline Scrubber Dock */}
        <div className="absolute right-3 bottom-4 left-3 z-[900] mx-auto max-w-3xl rounded-xl border border-[#D7DED9] bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md dark:border-[#2C332F] dark:bg-[#161918]/95">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => {
                  const next = Math.max(1, currentDay - 1);
                  onDayChange(next);
                  if (filters.selectedDate) {
                    onFiltersChange({ ...filters, selectedDate: dayIndexToIsoDate(next) });
                  }
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#DCE2DE] text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:text-[#E5E9E6]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
                onClick={() => {
                  if (filters.selectedDate) {
                    onFiltersChange({ ...filters, selectedDate: '' });
                  }
                  onTogglePlay();
                }}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#183D34] px-3 text-[12.5px] font-semibold text-white hover:bg-[#123029] dark:bg-[#10B981] dark:text-[#0B1411]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>
                  {isPlaying
                    ? lang === 'bn'
                      ? 'থামান'
                      : 'Pause'
                    : lang === 'bn'
                      ? 'চালান'
                      : 'Play'}
                </span>
              </button>
              <button
                type="button"
                aria-label="Next day"
                onClick={() => {
                  const next = Math.min(MAX_DAY_INDEX, currentDay + 1);
                  onDayChange(next);
                  if (filters.selectedDate) {
                    onFiltersChange({ ...filters, selectedDate: dayIndexToIsoDate(next) });
                  }
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#DCE2DE] text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:text-[#E5E9E6]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <span className="ml-2 font-mono-num text-[13.5px] font-semibold text-[#111815] dark:text-[#F1F3F2]">
                {activeDateHeader}
              </span>
              <span className="hidden text-[12px] text-[#637069] sm:inline dark:text-[#98A39D]">
                ·{' '}
                <span className="font-mono-num">
                  {formatNum(visibleIncidents.length, lang)}
                </span>{' '}
                {lang === 'bn' ? 'খবর' : 'items'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5 rounded-lg bg-[#F2F4F3] p-0.5 dark:bg-[#222825]">
                <button
                  type="button"
                  onClick={() => {
                    onFiltersChange({ ...filters, selectedDate: '' });
                    onTimelineModeChange('cumulative');
                  }}
                  className={`cursor-pointer rounded-md px-2 py-1 text-[11.5px] font-medium whitespace-nowrap ${
                    !filters.selectedDate && timelineMode === 'cumulative'
                      ? 'bg-white text-[#183D34] shadow-xs dark:bg-[#111413] dark:text-[#34D399]'
                      : 'text-[#5C6861] dark:text-[#98A39D]'
                  }`}
                >
                  {lang === 'bn' ? 'ক্রমযোজিত' : 'Cumulative'}
                </button>
                <button
                  type="button"
                  onClick={() => onTimelineModeChange('single')}
                  className={`cursor-pointer rounded-md px-2 py-1 text-[11.5px] font-medium whitespace-nowrap ${
                    filters.selectedDate || timelineMode === 'single'
                      ? 'bg-white text-[#183D34] shadow-xs dark:bg-[#111413] dark:text-[#34D399]'
                      : 'text-[#5C6861] dark:text-[#98A39D]'
                  }`}
                >
                  {lang === 'bn' ? 'নির্দিষ্ট দিন' : 'Single Day'}
                </button>
              </div>

              <button
                type="button"
                aria-label="Cycle playback speed"
                onClick={() =>
                  onPlaySpeedChange(playSpeed === 1 ? 2 : playSpeed === 2 ? 4 : 1)
                }
                className="cursor-pointer rounded-md border border-[#DCE2DE] px-2 py-1 font-mono-num text-[11.5px] font-semibold text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:text-[#34D399]"
              >
                {playSpeed}×
              </button>
            </div>
          </div>

          <div className="relative pt-1">
            <div className="mb-0.5 flex h-7 items-end gap-[2px]">
              {dailyHistogram.map((count, idx) => {
                const day = idx + 1;
                const iso = dayIndexToIsoDate(day);
                const active = filters.selectedDate
                  ? filters.selectedDate === iso
                  : timelineMode === 'cumulative'
                    ? day <= currentDay
                    : day === currentDay;
                const heightPct = count > 0 ? Math.max(20, (count / maxHistValue) * 100) : 8;
                return (
                  <button
                    key={day}
                    type="button"
                    title={`${dayIndexToDateLabel(day, lang)}: ${count}`}
                    onClick={() => handleSelectDate(iso)}
                    className="flex h-full flex-1 cursor-pointer items-end"
                  >
                    <span
                      className="block w-full rounded-t-[1px] transition-colors"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: active
                          ? isDark
                            ? '#34D399'
                            : '#183D34'
                          : isDark
                            ? '#2C3430'
                            : '#DDE3DF',
                      }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="relative flex h-4 items-center">
              <div className="pointer-events-none absolute right-0 left-0 h-[4px] rounded-full bg-[#E1E6E2] dark:bg-[#2A312D]" />
              <div
                className="pointer-events-none absolute left-0 h-[4px] rounded-full bg-[#183D34] dark:bg-[#34D399]"
                style={{
                  width: `${((currentDay - 1) / (MAX_DAY_INDEX - 1)) * 100}%`,
                }}
              />
              <input
                type="range"
                min={1}
                max={MAX_DAY_INDEX}
                value={currentDay}
                aria-label="Timeline date slider"
                onChange={(e) => {
                  const d = Number(e.target.value);
                  onDayChange(d);
                  if (filters.selectedDate) {
                    onFiltersChange({ ...filters, selectedDate: dayIndexToIsoDate(d) });
                  }
                }}
                className="timeline-slider relative z-10 w-full"
              />
            </div>

            <div className="mt-1 flex items-center justify-between font-mono-num text-[10.5px] text-[#637069] dark:text-[#8E9A94]">
              <span>{lang === 'bn' ? '১ নভেম্বর' : 'Nov 1'}</span>
              <span>{lang === 'bn' ? '১৫ নভেম্বর' : 'Nov 15'}</span>
              <span>{lang === 'bn' ? '১ ডিসেম্বর' : 'Dec 1'}</span>
              <span>{lang === 'bn' ? '১৫ ডিসেম্বর' : 'Dec 15'}</span>
              <span>{lang === 'bn' ? '২৯ ডিসেম্বর' : 'Dec 29'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
