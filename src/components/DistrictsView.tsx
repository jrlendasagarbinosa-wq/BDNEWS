import { MapPin, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DIVISIONS,
  formatNum,
  getCategoryColor,
  getCategoryLabel,
  getDivisionName,
  getSeverityColor,
  getSeverityLabel,
} from '../lib/constants';
import type {
  DistrictInfo,
  IncidentCategory,
  IncidentRecord,
  Language,
  UpazilaInfo,
} from '../types';

interface DistrictsViewProps {
  districts: DistrictInfo[];
  upazilas: UpazilaInfo[];
  incidents: IncidentRecord[];
  lang: Language;
  isDark: boolean;
  onSelectIncident: (inc: IncidentRecord) => void;
  onViewDistrictOnMap: (districtId: string) => void;
  onViewIncidentOnMap: (inc: IncidentRecord) => void;
}

export function DistrictsView({
  districts,
  upazilas,
  incidents,
  lang,
  isDark,
  onSelectIncident,
  onViewDistrictOnMap,
  onViewIncidentOnMap,
}: DistrictsViewProps) {
  const [division, setDivision] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('dhaka');

  const statsByDistrict = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        maxSeverity: number;
        catCounts: Record<string, number>;
        primaryCat: IncidentCategory | null;
      }
    >();
    for (const ev of incidents) {
      const cur = map.get(ev.districtId) ?? {
        count: 0,
        maxSeverity: 0,
        catCounts: {},
        primaryCat: null,
      };
      cur.count += 1;
      cur.maxSeverity = Math.max(cur.maxSeverity, ev.severity);
      cur.catCounts[ev.primaryCategory] = (cur.catCounts[ev.primaryCategory] ?? 0) + 1;
      map.set(ev.districtId, cur);
    }
    for (const val of map.values()) {
      const sorted = Object.entries(val.catCounts).sort((a, b) => b[1] - a[1]);
      val.primaryCat = (sorted[0]?.[0] as IncidentCategory) ?? null;
    }
    return map;
  }, [incidents]);

  const upazilasByDistrict = useMemo(() => {
    const map = new Map<string, UpazilaInfo[]>();
    for (const u of upazilas) {
      const list = map.get(u.districtId) ?? [];
      list.push(u);
      map.set(u.districtId, list);
    }
    return map;
  }, [upazilas]);

  const filteredDistricts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return districts
      .filter((d) => {
        if (division !== 'all' && d.division !== division) return false;
        if (!q) return true;
        if (d.name.toLowerCase().includes(q) || d.nameEn.toLowerCase().includes(q)) {
          return true;
        }
        const ups = upazilasByDistrict.get(d.id) ?? [];
        return ups.some(
          (u) => u.name.toLowerCase().includes(q) || u.nameEn.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ca = statsByDistrict.get(a.id)?.count ?? 0;
        const cb = statsByDistrict.get(b.id)?.count ?? 0;
        return cb - ca || a.nameEn.localeCompare(b.nameEn);
      });
  }, [districts, division, query, statsByDistrict, upazilasByDistrict]);

  const selectedDistrict =
    districts.find((d) => d.id === selectedDistrictId) ?? filteredDistricts[0] ?? null;

  const selectedUpazilas = selectedDistrict
    ? upazilasByDistrict.get(selectedDistrict.id) ?? []
    : [];

  const selectedEvents = useMemo(() => {
    if (!selectedDistrict) return [];
    return incidents
      .filter((ev) => ev.districtId === selectedDistrict.id)
      .sort((a, b) => b.startDayIndex - a.startDayIndex || b.severity - a.severity);
  }, [incidents, selectedDistrict]);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-10">
      <div className="mb-6 border-b border-[#E2E6E3] pb-5 dark:border-[#262C29]">
        <h1 className="font-editorial text-[clamp(1.7rem,2.8vw,2.25rem)] font-bold text-[#111815] dark:text-[#F1F3F2]">
          {lang === 'bn' ? 'জেলা ও থানা সূচক' : 'Districts & Upazilas Directory'}
        </h1>
        <p className="mt-1 text-[14.5px] text-[#525D57] dark:text-[#9CA6A0]">
          {lang === 'bn'
            ? `বাংলাদেশের ৬৪ জেলা ও ${formatNum(upazilas.length, lang)}টি উপজেলা/থানার ঘটনাক্রম ও স্থানীয় ঝুঁকি বিবরণ`
            : `Browse all 64 districts and ${upazilas.length} upazilas/thanas with linked incident histories`}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="custom-scroll flex items-center gap-1 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setDivision('all')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              division === 'all'
                ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                : 'bg-[#ECEFEA] text-[#3B4540] hover:bg-[#DFE4E1] dark:bg-[#1E2320] dark:text-[#C5CDC8]'
            }`}
          >
            {lang === 'bn' ? 'সকল বিভাগ (৬৪)' : 'All (64)'}
          </button>
          {DIVISIONS.map((d) => (
            <button
              key={d.bn}
              type="button"
              onClick={() => setDivision(d.bn)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                division === d.bn
                  ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                  : 'bg-[#ECEFEA] text-[#3B4540] hover:bg-[#DFE4E1] dark:bg-[#1E2320] dark:text-[#C5CDC8]'
              }`}
            >
              {lang === 'bn' ? d.bn : d.en}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#76827B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'bn' ? 'জেলা বা থানা খুঁজুন...' : 'Search district or thana...'
            }
            className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white pr-8 pl-9 text-[13.5px] text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#161918] dark:text-[#F1F3F2] dark:focus:border-[#34D399]"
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

      {/* Master-Detail Split */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* 64 District List Table */}
        <div className="overflow-hidden rounded-xl border border-[#E2E6E3] bg-white dark:border-[#262C29] dark:bg-[#161918]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2E6E3] bg-[#F8F9F8] text-[12px] text-[#5C6861] dark:border-[#262C29] dark:bg-[#121514] dark:text-[#98A39D]">
                <tr>
                  <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'জেলা' : 'District'}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'বিভাগ' : 'Division'}</th>
                  <th className="px-4 py-3 text-right font-medium">
                    {lang === 'bn' ? 'থানা' : 'Thanas'}
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    {lang === 'bn' ? 'ঘটনা' : 'Events'}
                  </th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">
                    {lang === 'bn' ? 'প্রধান ধরন' : 'Top Type'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF] dark:divide-[#232926]">
                {filteredDistricts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[#5C6861] dark:text-[#98A39D]">
                      {lang === 'bn' ? 'কোনো জেলা পাওয়া যায়নি' : 'No matching districts found'}
                    </td>
                  </tr>
                ) : (
                  filteredDistricts.map((d) => {
                    const st = statsByDistrict.get(d.id);
                    const count = st?.count ?? 0;
                    const active = selectedDistrict?.id === d.id;
                    const upCount = upazilasByDistrict.get(d.id)?.length ?? 0;
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setSelectedDistrictId(d.id)}
                        className={`cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#EAF0ED] dark:bg-[#1D2D27]'
                            : 'hover:bg-[#F5F7F6] dark:hover:bg-[#1C211E]'
                        }`}
                      >
                        <td className="px-4 py-3 font-semibold text-[#111815] dark:text-[#F1F3F2]">
                          {lang === 'bn' ? d.name : d.nameEn}
                        </td>
                        <td className="px-4 py-3 text-[#5C6861] dark:text-[#98A39D]">
                          {getDivisionName(d.division, lang)}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right text-[#5C6861] dark:text-[#98A39D]">
                          {formatNum(upCount, lang)}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-semibold text-[#111815] dark:text-[#F1F3F2]">
                          {formatNum(count, lang)}
                        </td>
                        <td className="hidden px-4 py-3 text-[12.5px] sm:table-cell">
                          {st?.primaryCat ? (
                            <span className="inline-flex items-center gap-1.5 text-[#3B4540] dark:text-[#D1D8D4]">
                              <span
                                className="inline-block h-2 w-2 rounded-xs"
                                style={{
                                  backgroundColor: getCategoryColor(st.primaryCat, isDark),
                                }}
                              />
                              {getCategoryLabel(st.primaryCat, lang, true)}
                            </span>
                          ) : (
                            <span className="text-[#88948D]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sticky District Detail Drawer */}
        {selectedDistrict && (
          <aside className="rounded-xl border border-[#E2E6E3] bg-white p-5 lg:sticky lg:top-[76px] dark:border-[#262C29] dark:bg-[#161918]">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E7EBE8] pb-4 dark:border-[#262C29]">
              <div>
                <p className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
                  {getDivisionName(selectedDistrict.division, lang)}{' '}
                  {lang === 'bn' ? 'বিভাগ' : 'Division'} ·{' '}
                  <span className="font-mono-num">
                    {selectedDistrict.lat.toFixed(3)}°N, {selectedDistrict.lng.toFixed(3)}°E
                  </span>
                </p>
                <h2 className="font-editorial mt-0.5 text-[24px] font-bold text-[#111815] dark:text-[#F1F3F2]">
                  {lang === 'bn' ? selectedDistrict.name : selectedDistrict.nameEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onViewDistrictOnMap(selectedDistrict.id)}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#183D34] px-3 text-[12.5px] font-semibold text-white hover:bg-[#123029] whitespace-nowrap dark:bg-[#10B981] dark:text-[#0B1411]"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মানচিত্রে' : 'Map'}</span>
              </button>
            </div>

            {/* Upazilas/Thanas Directory */}
            <div className="mb-5">
              <h3 className="mb-2 text-[13px] font-semibold text-[#3B4540] dark:text-[#D1D8D4]">
                {lang === 'bn'
                  ? `উপজেলা ও থানাসমূহ (${formatNum(selectedUpazilas.length, lang)})`
                  : `Upazilas & Thanas (${selectedUpazilas.length})`}
              </h3>
              <p className="text-[13px] leading-relaxed text-[#525D57] dark:text-[#9CA6A0]">
                {selectedUpazilas.length > 0
                  ? selectedUpazilas
                      .map((u) => (lang === 'bn' ? u.name : u.nameEn))
                      .join(' · ')
                  : lang === 'bn'
                    ? 'তথ্য তালিকাভুক্ত নেই'
                    : 'No upazila records'}
              </p>
            </div>

            {/* District Incidents List */}
            <div>
              <h3 className="mb-2.5 text-[13px] font-semibold text-[#3B4540] dark:text-[#D1D8D4]">
                {lang === 'bn'
                  ? `নথিভুক্ত ঘটনাক্রম (${formatNum(selectedEvents.length, lang)})`
                  : `Recorded Incidents (${selectedEvents.length})`}
              </h3>

              <div className="custom-scroll max-h-[420px] divide-y divide-[#EEF1EF] overflow-y-auto pr-1 dark:divide-[#232926]">
                {selectedEvents.length === 0 ? (
                  <p className="py-4 text-[13.5px] text-[#637069] dark:text-[#8E9A94]">
                    {lang === 'bn'
                      ? 'এই জেলায় এখনো কোনো ঘটনা যুক্ত হয়নি।'
                      : 'No recorded incidents for this district yet.'}
                  </p>
                ) : (
                  selectedEvents.map((ev) => (
                    <div key={ev.id} className="py-3">
                      <div className="mb-1 flex items-center justify-between gap-2 text-[11.5px] text-[#637069] dark:text-[#929D97]">
                        <span>
                          <span className="font-mono-num">{ev.dateLabel}</span> · {ev.location} ·{' '}
                          <span
                            className="font-medium"
                            style={{ color: getSeverityColor(ev.severity, isDark) }}
                          >
                            {getSeverityLabel(ev.severity, lang)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onViewIncidentOnMap(ev)}
                          className="cursor-pointer font-medium text-[#183D34] hover:underline whitespace-nowrap dark:text-[#34D399]"
                        >
                          {lang === 'bn' ? 'পিন' : 'Pin'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectIncident(ev)}
                        className="cursor-pointer text-left text-[13.5px] leading-snug font-medium text-[#111815] hover:text-[#183D34] dark:text-[#ECEFEE] dark:hover:text-[#34D399]"
                      >
                        {ev.summary}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
