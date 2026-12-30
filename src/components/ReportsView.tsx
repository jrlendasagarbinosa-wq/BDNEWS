import { Download, MapPin, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CATEGORY_ORDER,
  DIVISIONS,
  formatNum,
  getCategoryColor,
  getCategoryLabel,
  getDistrictName,
  getDivisionName,
  getSeverityColor,
  getSeverityLabel,
} from '../lib/constants';
import { exportIncidentsCsv } from '../lib/exportCsv';
import type { IncidentCategory, IncidentRecord, Language } from '../types';

interface ReportsViewProps {
  incidents: IncidentRecord[];
  lang: Language;
  isDark: boolean;
  onSelectIncident: (inc: IncidentRecord) => void;
  onViewOnMap: (inc: IncidentRecord) => void;
  onDeleteCitizenReport: (id: string) => void;
}

type SortKey = 'date_desc' | 'date_asc' | 'severity_desc' | 'district_asc';

const PAGE_SIZE = 25;

export function ReportsView({
  incidents,
  lang,
  isDark,
  onSelectIncident,
  onViewOnMap,
  onDeleteCitizenReport,
}: ReportsViewProps) {
  const [query, setQuery] = useState('');
  const [division, setDivision] = useState('all');
  const [category, setCategory] = useState<'all' | IncidentCategory>('all');
  const [origin, setOrigin] = useState<'all' | 'curated' | 'crawled' | 'citizen'>('all');
  const [sortBy, setSortBy] = useState<SortKey>('date_desc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = incidents.filter((ev) => {
      if (division !== 'all' && ev.division !== division) return false;
      if (category !== 'all' && ev.primaryCategory !== category) return false;
      if (origin !== 'all' && ev.origin !== origin) return false;
      if (!q) return true;
      return (
        ev.summary.toLowerCase().includes(q) ||
        ev.details.toLowerCase().includes(q) ||
        ev.district.toLowerCase().includes(q) ||
        ev.districtEn.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return a.startDayIndex - b.startDayIndex;
        case 'severity_desc':
          return b.severity - a.severity || b.startDayIndex - a.startDayIndex;
        case 'district_asc':
          return a.districtEn.localeCompare(b.districtEn);
        case 'date_desc':
        default:
          return b.startDayIndex - a.startDayIndex || b.severity - a.severity;
      }
    });
  }, [incidents, query, division, category, origin, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-10">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E2E6E3] pb-5 md:flex-row md:items-end dark:border-[#262C29]">
        <div>
          <h1 className="font-editorial text-[clamp(1.7rem,2.8vw,2.25rem)] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn' ? 'সকল ঘটনার প্রতিবেদন' : 'Incident Reports Ledger'}
          </h1>
          <p className="mt-1 text-[14.5px] text-[#525D57] dark:text-[#9CA6A0]">
            {lang === 'bn'
              ? `মোট ${formatNum(filtered.length, lang)}টি প্রতিবেদন প্রদর্শিত হচ্ছে`
              : `Showing ${filtered.length} matching reports`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportIncidentsCsv(filtered)}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 self-start rounded-lg border border-[#DCE2DE] bg-white px-4 text-[13.5px] font-medium text-[#183D34] transition-colors hover:bg-[#F2F4F3] md:self-auto whitespace-nowrap dark:border-[#2F3632] dark:bg-[#191D1B] dark:text-[#34D399] dark:hover:bg-[#232926]"
        >
          <Download className="h-4 w-4" />
          <span>{lang === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="mb-5 grid gap-3 md:grid-cols-5">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#76827B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={
              lang === 'bn'
                ? 'শিরোনাম, স্থান বা বিবরণ দিয়ে খুঁজুন...'
                : 'Search summary, location, or details...'
            }
            className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white pr-8 pl-9 text-[13.5px] text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#161918] dark:text-[#F1F3F2]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setPage(1);
              }}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#76827B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by division"
          value={division}
          onChange={(e) => {
            setDivision(e.target.value);
            setPage(1);
          }}
          className="h-10 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-3 text-[13px] text-[#1F2723] dark:border-[#2E3531] dark:bg-[#161918] dark:text-[#E5E9E6]"
        >
          <option value="all">{lang === 'bn' ? 'সকল বিভাগ' : 'All Divisions'}</option>
          {DIVISIONS.map((d) => (
            <option key={d.bn} value={d.bn}>
              {lang === 'bn' ? d.bn : d.en}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as 'all' | IncidentCategory);
            setPage(1);
          }}
          className="h-10 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-3 text-[13px] text-[#1F2723] dark:border-[#2E3531] dark:bg-[#161918] dark:text-[#E5E9E6]"
        >
          <option value="all">{lang === 'bn' ? 'সকল ধরন' : 'All Categories'}</option>
          {CATEGORY_ORDER.map((c) => (
            <option key={c} value={c}>
              {getCategoryLabel(c, lang, true)}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter by origin"
            value={origin}
            onChange={(e) => {
              setOrigin(e.target.value as 'all' | 'curated' | 'crawled' | 'citizen');
              setPage(1);
            }}
            className="h-10 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-2.5 text-[12.5px] text-[#1F2723] dark:border-[#2E3531] dark:bg-[#161918] dark:text-[#E5E9E6]"
          >
            <option value="all">{lang === 'bn' ? 'সব উৎস' : 'All'}</option>
            <option value="crawled">{lang === 'bn' ? 'লাইভ ক্রল' : 'Live Crawled'}</option>
            <option value="curated">{lang === 'bn' ? 'নথিভুক্ত' : 'Curated'}</option>
            <option value="citizen">{lang === 'bn' ? 'নাগরিক' : 'Citizen'}</option>
          </select>

          <select
            aria-label="Sort reports"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="h-10 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-2.5 text-[12.5px] text-[#1F2723] dark:border-[#2E3531] dark:bg-[#161918] dark:text-[#E5E9E6]"
          >
            <option value="date_desc">{lang === 'bn' ? 'নতুন আগে' : 'Newest'}</option>
            <option value="date_asc">{lang === 'bn' ? 'পুরোনো আগে' : 'Oldest'}</option>
            <option value="severity_desc">{lang === 'bn' ? 'তীব্রতা' : 'Severity'}</option>
            <option value="district_asc">{lang === 'bn' ? 'জেলা (A-Z)' : 'District'}</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E6E3] bg-white dark:border-[#262C29] dark:bg-[#161918]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13.5px]">
            <thead className="border-b border-[#E2E6E3] bg-[#F8F9F8] text-[12px] text-[#5C6861] dark:border-[#262C29] dark:bg-[#121514] dark:text-[#98A39D]">
              <tr>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'জেলা ও স্থান' : 'Location'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'ঘটনার বিবরণ' : 'Summary'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'ধরন' : 'Category'}</th>
                <th className="px-4 py-3 text-right font-medium">
                  {lang === 'bn' ? 'তীব্রতা' : 'Severity'}
                </th>
                <th className="px-4 py-3 text-right font-medium">
                  {lang === 'bn' ? 'কাজ' : 'Action'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF] dark:divide-[#232926]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-[#5C6861] dark:text-[#98A39D]">
                    {lang === 'bn'
                      ? 'এই শর্তে কোনো প্রতিবেদন পাওয়া যায়নি।'
                      : 'No reports match the current filters.'}
                  </td>
                </tr>
              ) : (
                pageRows.map((ev) => (
                  <tr
                    key={ev.id}
                    className="transition-colors hover:bg-[#F5F7F6] dark:hover:bg-[#1C211E]"
                  >
                    <td className="font-mono-num px-4 py-3 whitespace-nowrap text-[#3B4540] dark:text-[#C5CDC8]">
                      {ev.dateLabel}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-[#111815] dark:text-[#F1F3F2]">
                        {getDistrictName(ev, lang)}
                      </div>
                      <div className="text-[12px] text-[#637069] dark:text-[#929D97]">
                        {ev.location} · {getDivisionName(ev.division, lang)}
                      </div>
                    </td>
                    <td className="max-w-[360px] px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectIncident(ev)}
                        className="line-clamp-2 cursor-pointer text-left font-medium text-[#111815] hover:text-[#183D34] dark:text-[#ECEFEE] dark:hover:text-[#34D399]"
                      >
                        {ev.summary}
                      </button>
                      {ev.origin === 'citizen' && (
                        <span className="mt-0.5 block text-[11.5px] font-medium text-[#183D34] dark:text-[#34D399]">
                          {lang === 'bn' ? 'নাগরিক প্রতিবেদন' : 'Citizen Report'}
                        </span>
                      )}
                      {ev.origin === 'crawled' && (
                        <span className="mt-0.5 block text-[11.5px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                          {lang === 'bn' ? 'লাইভ ক্রল' : 'Live Crawled'}
                          {ev.sourceName ? ` · ${ev.sourceName}` : ''}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#2F3833] dark:text-[#D1D8D4]">
                        <span
                          className="inline-block h-2 w-2 rounded-xs"
                          style={{
                            backgroundColor: getCategoryColor(ev.primaryCategory, isDark),
                          }}
                        />
                        {getCategoryLabel(ev.primaryCategory, lang, true)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span
                        className="font-mono-num text-[12.5px] font-semibold"
                        style={{ color: getSeverityColor(ev.severity, isDark) }}
                      >
                        {getSeverityLabel(ev.severity, lang)} ({ev.severity})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewOnMap(ev)}
                          aria-label="View on map"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#DCE2DE] text-[#183D34] hover:bg-[#EAF0ED] dark:border-[#2F3632] dark:text-[#34D399] dark:hover:bg-[#222E29]"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                        </button>
                        {ev.origin === 'citizen' && (
                          <button
                            type="button"
                            onClick={() => onDeleteCitizenReport(ev.id)}
                            aria-label="Delete citizen report"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEE2E2] dark:border-[#5B2121] dark:text-[#F87171]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E6E3] bg-[#F8F9F8] px-4 py-3 text-[13px] text-[#525D57] dark:border-[#262C29] dark:bg-[#121514] dark:text-[#98A39D]">
            <span className="font-mono-num">
              {lang === 'bn'
                ? `পৃষ্ঠা ${formatNum(safePage, lang)} / ${formatNum(totalPages, lang)}`
                : `Page ${safePage} of ${totalPages}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-md border border-[#DCE2DE] bg-white px-3 py-1 text-[12.5px] font-medium text-[#1F2723] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2F3632] dark:bg-[#1A1E1C] dark:text-[#E5E9E6]"
              >
                {lang === 'bn' ? 'পূর্ববর্তী' : 'Previous'}
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer rounded-md border border-[#DCE2DE] bg-white px-3 py-1 text-[12.5px] font-medium text-[#1F2723] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2F3632] dark:bg-[#1A1E1C] dark:text-[#E5E9E6]"
              >
                {lang === 'bn' ? 'পরবর্তী' : 'Next'}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
