import { useMemo } from 'react';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  DIVISIONS,
  formatNum,
  getCategoryColor,
  getCategoryLabel,
  getSeverityColor,
  getSeverityLabel,
} from '../lib/constants';
import type {
  IncidentRecord,
  Language,
  MacroCategory,
  SubCategory,
} from '../types';

interface StatisticsViewProps {
  incidents: IncidentRecord[];
  macros: MacroCategory[];
  subcategories: SubCategory[];
  lang: Language;
  isDark: boolean;
}

export function StatisticsView({
  incidents,
  macros,
  subcategories,
  lang,
  isDark,
}: StatisticsViewProps) {
  const analytics = useMemo(() => {
    const nov = incidents.filter((e) => e.startDayIndex <= 30);
    const dec = incidents.filter((e) => e.startDayIndex > 30);

    // Division x Category Matrix
    const matrix = DIVISIONS.map((div) => {
      const divEvents = incidents.filter((e) => e.division === div.bn);
      const counts = CATEGORY_ORDER.map(
        (cat) => divEvents.filter((e) => e.primaryCategory === cat).length
      );
      return { div, total: divEvents.length, counts };
    }).sort((a, b) => b.total - a.total);

    const maxCell = Math.max(
      1,
      ...matrix.flatMap((r) => r.counts)
    );

    // Monthly category comparison
    const catComparison = CATEGORY_ORDER.map((cat) => ({
      cat,
      nov: nov.filter((e) => e.primaryCategory === cat).length,
      dec: dec.filter((e) => e.primaryCategory === cat).length,
      total: incidents.filter((e) => e.primaryCategory === cat).length,
    }));

    const maxCat = Math.max(1, ...catComparison.map((c) => Math.max(c.nov, c.dec)));

    // Severity breakdown (1..4)
    const sevRows = [4, 3, 2, 1].map((lvl) => {
      const count = incidents.filter((e) => e.severity === lvl).length;
      return {
        lvl,
        count,
        pct: incidents.length > 0 ? Math.round((count / incidents.length) * 100) : 0,
      };
    });

    // Weekly trend (9 buckets across 59 days)
    const weeks = Array.from({ length: 9 }, (_, i) => {
      const start = i * 7 + 1;
      const end = Math.min(59, start + 6);
      const count = incidents.filter(
        (e) => e.startDayIndex >= start && e.startDayIndex <= end
      ).length;
      const label =
        start <= 30
          ? lang === 'bn'
            ? `নভে ${formatNum(start, lang)}`
            : `Nov ${start}`
          : lang === 'bn'
            ? `ডিসে ${formatNum(start - 30, lang)}`
            : `Dec ${start - 30}`;
      return { start, end, count, label };
    });
    const maxWeek = Math.max(1, ...weeks.map((w) => w.count));

    return {
      novCount: nov.length,
      decCount: dec.length,
      matrix,
      maxCell,
      catComparison,
      maxCat,
      sevRows,
      weeks,
      maxWeek,
    };
  }, [incidents, lang]);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-10">
      <div className="mb-8 border-b border-[#E2E6E3] pb-5 dark:border-[#262C29]">
        <h1 className="font-editorial text-[clamp(1.7rem,2.8vw,2.25rem)] font-bold text-[#111815] dark:text-[#F1F3F2]">
          {lang === 'bn' ? 'পরিসংখ্যান ও বিশ্লেষণ' : 'Analytics & Taxonomy'}
        </h1>
        <p className="mt-1 text-[14.5px] text-[#525D57] dark:text-[#9CA6A0]">
          {lang === 'bn'
            ? 'বিভাগ, শ্রেণি, মাসভিত্তিক তুলনা ও ক্রাইমস্পট পর্যবেক্ষণ ট্যাক্সোনমি'
            : 'Division-by-category matrix, November vs December trend, and monitoring taxonomy'}
        </p>
      </div>

      {/* Nov vs Dec Comparison + Severity Split */}
      <div className="mb-8 grid items-stretch gap-6 lg:grid-cols-3">
        {/* Monthly comparison by category */}
        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 lg:col-span-2 dark:border-[#262C29] dark:bg-[#161918]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
                {lang === 'bn' ? 'নভেম্বর বনাম ডিসেম্বর তুলনা' : 'November vs. December'}
              </h2>
              <p className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
                {lang === 'bn'
                  ? `নভেম্বর: ${formatNum(analytics.novCount, lang)}টি · ডিসেম্বর: ${formatNum(analytics.decCount, lang)}টি`
                  : `Nov: ${analytics.novCount} · Dec: ${analytics.decCount}`}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-[#525D57] dark:text-[#9CA6A0]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#183D34] dark:bg-[#34D399]" />
                {lang === 'bn' ? 'নভেম্বর' : 'Nov'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#B91C1C] dark:bg-[#F87171]" />
                {lang === 'bn' ? 'ডিসেম্বর' : 'Dec'}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {analytics.catComparison.map((row) => (
              <div key={row.cat}>
                <div className="mb-1 flex items-center justify-between text-[13.5px]">
                  <span className="font-medium text-[#1F2723] dark:text-[#E5E9E6]">
                    {getCategoryLabel(row.cat, lang)}
                  </span>
                  <span className="font-mono-num text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
                    {formatNum(row.nov, lang)} / {formatNum(row.dec, lang)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1EF] dark:bg-[#242A27]">
                    <div
                      className="h-full rounded-full bg-[#183D34] dark:bg-[#34D399]"
                      style={{
                        width: `${Math.max(row.nov > 0 ? 3 : 0, (row.nov / analytics.maxCat) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1EF] dark:bg-[#242A27]">
                    <div
                      className="h-full rounded-full bg-[#B91C1C] dark:bg-[#F87171]"
                      style={{
                        width: `${Math.max(row.dec > 0 ? 3 : 0, (row.dec / analytics.maxCat) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Severity Distribution */}
        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
          <h2 className="font-editorial mb-4 text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn' ? 'তীব্রতার বিন্যাস' : 'Severity Distribution'}
          </h2>
          <div className="space-y-4">
            {analytics.sevRows.map((r) => (
              <div key={r.lvl}>
                <div className="mb-1 flex items-center justify-between text-[13.5px]">
                  <span
                    className="font-semibold"
                    style={{ color: getSeverityColor(r.lvl, isDark) }}
                  >
                    {getSeverityLabel(r.lvl, lang)} ({r.lvl}/4)
                  </span>
                  <span className="font-mono-num text-[#525D57] dark:text-[#9CA6A0]">
                    {formatNum(r.count, lang)} ({formatNum(r.pct, lang)}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1EF] dark:bg-[#242A27]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(r.pct > 0 ? 3 : 0, r.pct)}%`,
                      backgroundColor: getSeverityColor(r.lvl, isDark),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-[#E7EBE8] pt-4 text-[12.5px] leading-relaxed text-[#5C6861] dark:border-[#262C29] dark:text-[#98A39D]">
            {lang === 'bn'
              ? 'মাত্রা ৪ = প্রাণহানি বা গুরুতর সশস্ত্র হামলা; মাত্রা ৩ = অগ্নিসংযোগ বা আহতসহ সংঘর্ষ; মাত্রা ২ = বিস্ফোরণ বা অবরোধ; মাত্রা ১ = আটক ও সাধারণ অভিযান।'
              : 'Level 4 = fatal or armed attacks; Level 3 = arson or injury clashes; Level 2 = blasts or blockades; Level 1 = arrests & routine drives.'}
          </div>
        </section>
      </div>

      {/* Weekly Trend Chart */}
      <section className="mb-8 rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
        <h2 className="font-editorial mb-4 text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
          {lang === 'bn' ? 'সাপ্তাহিক ঘটনার প্রবণতা' : 'Weekly Incident Trend'}
        </h2>
        <div className="grid h-44 grid-cols-9 items-end gap-2 border-b border-[#E2E6E3] pb-2 dark:border-[#262C29]">
          {analytics.weeks.map((w) => {
            const pct = Math.max(8, (w.count / analytics.maxWeek) * 100);
            return (
              <div key={w.start} className="flex h-full flex-col items-center justify-end gap-1">
                <span className="font-mono-num text-[11.5px] font-medium text-[#525D57] dark:text-[#9CA6A0]">
                  {formatNum(w.count, lang)}
                </span>
                <div
                  className="w-full max-w-[54px] rounded-t-md bg-[#183D34] transition-opacity hover:opacity-85 dark:bg-[#34D399]"
                  style={{ height: `${pct * 0.78}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-9 gap-2 text-center font-mono-num text-[11px] text-[#637069] dark:text-[#8E9A94]">
          {analytics.weeks.map((w) => (
            <span key={w.start} className="truncate">
              {w.label}
            </span>
          ))}
        </div>
      </section>

      {/* Division × Category Heatmap Matrix */}
      <section className="mb-8 overflow-hidden rounded-xl border border-[#E2E6E3] bg-white dark:border-[#262C29] dark:bg-[#161918]">
        <div className="border-b border-[#E2E6E3] px-5 py-4 md:px-6 dark:border-[#262C29]">
          <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn'
              ? 'বিভাগ × শ্রেণি ম্যাট্রিক্স'
              : 'Division × Category Matrix'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-[13.5px]">
            <thead className="border-b border-[#E2E6E3] bg-[#F8F9F8] text-[12px] text-[#5C6861] dark:border-[#262C29] dark:bg-[#121514] dark:text-[#98A39D]">
              <tr>
                <th className="px-5 py-3 font-medium">{lang === 'bn' ? 'বিভাগ' : 'Division'}</th>
                {CATEGORY_ORDER.map((cat) => (
                  <th key={cat} className="px-3 py-3 text-center font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2 rounded-xs"
                        style={{ backgroundColor: getCategoryColor(cat, isDark) }}
                      />
                      {getCategoryLabel(cat, lang, true)}
                    </span>
                  </th>
                ))}
                <th className="px-5 py-3 text-right font-medium">
                  {lang === 'bn' ? 'মোট' : 'Total'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF] dark:divide-[#232926]">
              {analytics.matrix.map((row) => (
                <tr key={row.div.bn}>
                  <td className="px-5 py-3 font-semibold text-[#111815] dark:text-[#F1F3F2]">
                    {lang === 'bn' ? row.div.bn : row.div.en}
                  </td>
                  {row.counts.map((val, idx) => {
                    const cat = CATEGORY_ORDER[idx];
                    const intensity = val / analytics.maxCell;
                    const color = getCategoryColor(cat, isDark);
                    return (
                      <td
                        key={cat}
                        className="font-mono-num px-3 py-3 text-center font-medium"
                        style={{
                          backgroundColor:
                            val > 0
                              ? `${color}${Math.round(8 + intensity * 30)
                                  .toString(16)
                                  .padStart(2, '0')}`
                              : 'transparent',
                        }}
                      >
                        {val > 0 ? formatNum(val, lang) : '—'}
                      </td>
                    );
                  })}
                  <td className="font-mono-num px-5 py-3 text-right font-bold text-[#111815] dark:text-[#F1F3F2]">
                    {formatNum(row.total, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* CrimeSpotBD Monitoring Taxonomy (5 Macro Domains + 58 Subcategories) */}
      <section className="rounded-xl border border-[#E2E6E3] bg-white p-5 md:p-6 dark:border-[#262C29] dark:bg-[#161918]">
        <div className="mb-5">
          <h2 className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn'
              ? `ক্রাইমস্পট পর্যবেক্ষণ ট্যাক্সোনমি (${formatNum(subcategories.length, lang)} উপ-শ্রেণি)`
              : `CrimeSpot Monitoring Taxonomy (${subcategories.length} Subcategories)`}
          </h2>
          <p className="text-[13px] text-[#5C6861] dark:text-[#98A39D]">
            {lang === 'bn'
              ? 'উভয় প্ল্যাটফর্মের অপরাধ ও ঘটনাক্রম শ্রেণিবিভাগের সমন্বিত কাঠামো'
              : 'Unified incident classification domains integrating CrimeSpot BD & IncidentMap 2026'}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {macros.map((macro) => {
            const subs = subcategories.filter((s) => s.macroId === macro.id);
            const linkedCore = CATEGORY_ORDER.filter(
              (c) => CATEGORY_META[c].macroId === macro.id
            );
            return (
              <div
                key={macro.id}
                className="border-t-2 pt-3"
                style={{ borderColor: macro.color }}
              >
                <div className="text-[14.5px] font-bold text-[#111815] dark:text-[#F1F3F2]">
                  {lang === 'bn'
                    ? `${macro.orderBn}. ${macro.labelBn}`
                    : macro.labelEn}
                </div>
                <div className="mt-1 text-[12px] text-[#5C6861] dark:text-[#98A39D]">
                  {formatNum(subs.length, lang)}{' '}
                  {lang === 'bn' ? 'টি উপ-শ্রেণি' : 'subcategories'}
                  {linkedCore.length > 0 && (
                    <>
                      {' · '}
                      {linkedCore.map((c) => getCategoryLabel(c, lang, true)).join(', ')}
                    </>
                  )}
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#3B4540] dark:text-[#C5CDC8]">
                  {subs
                    .slice(0, 10)
                    .map((s) => (lang === 'bn' ? s.nameBn : s.nameEn))
                    .join(' · ')}
                  {subs.length > 10 ? ' · ...' : ''}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
