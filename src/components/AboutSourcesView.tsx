import { ExternalLink, Phone, RefreshCw, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  EMERGENCY_CONTACTS,
  SOURCE_TYPE_LABELS,
  formatNum,
} from '../lib/constants';
import type { CrawlStatusSnapshot, Language, NewsSource } from '../types';

interface AboutSourcesViewProps {
  sources: NewsSource[];
  incidentCount: number;
  crawledCount: number;
  districtCount: number;
  upazilaCount: number;
  lang: Language;
  crawlStatus: CrawlStatusSnapshot | null;
  onTriggerCrawl: (opts?: { batch?: string; sourceId?: string }) => void;
}

export function AboutSourcesView({
  sources,
  incidentCount,
  crawledCount,
  districtCount,
  upazilaCount,
  lang,
  crawlStatus,
  onTriggerCrawl,
}: AboutSourcesViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const statusById = useMemo(() => {
    const map = new Map<string, CrawlStatusSnapshot['sources'][number]>();
    for (const s of crawlStatus?.sources ?? []) {
      map.set(s.id, s);
    }
    return map;
  }, [crawlStatus]);

  const sourceTypes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sources) {
      counts.set(s.type, (counts.get(s.type) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [sources]);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sources.filter((s) => {
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (!q) return true;
      return (
        s.nameBn.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q)
      );
    });
  }, [sources, query, typeFilter]);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-10">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#E2E6E3] pb-6 md:flex-row md:items-end dark:border-[#262C29]">
        <div>
          <h1 className="font-editorial text-[clamp(1.7rem,2.8vw,2.25rem)] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn'
              ? 'বাংলাদেশের ক্রাইম ম্যাপ — গণমাধ্যম ও লাইভ ক্রলার'
              : 'Bangladesh Crime Map — Media Sources & Live Crawler'}
          </h1>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#4A554F] dark:text-[#ABB4AF]">
            {lang === 'bn'
              ? `আপনার নির্ধারিত ${formatNum(sources.length, lang)}টি জাতীয়, স্থানীয়, আঞ্চলিক সংবাদপত্র, অনলাইন পোর্টাল, টিভি চ্যানেল ও রেডিও থেকে প্রতি ৫ মিনিটে অটো-ক্রল করে ${formatNum(districtCount, lang)} জেলা ও ${formatNum(upazilaCount, lang)}টি থানার মানচিত্রে অপরাধ ও ঘটনার তথ্য আপডেট করা হয়। মোট ঘটনা: ${formatNum(incidentCount, lang)}টি (লাইভ ক্রলকৃত: ${formatNum(crawledCount, lang)}টি)।`
              : `Automatically crawls all ${sources.length} configured Bangladesh newspapers, portals, TV channels, and radio stations every 5 minutes across ${districtCount} districts and ${upazilaCount} upazilas. Total mapped incidents: ${incidentCount} (live crawled: ${crawledCount}).`}
          </p>
        </div>

        <button
          type="button"
          disabled={crawlStatus?.isCrawling}
          onClick={() => onTriggerCrawl({ batch: 'all' })}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 self-start rounded-lg bg-[#183D34] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#123029] disabled:opacity-60 md:self-auto whitespace-nowrap dark:bg-[#10B981] dark:text-[#0B1411]"
        >
          <RefreshCw className={`h-4 w-4 ${crawlStatus?.isCrawling ? 'animate-spin' : ''}`} />
          <span>
            {crawlStatus?.isCrawling
              ? lang === 'bn'
                ? 'ক্রল চলছে...'
                : 'Crawling...'
              : lang === 'bn'
                ? 'সব ১৫২টি সূত্র ক্রল করুন'
                : 'Crawl All 152 Sources'}
          </span>
        </button>
      </div>

      {/* Live Crawl Health Strip */}
      {crawlStatus && (
        <section className="mb-8 grid grid-cols-2 divide-y divide-[#E2E6E3] rounded-xl border border-[#E2E6E3] bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-[#262C29] dark:border-[#262C29] dark:bg-[#161918]">
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
              {lang === 'bn' ? 'মোট সংযুক্ত গণমাধ্যম' : 'Configured Outlets'}
            </div>
            <div className="font-mono-num mt-1 text-[26px] font-semibold text-[#111815] dark:text-[#F1F3F2]">
              {formatNum(crawlStatus.totalSources, lang)}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
              {lang === 'bn' ? 'ক্রলকৃত ঘটনা পাওয়া গেছে' : 'Live Incidents Found'}
            </div>
            <div className="font-mono-num mt-1 text-[26px] font-semibold text-[#183D34] dark:text-[#34D399]">
              {formatNum(crawlStatus.totalCrawledReports, lang)}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
              {lang === 'bn' ? 'সফল / পরীক্ষিত সাইট' : 'Active / Checked'}
            </div>
            <div className="font-mono-num mt-1 text-[26px] font-semibold text-[#111815] dark:text-[#F1F3F2]">
              {formatNum(crawlStatus.okCount, lang)}
              <span className="text-[16px] font-normal text-[#76827B]">
                /{formatNum(crawlStatus.checkedCount, lang)}
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
              {lang === 'bn' ? 'সর্বশেষ অটো-আপডেট' : 'Last Auto-Update'}
            </div>
            <div className="font-mono-num mt-1 text-[16px] font-semibold text-[#111815] dark:text-[#F1F3F2]">
              {crawlStatus.lastCrawlFinishedAt
                ? new Date(crawlStatus.lastCrawlFinishedAt).toLocaleTimeString(
                    lang === 'bn' ? 'bn-BD' : 'en-US',
                    { hour: '2-digit', minute: '2-digit' }
                  )
                : lang === 'bn'
                  ? 'শুরু হচ্ছে...'
                  : 'Starting...'}
            </div>
          </div>
        </section>
      )}

      {/* All 152 News Sources Table with Per-Outlet Crawl Status & Button */}
      <section className="mb-10 overflow-hidden rounded-xl border border-[#E2E6E3] bg-white dark:border-[#262C29] dark:bg-[#161918]">
        <div className="border-b border-[#E2E6E3] p-5 md:p-6 dark:border-[#262C29]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="font-editorial text-[21px] font-bold text-[#111815] dark:text-[#F1F3F2]">
                {lang === 'bn'
                  ? `সংযুক্ত গণমাধ্যমের তালিকা (${formatNum(filteredSources.length, lang)})`
                  : `Connected News Outlets (${filteredSources.length})`}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5C6861] dark:text-[#98A39D]">
                {lang === 'bn'
                  ? 'প্রতিটি গণমাধ্যমের পাশে লাইভ ক্রল অবস্থা ও এক-ক্লিক আপডেট বাটন'
                  : 'Live crawl status and individual refresh action for every source'}
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#76827B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'bn' ? 'গণমাধ্যম বা ডোমেইন খুঁজুন...' : 'Search outlet or domain...'
                }
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-[#F8F9F8] pr-8 pl-9 text-[13.5px] text-[#111815] focus:border-[#183D34] focus:bg-white focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#76827B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="custom-scroll mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                typeFilter === 'all'
                  ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                  : 'bg-[#F2F4F3] text-[#3B4540] dark:bg-[#222825] dark:text-[#C5CDC8]'
              }`}
            >
              {lang === 'bn' ? 'সকল' : 'All'} ({formatNum(sources.length, lang)})
            </button>
            {sourceTypes.map(([type, count]) => {
              const label = SOURCE_TYPE_LABELS[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                    typeFilter === type
                      ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                      : 'bg-[#F2F4F3] text-[#3B4540] dark:bg-[#222825] dark:text-[#C5CDC8]'
                  }`}
                >
                  {lang === 'bn' ? label?.bn ?? type : label?.en ?? type} (
                  {formatNum(count, lang)})
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[13.5px]">
            <thead className="border-b border-[#E2E6E3] bg-[#F8F9F8] text-[12px] text-[#5C6861] dark:border-[#262C29] dark:bg-[#121514] dark:text-[#98A39D]">
              <tr>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'গণমাধ্যমের নাম' : 'Outlet'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'ওয়েবসাইট' : 'Website'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'ক্রল অবস্থা' : 'Status'}</th>
                <th className="px-4 py-3 text-right font-medium">{lang === 'bn' ? 'প্রাপ্ত খবর' : 'Items'}</th>
                <th className="px-4 py-3 text-right font-medium">{lang === 'bn' ? 'কাজ' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF] dark:divide-[#232926]">
              {filteredSources.map((src) => {
                const st = statusById.get(src.id);
                const label = SOURCE_TYPE_LABELS[src.type];
                const href = src.url || `https://${src.domain}/`;
                const statusText =
                  st?.status === 'ok'
                    ? lang === 'bn'
                      ? 'সফল'
                      : 'Active'
                    : st?.status === 'empty'
                      ? lang === 'bn'
                        ? 'নতুন নেই'
                        : 'Checked'
                      : st?.status === 'error'
                        ? lang === 'bn'
                          ? 'সংযোগ বাধা'
                          : 'Blocked'
                        : lang === 'bn'
                          ? 'অপেক্ষমান'
                          : 'Queued';
                const statusColor =
                  st?.status === 'ok'
                    ? 'text-[#0F766E] dark:text-[#34D399]'
                    : st?.status === 'error'
                      ? 'text-[#B91C1C] dark:text-[#F87171]'
                      : 'text-[#637069] dark:text-[#8E9A94]';

                return (
                  <tr
                    key={src.id}
                    className="transition-colors hover:bg-[#F5F7F6] dark:hover:bg-[#1C211E]"
                  >
                    <td className="px-4 py-2.5 font-semibold text-[#111815] dark:text-[#F1F3F2]">
                      {src.nameBn}
                    </td>
                    <td className="px-4 py-2.5">
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono-num text-[12.5px] text-[#183D34] hover:underline dark:text-[#34D399]"
                      >
                        <span>{src.domain}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </td>
                    <td className="px-4 py-2.5 text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
                      {lang === 'bn' ? label?.bn ?? src.type : label?.en ?? src.type}
                    </td>
                    <td className={`px-4 py-2.5 text-[12.5px] font-medium ${statusColor}`}>
                      {statusText}
                      {st?.mode ? ` · ${st.mode.toUpperCase()}` : ''}
                    </td>
                    <td className="font-mono-num px-4 py-2.5 text-right font-semibold text-[#111815] dark:text-[#F1F3F2]">
                      {formatNum(st?.itemsFound ?? 0, lang)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={crawlStatus?.isCrawling}
                        onClick={() => onTriggerCrawl({ sourceId: src.id })}
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#DCE2DE] px-2.5 text-[12px] font-medium text-[#183D34] hover:bg-[#EAF0ED] disabled:opacity-40 whitespace-nowrap dark:border-[#2F3632] dark:text-[#34D399] dark:hover:bg-[#1E2E28]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>{lang === 'bn' ? 'ক্রল' : 'Crawl'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Emergency Contacts */}
      <section>
        <div className="mb-4">
          <h2 className="font-editorial text-[21px] font-bold text-[#111815] dark:text-[#F1F3F2]">
            {lang === 'bn' ? 'জাতীয় জরুরি সেবা নম্বর' : 'National Emergency Helplines'}
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EMERGENCY_CONTACTS.map((c) => (
            <a
              key={c.number}
              href={`tel:${c.number}`}
              className="group flex flex-col justify-between rounded-xl border border-[#E2E6E3] bg-white p-5 transition-colors hover:border-[#183D34] dark:border-[#262C29] dark:bg-[#161918] dark:hover:border-[#34D399]"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[26px] font-bold text-[#B91C1C] dark:text-[#F87171]">
                  {lang === 'bn' ? c.bnNumber : c.number}
                </span>
                <Phone className="h-4 w-4 text-[#76827B] transition-colors group-hover:text-[#183D34] dark:group-hover:text-[#34D399]" />
              </div>
              <div className="mt-2">
                <h3 className="text-[15px] font-semibold text-[#111815] dark:text-[#F1F3F2]">
                  {lang === 'bn' ? c.titleBn : c.titleEn}
                </h3>
                <p className="mt-1 text-[13px] text-[#5C6861] dark:text-[#98A39D]">
                  {lang === 'bn' ? c.descBn : c.descEn}
                </p>
              </div>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
