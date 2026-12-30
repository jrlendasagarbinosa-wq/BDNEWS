import { ArrowRight, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import {
  CATEGORY_ORDER,
  DIVISIONS,
  MAX_DAY_INDEX,
  dayIndexToDateLabel,
  formatNum,
  getCategoryColor,
  getCategoryLabel,
  getDistrictName,
  getDivisionName,
  getSeverityColor,
  getSeverityLabel,
} from '../lib/constants';
import type {
  DistrictInfo,
  IncidentCategory,
  IncidentRecord,
  Language,
  ViewRoute,
} from '../types';

interface OverviewViewProps {
  incidents: IncidentRecord[];
  districts: DistrictInfo[];
  upazilaCount: number;
  sourceCount: number;
  lang: Language;
  isDark: boolean;
  onSelectIncident: (inc: IncidentRecord) => void;
  onViewOnMap: (inc: IncidentRecord) => void;
  onJumpToDistrict: (districtId: string) => void;
  onNavigate: (view: ViewRoute) => void;
}

export function OverviewView({
  incidents,
  districts,
  upazilaCount,
  sourceCount,
  lang,
  isDark,
  onSelectIncident,
  onViewOnMap,
  onJumpToDistrict,
  onNavigate,
}: OverviewViewProps) {
  const stats = useMemo(() => {
    const affectedDistricts = new Set(incidents.map((e) => e.districtId)).size;
    const criticalCount = incidents.filter((e) => e.severity >= 3).length;
    const citizenCount = incidents.filter((e) => e.origin === 'citizen').length;
    const fatalCount = incidents.filter((e) => e.primaryCategory === 'fatality').length;

    // Daily counts for Nov 1 -> Dec 29
    const daily = new Array<number>(MAX_DAY_INDEX).fill(0);
    for (const ev of incidents) {
      const idx = Math.max(1, Math.min(MAX_DAY_INDEX, ev.startDayIndex)) - 1;
      daily[idx] += 1;
    }

    // Division counts
    const byDiv = new Map<string, number>();
    for (const ev of incidents) {
      byDiv.set(ev.division, (byDiv.get(ev.division) ?? 0) + 1);
    }
    const divisionRows = DIVISIONS.map((d) => ({
      bn: d.bn,
      en: d.en,
      count: byDiv.get(d.bn) ?? 0,
    })).sort((a, b) => b.count - a.count);

    // Top districts
    const byDist = new Map<string, { count: number; critical: number }>();
    for (const ev of incidents) {
      const cur = byDist.get(ev.districtId) ?? { count: 0, critical: 0 };
      cur.count += 1;
      if (ev.severity >= 3) cur.critical += 1;
      byDist.set(ev.districtId, cur);
    }
    const topDistricts = districts
      .map((d) => ({
        ...d,
        count: byDist.get(d.id)?.count ?? 0,
        critical: byDist.get(d.id)?.critical ?? 0,
      }))
      .sort((a, b) => b.count - a.count || b.critical - a.critical)
      .slice(0, 8);

    // Category breakdown
    const byCat: Record<IncidentCategory, number> = {
      fatality: 0,
      arson: 0,
      cocktail: 0,
      clash: 0,
      arrest: 0,
    };
    for (const ev of incidents) {
      byCat[ev.primaryCategory] = (byCat[ev.primaryCategory] || 0) + 1;
    }

    return {
      total: incidents.length,
      affectedDistricts,
      criticalCount,
      citizenCount,
      fatalCount,
      daily,
      maxDaily: Math.max(1, ...daily),
      divisionRows,
      maxDiv: Math.max(1, ...divisionRows.map((r) => r.count)),
      topDistricts,
      byCat,
    };
  }, [incidents, districts]);

  const recentHighlights = useMemo(() => {
    return [...incidents]
      .sort((a, b) => b.startDayIndex - a.startDayIndex || b.severity - a.severity)
      .slice(0, 8);
  }, [incidents]);

  const novCount = useMemo(
    () => incidents.filter((e) => e.startDayIndex <= 30).length,
    [incidents]
  );
  const decCount = incidents.length - novCount;

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-10">
      {/* Page Intro */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#E2E6E3] pb-6 md:flex-row md:items-end dark:border-[#262C29]">
        <div>
          <p className="mb-1 text-[13px] font-medium text-[#183D34] dark:text-[#34D399]">
            {lang === 'bn'
              ? '১ নভেম্বর – ২৯ ডিসেম্বর ২০২৬ · সমন্বিত পর্যবেক্ষণ'
              : 'Nov 1 – Dec 29, 2026 · Unified Civic Monitoring'}
          </p>
          <h1 className="font-editorial text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-bold text-[#111815] [text-wrap:balance] dark:text-[#F1F3F2]">
            {lang === 'bn' ? 'এক নজরে বাংলাদেশ' : 'Bangladesh at a Glance'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-[15px] text-[#525D57] dark:text-[#9CA6A0]">
            {lang === 'bn'
              ? `ক্রাইমস্পট বিডির ${formatNum(sourceCount, lang)}টি সংবাদ সূত্র ও ${formatNum(upazilaCount, lang)}টি থানার কাঠামোর সঙ্গে ৬৪ জেলার ক্রোনোলজিকাল ঘটনাক্রম একত্রিত।`
              : `Combining CrimeSpot BD's ${sourceCount} verified source index and ${upazilaCount} upazilas with the 64-district chronological incident timeline.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('map')}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 self-start rounded-lg border border-[#183D34] px-4 text-[13.5px] font-semibold text-[#183D34] transition-colors hover:bg-[#183D34] hover:text-white md:self-auto whitespace-nowrap dark:border-[#34D399] dark:text-[#34D399] dark:hover:bg-[#34D399] dark:hover:text-[#0B1411]"
        >
          <MapPin className="h-4 w-4" />
          <span>{lang === 'bn' ? 'ইন্টারেক্টিভ মানচিত্র খুলুন' : 'Open Live Map'}</span>
        </button>
      </div>

      {/* Primary KPI Strip (Clean hairline-separated grid, zero card-nesting) */}
      <section
        aria-label="Key metrics"
        className="mb-10 grid grid-cols-2 divide-y divide-[#E2E6E3] rounded-xl border border-[#E2E6E3] bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-[#262C29] dark:border-[#262C29] dark:bg-[#161918]"
      >
        <div className="px-5 py-5">
          <div className="text-[13px] text-[#5C6861] dark:text-[#98A39D]">
            {lang === 'bn' ? 'মোট নথিভুক্ত ঘটনা' : 'Total Incidents'}
          </div>
          <div className="font-mono-num mt-1.5 text-[30px] font-semibold tracking-tight text-[#111815] dark:text-[#F1F3F2]">
            {formatNum(stats.total, lang)}
          </div>
          <div className="mt-1 text-[12px] text-[#637069] dark:text-[#8E9A94]">
            {lang === 'bn'
              ? `নভেম্বর ${formatNum(novCount, lang)} · ডিসেম্বর ${formatNum(decCount, lang)}`
              : `Nov ${novCount} · Dec ${decCount}`}
          </div>
        </div>

        <div className="px-5 py-5">
          <div className="text-[13px] text-[#5C6861] dark:text-[#98A39D]">
            {lang === 'bn' ? 'আওতাভুক্ত জেলা' : 'Districts Covered'}
          </div>
          <div className="font-mono-num mt-1.5 text-[30px] font-semibold tracking-tight text-[#183D34] dark:text-[#34D399]">
            {formatNum(stats.affectedDistricts, lang)}
            <span className="text-[16px] font-normal text-[#76827B]">
              /{formatNum(districts.length, lang)}
            </span>
          </div>
          <div className="mt-1 text-[12px] text-[#637069] dark:text-[#8E9A94]">
            {lang === 'bn' ? '৮ বিভাগ · ৫৩৪ উপজেলা/থানা' : '8 divisions · 534 upazilas'}
          </div>
        </div>

        <div className="px-5 py-5">
          <div className="text-[13px] text-[#5C6861] dark:text-[#98A39D]">
            {lang === 'bn' ? 'উচ্চ ও অতি উচ্চ ঝুঁকি' : 'High / Critical Severity'}
          </div>
          <div className="font-mono-num mt-1.5 text-[30px] font-semibold tracking-tight text-[#B91C1C] dark:text-[#F87171]">
            {formatNum(stats.criticalCount, lang)}
          </div>
          <div className="mt-1 text-[12px] text-[#637069] dark:text-[#8E9A94]">
            {lang === 'bn'
              ? `প্রাণহানি সংক্রান্ত ${formatNum(stats.fatalCount, lang)}টি`
              : `${stats.fatalCount} fatal / lethal clashes`}
          </div>
        </div>

        <div className="px-5 py-5">
          <div className="text-[13px] text-[#5C6861] dark:text-[#98A39D]">
            {lang === 'bn' ? 'নাগরিক ও সংবাদ উৎস' : 'Sources & Citizen Input'}
          </div>
          <div className="font-mono-num mt-1.5 text-[30px] font-semibold tracking-tight text-[#111815] dark:text-[#F1F3F2]">
            {formatNum(sourceCount, lang)}
          </div>
          <div className="mt-1 text-[12px] text-[#637069] dark:text-[#8E9A94]">
            {lang === 'bn'
              ? `স্থানীয় নাগরিক রিপোর্ট: ${formatNum(stats.citizenCount, lang)}টি`
              : `Added citizen reports: ${stats.citizenCount}`}
          </div>
        </div>
      </section>

      {/* Daily Velocity Bar Chart */}
      <section className="mb-10 rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
              {lang === 'bn' ? 'দৈনিক ঘটনার প্রবাহ' : 'Daily Incident Velocity'}
            </h2>
            <p className="text-[13px] text-[#5C6861] dark:text-[#98A39D]">
              {lang === 'bn'
                ? '১ নভেম্বর থেকে ২৯ ডিসেম্বর পর্যন্ত প্রতিটি দিনে শুরু হওয়া ঘটনার সংখ্যা'
                : 'Daily count of incidents recorded from November 1 to December 29'}
            </p>
          </div>
          <div className="font-mono-num text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
            {lang === 'bn'
              ? `সর্বোচ্চ দৈনিক: ${formatNum(stats.maxDaily, lang)}টি`
              : `Peak day: ${stats.maxDaily} incidents`}
          </div>
        </div>

        <div className="flex h-44 items-end gap-[3px] border-b border-[#E2E6E3] pb-1 dark:border-[#262C29]">
          {stats.daily.map((count, i) => {
            const day = i + 1;
            const heightPct = count > 0 ? Math.max(8, (count / stats.maxDaily) * 100) : 2;
            const isDec = day > 30;
            return (
              <div
                key={day}
                title={`${dayIndexToDateLabel(day, lang)}: ${count}`}
                className="group relative flex h-full flex-1 items-end"
              >
                <div
                  className="w-full rounded-t-[2px] transition-opacity group-hover:opacity-100"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor:
                      count === 0
                        ? isDark
                          ? '#232926'
                          : '#EBEEEC'
                        : isDec
                          ? isDark
                            ? '#F87171'
                            : '#B91C1C'
                          : isDark
                            ? '#34D399'
                            : '#183D34',
                    opacity: count === 0 ? 0.6 : 0.88,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between font-mono-num text-[11.5px] text-[#637069] dark:text-[#8E9A94]">
          <span>{lang === 'bn' ? '১ নভেম্বর' : 'Nov 1'}</span>
          <span>{lang === 'bn' ? '১৫ নভেম্বর' : 'Nov 15'}</span>
          <span>{lang === 'bn' ? '১ ডিসেম্বর' : 'Dec 1'}</span>
          <span>{lang === 'bn' ? '১৫ ডিসেম্বর' : 'Dec 15'}</span>
          <span>{lang === 'bn' ? '২৯ ডিসেম্বর' : 'Dec 29'}</span>
        </div>
      </section>

      {/* Two-Column Split: Divisions & Top Districts */}
      <div className="mb-10 grid items-stretch gap-6 lg:grid-cols-2">
        {/* Division Breakdown */}
        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
              {lang === 'bn' ? 'বিভাগভিত্তিক চিত্র' : 'By Division'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('statistics')}
              className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-[#183D34] hover:underline dark:text-[#34D399]"
            >
              <span>{lang === 'bn' ? 'বিস্তারিত' : 'Details'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3.5">
            {stats.divisionRows.map((row) => {
              const pct = (row.count / stats.maxDiv) * 100;
              return (
                <div key={row.bn}>
                  <div className="mb-1 flex items-center justify-between text-[13.5px]">
                    <span className="font-medium text-[#1F2723] dark:text-[#E5E9E6]">
                      {lang === 'bn' ? row.bn : row.en}
                    </span>
                    <span className="font-mono-num text-[#525D57] dark:text-[#9CA6A0]">
                      {formatNum(row.count, lang)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF0EE] dark:bg-[#242A27]">
                    <div
                      className="h-full rounded-full bg-[#183D34] dark:bg-[#34D399]"
                      style={{ width: `${Math.max(3, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Top Hotspot Districts */}
        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
              {lang === 'bn' ? 'সর্বাধিক সক্রিয় জেলা' : 'Most Active Districts'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('districts')}
              className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-[#183D34] hover:underline dark:text-[#34D399]"
            >
              <span>{lang === 'bn' ? 'সকল ৬৪ জেলা' : 'All 64'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#E7EBE8] text-[12px] text-[#637069] dark:border-[#262C29] dark:text-[#8E9A94]">
                  <th className="pb-2 font-medium">{lang === 'bn' ? 'জেলা' : 'District'}</th>
                  <th className="pb-2 font-medium">{lang === 'bn' ? 'বিভাগ' : 'Division'}</th>
                  <th className="pb-2 text-right font-medium">
                    {lang === 'bn' ? 'মোট' : 'Total'}
                  </th>
                  <th className="pb-2 text-right font-medium">
                    {lang === 'bn' ? 'উচ্চ ঝুঁকি' : 'High Risk'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF] dark:divide-[#232926]">
                {stats.topDistricts.map((dist) => (
                  <tr
                    key={dist.id}
                    onClick={() => onJumpToDistrict(dist.id)}
                    className="cursor-pointer transition-colors hover:bg-[#F5F7F6] dark:hover:bg-[#1E2320]"
                  >
                    <td className="py-2.5 font-medium text-[#111815] dark:text-[#F1F3F2]">
                      {lang === 'bn' ? dist.name : dist.nameEn}
                    </td>
                    <td className="py-2.5 text-[#5C6861] dark:text-[#98A39D]">
                      {getDivisionName(dist.division, lang)}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-semibold text-[#111815] dark:text-[#F1F3F2]">
                      {formatNum(dist.count, lang)}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-medium text-[#B91C1C] dark:text-[#F87171]">
                      {formatNum(dist.critical, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Category Summary Row */}
      <section className="mb-10 rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
        <h2 className="font-editorial mb-4 text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
          {lang === 'bn' ? 'ঘটনার ধরন অনুযায়ী বিন্যাস' : 'Breakdown by Category'}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CATEGORY_ORDER.map((cat) => {
            const count = stats.byCat[cat] ?? 0;
            const share = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            const color = getCategoryColor(cat, isDark);
            return (
              <div key={cat} className="border-t-2 pt-3" style={{ borderColor: color }}>
                <div className="text-[13px] font-medium text-[#3B4540] dark:text-[#D1D8D4]">
                  {getCategoryLabel(cat, lang, true)}
                </div>
                <div className="font-mono-num mt-1 flex items-baseline gap-2">
                  <span className="text-[24px] font-semibold text-[#111815] dark:text-[#F1F3F2]">
                    {formatNum(count, lang)}
                  </span>
                  <span className="text-[12.5px] text-[#637069] dark:text-[#8E9A94]">
                    {formatNum(share, lang)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Latest Major Highlights */}
      <section className="rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn' ? 'সাম্প্রতিক উল্লেখযোগ্য ঘটনা' : 'Latest Highlights'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-[#183D34] hover:underline dark:text-[#34D399]"
          >
            <span>{lang === 'bn' ? 'সব রিপোর্ট দেখুন' : 'All Reports'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="divide-y divide-[#ECEFEA] dark:divide-[#232926]">
          {recentHighlights.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <button
                type="button"
                onClick={() => onSelectIncident(ev)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <div className="mb-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-[#637069] dark:text-[#929D97]">
                  <span className="font-mono-num">{ev.dateLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getDistrictName(ev, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getCategoryLabel(ev.primaryCategory, lang, true)}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className="font-medium"
                    style={{ color: getSeverityColor(ev.severity, isDark) }}
                  >
                    {getSeverityLabel(ev.severity, lang)}
                  </span>
                </div>
                <p className="truncate text-[14.5px] font-medium text-[#111815] hover:text-[#183D34] dark:text-[#F1F3F2] dark:hover:text-[#34D399]">
                  {ev.summary}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onViewOnMap(ev)}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 self-start rounded-md border border-[#DCE2DE] px-2.5 text-[12px] font-medium text-[#183D34] hover:bg-[#F2F4F3] sm:self-center whitespace-nowrap dark:border-[#2F3632] dark:text-[#34D399] dark:hover:bg-[#222825]"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মানচিত্র' : 'Map'}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
