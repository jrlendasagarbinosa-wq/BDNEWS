import { onAuthStateChanged, type User } from 'firebase/auth';
import { Globe, Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutSourcesView } from './components/AboutSourcesView';
import { DistrictsView } from './components/DistrictsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IncidentDetailModal } from './components/IncidentDetailModal';
import { MapWorkspace } from './components/MapWorkspace';
import { OverviewView } from './components/OverviewView';
import { ReportIncidentModal } from './components/ReportIncidentModal';
import { ReportsView } from './components/ReportsView';
import { StatisticsView } from './components/StatisticsView';
import { TopBar } from './components/TopBar';
import districtsData from './data/districts.json';
import incidentsData from './data/incidents.json';
import sourcesData from './data/sources.json';
import taxonomyData from './data/taxonomy.json';
import upazilasData from './data/upazilas.json';
import {
  ADMIN_EMAIL,
  auth,
  getDatabaseQuotaUrl,
  isBenignAuthCancel,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { MAX_DAY_INDEX } from './lib/constants';
import {
  createCitizenReportDoc,
  deleteCitizenReportDoc,
  subscribePublicCitizenReports,
  subscribeSavedIncidents,
  toggleSavedIncidentDoc,
} from './lib/firestoreService';
import type {
  CrawlStatusSnapshot,
  DistrictInfo,
  FilterState,
  IncidentRecord,
  Language,
  MacroCategory,
  NewsSource,
  SubCategory,
  ThemeMode,
  TimelineMode,
  UpazilaInfo,
  ViewRoute,
} from './types';

const STORAGE_THEME_KEY = 'bd_crime_map_theme_v1';
const STORAGE_LANG_KEY = 'bd_crime_map_lang_v1';
const STORAGE_CRAWL_CACHE_KEY = 'bd_crime_map_crawl_cache_v1';
const AUTO_RECRAWL_MS = 3 * 60 * 1000;

function loadCachedCrawledReports(): IncidentRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_CRAWL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IncidentRecord[]) : [];
  } catch {
    return [];
  }
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  division: 'all',
  districtId: 'all',
  categories: [],
  minSeverity: 1,
  origin: 'all',
  selectedDate: '',
};

const districts = districtsData as DistrictInfo[];
const upazilas = upazilasData as UpazilaInfo[];
const curatedIncidents = incidentsData as IncidentRecord[];
const sources = sourcesData as NewsSource[];
const macros = taxonomyData.macros as MacroCategory[];
const subcategories = taxonomyData.subcategories as SubCategory[];

export default function App() {
  const [activeView, setActiveView] = useState<ViewRoute>('map');
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem(STORAGE_LANG_KEY) === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [citizenReports, setCitizenReports] = useState<IncidentRecord[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(false);
  const [crawledReports, setCrawledReports] = useState<IncidentRecord[]>(() =>
    loadCachedCrawledReports()
  );
  const [crawlStatus, setCrawlStatus] = useState<CrawlStatusSnapshot | null>(null);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [currentDay, setCurrentDay] = useState<number>(MAX_DAY_INDEX);
  const [timelineMode, setTimelineMode] = useState<TimelineMode>('cumulative');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2 | 4>(1);

  const [selectedIncident, setSelectedIncident] = useState<IncidentRecord | null>(null);
  const [focusTarget, setFocusTarget] = useState<IncidentRecord | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Public community reports synced live from Firestore (bounded to 100 docs)
  useEffect(() => {
    const unsub = subscribePublicCitizenReports(
      (records) => setCitizenReports(records),
      () => setFirestoreQuotaExceeded(true)
    );
    return unsub;
  }, []);

  // Private bookmarked incidents synced when signed in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setSavedIds(new Set());
      return;
    }
    const unsub = subscribeSavedIncidents(
      uid,
      (ids) => setSavedIds(ids),
      () => setFirestoreQuotaExceeded(true)
    );
    return unsub;
  }, [authReady, uid]);

  const fetchLiveUpdates = useCallback(async () => {
    try {
      const [statusRes, reportsRes] = await Promise.all([
        fetch('/api/crawl/status'),
        fetch('/api/crawl/reports'),
      ]);
      const statusIsJson =
        statusRes.ok && (statusRes.headers.get('content-type') ?? '').includes('application/json');
      const reportsIsJson =
        reportsRes.ok &&
        (reportsRes.headers.get('content-type') ?? '').includes('application/json');

      if (statusIsJson) {
        const st = (await statusRes.json()) as CrawlStatusSnapshot;
        setCrawlStatus(st);
        const ageMs = st.lastCrawlFinishedAt
          ? Date.now() - Date.parse(st.lastCrawlFinishedAt)
          : Infinity;
        if (!st.isCrawling && (st.totalCrawledReports === 0 || ageMs > AUTO_RECRAWL_MS)) {
          void fetch('/api/crawl/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batch: 'fast' }),
          }).catch(() => {});
        }
      }
      if (reportsIsJson) {
        const data = (await reportsRes.json()) as { reports?: IncidentRecord[] };
        if (Array.isArray(data.reports)) {
          setCrawledReports(data.reports);
          try {
            localStorage.setItem(STORAGE_CRAWL_CACHE_KEY, JSON.stringify(data.reports.slice(0, 200)));
          } catch {
            // ignore storage quota errors
          }
        }
      }
    } catch {
      // Backend crawler may still be booting; keep cached reports and retry next poll
    }
  }, []);

  const triggerCrawl = useCallback(
    async (opts?: { batch?: string; sourceId?: string; date?: string }) => {
      setCrawlStatus((prev) => (prev ? { ...prev, isCrawling: true } : prev));
      try {
        const res = await fetch('/api/crawl/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts ?? { batch: 'all' }),
        });
        if (res.ok && (res.headers.get('content-type') ?? '').includes('application/json')) {
          const data = (await res.json()) as { status?: CrawlStatusSnapshot };
          if (data.status) setCrawlStatus(data.status);
          await fetchLiveUpdates();
        }
      } catch {
        // ignore transient network errors
      } finally {
        void fetchLiveUpdates();
      }
    },
    [fetchLiveUpdates]
  );

  // Initial load + automatic background sync (30s poll) + auto re-crawl every 3 minutes
  useEffect(() => {
    void fetchLiveUpdates();
    const pollTimer = window.setInterval(() => {
      void fetchLiveUpdates();
    }, 30_000);
    const crawlTimer = window.setInterval(() => {
      void triggerCrawl({ batch: 'fast' });
    }, AUTO_RECRAWL_MS);
    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(crawlTimer);
    };
  }, [fetchLiveUpdates, triggerCrawl]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    if (!isPlaying) return;
    const ms = playSpeed === 4 ? 140 : playSpeed === 2 ? 280 : 520;
    const id = window.setInterval(() => {
      setCurrentDay((prev) => {
        if (prev >= MAX_DAY_INDEX) {
          setIsPlaying(false);
          return MAX_DAY_INDEX;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, playSpeed]);

  const allIncidents = useMemo(
    () => [...citizenReports, ...crawledReports, ...curatedIncidents],
    [citizenReports, crawledReports]
  );

  const filteredIncidents = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return allIncidents.filter((ev) => {
      if (filters.division !== 'all' && ev.division !== filters.division) return false;
      if (filters.districtId !== 'all' && ev.districtId !== filters.districtId) {
        return false;
      }
      if (
        filters.categories.length > 0 &&
        !filters.categories.includes(ev.primaryCategory) &&
        !ev.categories.some((c) => filters.categories.includes(c))
      ) {
        return false;
      }
      if (ev.severity < filters.minSeverity) return false;
      if (filters.origin !== 'all' && ev.origin !== filters.origin) return false;
      if (!q) return true;
      return (
        ev.summary.toLowerCase().includes(q) ||
        ev.details.toLowerCase().includes(q) ||
        ev.district.toLowerCase().includes(q) ||
        ev.districtEn.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        (ev.sourceName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allIncidents, filters]);

  const handleTogglePlay = () => {
    if (!isPlaying && currentDay >= MAX_DAY_INDEX) {
      setCurrentDay(1);
    }
    setIsPlaying((p) => !p);
  };

  const handleSignIn = useCallback(async () => {
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      if (isBenignAuthCancel(err)) {
        return;
      }
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/popup-blocked') {
        setAuthNotice(
          lang === 'bn'
            ? 'ব্রাউজার লগইন পপ-আপ ব্লক করেছে। অনুগ্রহ করে পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
            : 'Sign-in popup was blocked by your browser. Please allow popups and try again.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice(
          lang === 'bn'
            ? 'এই ডোমেইনটি Firebase Authentication-এ অনুমোদিত নয়।'
            : 'This domain is not authorized in Firebase Authentication.'
        );
      } else {
        setAuthNotice(
          lang === 'bn'
            ? 'Google লগইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Google Sign-In could not be completed. Please try again.'
        );
      }
    }
  }, [lang]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  }, []);

  const handleAddCitizenReport = async (record: IncidentRecord) => {
    if (!user) {
      throw new Error(
        lang === 'bn'
          ? 'রিপোর্ট সংরক্ষণ করতে আগে Google দিয়ে লগইন করুন।'
          : 'Please sign in with Google to submit a report.'
      );
    }
    await createCitizenReportDoc(record, user);
    setCurrentDay(MAX_DAY_INDEX);
    setActiveView('map');
    setFocusTarget(record);
  };

  const handleDeleteCitizenReport = (id: string) => {
    void deleteCitizenReportDoc(id).catch((err) => {
      console.error('Delete citizen report error:', err);
    });
    if (selectedIncident?.id === id) setSelectedIncident(null);
  };

  const handleToggleSaveIncident = (inc: IncidentRecord) => {
    if (!user) {
      void handleSignIn();
      return;
    }
    const safeId = inc.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
    void toggleSavedIncidentDoc(user.uid, inc, savedIds.has(safeId)).catch((err) => {
      console.error('Toggle saved incident error:', err);
    });
  };

  const isAdminUser =
    Boolean(user?.emailVerified) && user?.email === ADMIN_EMAIL;

  const handleViewIncidentOnMap = (inc: IncidentRecord) => {
    setActiveView('map');
    setFocusTarget(inc);
  };

  const handleJumpToDistrictOnMap = (districtId: string) => {
    const dist = districts.find((d) => d.id === districtId);
    setFilters({
      ...DEFAULT_FILTERS,
      division: dist?.division ?? 'all',
      districtId,
    });
    setCurrentDay(MAX_DAY_INDEX);
    setTimelineMode('cumulative');
    setActiveView('map');
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F6F7F5] text-[#111815] transition-colors dark:bg-[#111312] dark:text-[#F1F3F2]">
        {gmpQuotaExceeded && (
          <div className="sticky top-0 z-[2200] border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-amber-950 underline hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        {firestoreQuotaExceeded && (
          <div className="sticky top-0 z-[2190] border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 shadow-sm">
            <span>
              {lang === 'bn'
                ? 'Firebase ডেটাবেস কোটা পূর্ণ হয়েছে। আগামীকাল মধ্যরাতে (Pacific) রিসেট হবে অথবা '
                : 'Firestore daily quota reached (resets midnight Pacific). '}
              <a
                href={getDatabaseQuotaUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                {lang === 'bn' ? 'আপগ্রেড করুন' : 'Manage quota'}
              </a>
            </span>
          </div>
        )}
        <TopBar
          activeView={activeView}
          onNavigate={setActiveView}
          onOpenReportModal={() => setReportModalOpen(true)}
          lang={lang}
          user={user}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />
        {authNotice && (
          <div className="sticky top-[60px] z-[1050] flex items-center justify-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 shadow-sm">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="cursor-pointer font-semibold underline hover:text-amber-950"
            >
              {lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
            </button>
          </div>
        )}

      {activeView === 'map' ? (
        <MapWorkspace
          allIncidents={allIncidents}
          filteredIncidents={filteredIncidents}
          districts={districts}
          filters={filters}
          onFiltersChange={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          currentDay={currentDay}
          onDayChange={(day) => {
            setIsPlaying(false);
            setCurrentDay(day);
          }}
          timelineMode={timelineMode}
          onTimelineModeChange={setTimelineMode}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          playSpeed={playSpeed}
          onPlaySpeedChange={setPlaySpeed}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onSelectIncident={setSelectedIncident}
          focusTarget={focusTarget}
          onClearFocusTarget={() => setFocusTarget(null)}
          crawlStatus={crawlStatus}
          onTriggerCrawl={triggerCrawl}
          gmpQuotaExceeded={gmpQuotaExceeded}
        />
      ) : (
        <>
          <div className="border-b border-[#E7EBE8] bg-[#FAFBF9] dark:border-[#232926] dark:bg-[#131615]">
            <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-2 text-[12.5px] text-[#5C6861] md:px-6 dark:text-[#98A39D]">
              <span>
                {lang === 'bn'
                  ? `বাংলাদেশের ক্রাইম ম্যাপ · লাইভ অটো-ক্রল (${sources.length} গণমাধ্যম)`
                  : `Bangladesh Crime Map · Auto-Crawl (${sources.length} outlets)`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#DCE2DE] bg-white px-2.5 text-[12px] font-semibold text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2E3531] dark:bg-[#1A1E1C] dark:text-[#E5E9E6]"
                >
                  <Globe className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
                </button>
                <button
                  type="button"
                  aria-label="Toggle theme"
                  onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#DCE2DE] bg-white text-[#183D34] hover:bg-[#F2F4F3] dark:border-[#2E3531] dark:bg-[#1A1E1C] dark:text-[#E5E9E6]"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {activeView === 'overview' && (
            <OverviewView
              incidents={allIncidents}
              districts={districts}
              upazilaCount={upazilas.length}
              sourceCount={sources.length}
              lang={lang}
              isDark={theme === 'dark'}
              onSelectIncident={setSelectedIncident}
              onViewOnMap={handleViewIncidentOnMap}
              onJumpToDistrict={handleJumpToDistrictOnMap}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'districts' && (
            <DistrictsView
              districts={districts}
              upazilas={upazilas}
              incidents={allIncidents}
              lang={lang}
              isDark={theme === 'dark'}
              onSelectIncident={setSelectedIncident}
              onViewDistrictOnMap={handleJumpToDistrictOnMap}
              onViewIncidentOnMap={handleViewIncidentOnMap}
            />
          )}

          {activeView === 'reports' && (
            <ReportsView
              incidents={allIncidents}
              lang={lang}
              isDark={theme === 'dark'}
              onSelectIncident={setSelectedIncident}
              onViewOnMap={handleViewIncidentOnMap}
              onDeleteCitizenReport={handleDeleteCitizenReport}
            />
          )}

          {activeView === 'statistics' && (
            <StatisticsView
              incidents={allIncidents}
              macros={macros}
              subcategories={subcategories}
              lang={lang}
              isDark={theme === 'dark'}
            />
          )}

          {activeView === 'about' && (
            <AboutSourcesView
              sources={sources}
              incidentCount={allIncidents.length}
              crawledCount={crawledReports.length}
              districtCount={districts.length}
              upazilaCount={upazilas.length}
              lang={lang}
              crawlStatus={crawlStatus}
              onTriggerCrawl={triggerCrawl}
            />
          )}

          <footer className="mt-12 border-t border-[#E2E6E3] bg-white px-4 py-6 text-center text-[12.5px] text-[#637069] dark:border-[#242A27] dark:bg-[#131615] dark:text-[#8E9A94]">
            <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 sm:flex-row">
              <span>
                {lang === 'bn'
                  ? 'বাংলাদেশের ক্রাইম ম্যাপ — ১৫২টি গণমাধ্যম থেকে অটো-ক্রল ও জননিরাপত্তা তথ্য'
                  : 'Bangladesh Crime Map — Auto-crawled civic safety monitor'}
              </span>
              <span>
                {lang === 'bn' ? 'জরুরি প্রয়োজনে কল করুন ৯৯৯' : 'Emergency Helpline: 999'}
              </span>
            </div>
          </footer>
        </>
      )}

      <IncidentDetailModal
        incident={selectedIncident}
        macros={macros}
        isDark={theme === 'dark'}
        lang={lang}
        onClose={() => setSelectedIncident(null)}
        onViewOnMap={activeView === 'map' ? undefined : handleViewIncidentOnMap}
        onDeleteCitizenReport={handleDeleteCitizenReport}
        canDelete={
          Boolean(selectedIncident) &&
          (isAdminUser || (Boolean(user) && selectedIncident?.authorId === user?.uid))
        }
        isSaved={
          Boolean(selectedIncident) &&
          savedIds.has(
            (selectedIncident?.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128)
          )
        }
        onToggleSave={handleToggleSaveIncident}
      />

      <ReportIncidentModal
        open={reportModalOpen}
        districts={districts}
        upazilas={upazilas}
        lang={lang}
        user={user}
        onSignIn={() => void handleSignIn()}
        onClose={() => setReportModalOpen(false)}
        onSubmit={handleAddCitizenReport}
      />
      </div>
    </ErrorBoundary>
  );
}
