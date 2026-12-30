import type { User } from 'firebase/auth';
import { LogIn, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_ORDER,
  DIVISIONS,
  MAX_DAY_INDEX,
  dayIndexToDateLabel,
  dayIndexToIsoDate,
  getCategoryLabel,
  getSeverityLabel,
} from '../lib/constants';
import { REPORT_LIMITS } from '../lib/firestoreService';
import type {
  DistrictInfo,
  IncidentCategory,
  IncidentRecord,
  Language,
  UpazilaInfo,
} from '../types';

interface ReportIncidentModalProps {
  open: boolean;
  districts: DistrictInfo[];
  upazilas: UpazilaInfo[];
  lang: Language;
  user: User | null;
  onSignIn: () => void;
  onClose: () => void;
  onSubmit: (record: IncidentRecord) => Promise<void>;
}

export function ReportIncidentModal({
  open,
  districts,
  upazilas,
  lang,
  user,
  onSignIn,
  onClose,
  onSubmit,
}: ReportIncidentModalProps) {
  const [division, setDivision] = useState('ঢাকা');
  const [districtId, setDistrictId] = useState('dhaka');
  const [upazilaId, setUpazilaId] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('clash');
  const [dayIndex, setDayIndex] = useState(MAX_DAY_INDEX);
  const [severity, setSeverity] = useState(2);
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const divisionDistricts = useMemo(
    () =>
      districts
        .filter((d) => d.division === division)
        .sort((a, b) => a.nameEn.localeCompare(b.nameEn)),
    [districts, division]
  );

  const districtUpazilas = useMemo(
    () =>
      upazilas
        .filter((u) => u.districtId === districtId)
        .sort((a, b) => a.nameEn.localeCompare(b.nameEn)),
    [upazilas, districtId]
  );

  if (!open) return null;

  const handleDivisionChange = (nextDiv: string) => {
    setDivision(nextDiv);
    const first = districts.find((d) => d.division === nextDiv);
    if (first) {
      setDistrictId(first.id);
      setUpazilaId('');
    }
  };

  const handleDistrictChange = (nextDist: string) => {
    setDistrictId(nextDist);
    setUpazilaId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError(
        lang === 'bn'
          ? 'Firebase ডেটাবেসে সংরক্ষণ করতে অনুগ্রহ করে আগে Google দিয়ে লগইন করুন।'
          : 'Please sign in with Google before saving to the database.'
      );
      return;
    }

    const cleanSummary = summary.trim();
    if (cleanSummary.length < REPORT_LIMITS.summaryMin) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ঘটনার সংক্ষিপ্ত শিরোনাম লিখুন (কমপক্ষে ৪ অক্ষর)।'
          : 'Please enter a brief incident summary (at least 4 characters).'
      );
      return;
    }

    const trimmedUrl = sourceUrl.trim();
    if (
      trimmedUrl &&
      (!REPORT_LIMITS.sourceUrlPattern.test(trimmedUrl) ||
        trimmedUrl.length > REPORT_LIMITS.sourceUrlMax)
    ) {
      setError(
        lang === 'bn'
          ? 'বৈধ http:// বা https:// সংবাদ লিংক দিন।'
          : 'Please enter a valid http:// or https:// link.'
      );
      return;
    }

    const dist = districts.find((d) => d.id === districtId) ?? districts[0];
    const upa = districtUpazilas.find((u) => u.id === upazilaId);
    const lat = upa?.lat ?? dist.lat;
    const lng = upa?.lng ?? dist.lng;
    const location = (
      customLocation.trim() ||
      (upa ? (lang === 'bn' ? upa.name : upa.nameEn) : dist.name)
    ).slice(0, REPORT_LIMITS.locationMax);

    const record: IncidentRecord = {
      id: `citizen-${Date.now()}`,
      authorId: user.uid,
      isPublic: true,
      districtId: dist.id,
      district: dist.name,
      districtEn: dist.nameEn,
      division: dist.division,
      location,
      lat,
      lng,
      dateLabel: dayIndexToDateLabel(dayIndex, 'bn'),
      isoDate: dayIndexToIsoDate(dayIndex),
      startDayIndex: dayIndex,
      endDayIndex: dayIndex,
      categories: [category],
      primaryCategory: category,
      severity,
      summary: cleanSummary.slice(0, REPORT_LIMITS.summaryMax),
      details: (details.trim() || cleanSummary).slice(0, REPORT_LIMITS.detailsMax),
      origin: 'citizen',
      sourceUrl: trimmedUrl || undefined,
    };

    setSubmitting(true);
    setError('');
    try {
      await onSubmit(record);
      setSummary('');
      setDetails('');
      setCustomLocation('');
      setSourceUrl('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'রিপোর্ট সংরক্ষণে সমস্যা হয়েছে।'
            : 'Failed to save report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#DCE2DE] bg-white shadow-2xl dark:border-[#2E3531] dark:bg-[#181C1A]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E7EBE8] bg-white px-6 py-4 dark:border-[#262C29] dark:bg-[#181C1A]">
          <div>
            <h2
              id="report-modal-title"
              className="font-editorial text-[20px] font-bold text-[#111815] dark:text-[#F1F3F2]"
            >
              {lang === 'bn' ? 'নতুন ঘটনা জমা দিন' : 'Submit Incident Report'}
            </h2>
            <p className="text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
              {lang === 'bn'
                ? 'তথ্য Firebase Firestore ডেটাবেসে সংরক্ষিত হয়ে সবার মানচিত্রে তাৎক্ষণিক যুক্ত হবে।'
                : 'Saved to Firebase Firestore and synced live on the shared map.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#5C6861] hover:bg-[#F2F4F3] dark:text-[#9CA6A0] dark:hover:bg-[#242A27]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-[13.5px]">
          {!user && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE2DE] bg-[#F4F7F5] px-3.5 py-2.5 text-[12.5px] text-[#183D34] dark:border-[#2E3531] dark:bg-[#131A17] dark:text-[#34D399]">
              <span>
                {lang === 'bn'
                  ? 'রিপোর্ট জমা দিতে Google দিয়ে লগইন করুন।'
                  : 'Sign in with Google to submit a report.'}
              </span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-[#183D34] px-3 text-[12px] font-semibold text-white hover:bg-[#123029] dark:bg-[#10B981] dark:text-[#0B1411]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'Google লগইন' : 'Sign in'}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C] dark:border-[#5B2121] dark:bg-[#2B1515] dark:text-[#F87171]">
              {error}
            </div>
          )}

          {/* Division & District */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
                {lang === 'bn' ? 'বিভাগ' : 'Division'}
              </span>
              <select
                value={division}
                onChange={(e) => handleDivisionChange(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              >
                {DIVISIONS.map((d) => (
                  <option key={d.bn} value={d.bn}>
                    {lang === 'bn' ? d.bn : d.en}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
                {lang === 'bn' ? 'জেলা' : 'District'}
              </span>
              <select
                value={districtId}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              >
                {divisionDistricts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'bn' ? d.name : d.nameEn}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Upazila & Specific Area */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
                {lang === 'bn' ? 'উপজেলা / থানা' : 'Upazila / Thana'}
              </span>
              <select
                value={upazilaId}
                onChange={(e) => setUpazilaId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              >
                <option value="">
                  {lang === 'bn' ? 'জেলা সদর (ডিফল্ট)' : 'District Center (default)'}
                </option>
                {districtUpazilas.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'bn' ? u.name : u.nameEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
                {lang === 'bn' ? 'নির্দিষ্ট এলাকা (ঐচ্ছিক)' : 'Specific Spot (optional)'}
              </span>
              <input
                type="text"
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: শাহবাগ মোড়' : 'e.g. Shahbagh'}
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              />
            </label>
          </div>

          {/* Category & Date */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
                {lang === 'bn' ? 'ঘটনার ধরন' : 'Category'}
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              >
                {CATEGORY_ORDER.map((c) => (
                  <option key={c} value={c}>
                    {getCategoryLabel(c, lang)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
                {lang === 'bn' ? 'তারিখ (নভে–ডিসে)' : 'Date (Nov–Dec)'}
              </span>
              <select
                value={dayIndex}
                onChange={(e) => setDayIndex(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
              >
                {Array.from({ length: MAX_DAY_INDEX }, (_, i) => MAX_DAY_INDEX - i).map(
                  (d) => (
                    <option key={d} value={d}>
                      {dayIndexToDateLabel(d, lang)}
                    </option>
                  )
                )}
              </select>
            </label>
          </div>

          {/* Severity */}
          <div>
            <span className="mb-1.5 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
              {lang === 'bn' ? 'তীব্রতার মাত্রা' : 'Severity Level'}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSeverity(lvl)}
                  className={`h-9 cursor-pointer rounded-lg border text-[12.5px] font-medium transition-colors ${
                    severity === lvl
                      ? 'border-[#183D34] bg-[#183D34] text-white dark:border-[#34D399] dark:bg-[#10B981] dark:text-[#0B1411]'
                      : 'border-[#DCE2DE] bg-[#F8F9F8] text-[#3B4540] dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#C5CDC8]'
                  }`}
                >
                  {getSeverityLabel(lvl, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* Summary */}
          <label className="block">
            <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
              {lang === 'bn' ? 'সংক্ষিপ্ত শিরোনাম *' : 'Summary Title *'}
            </span>
            <input
              type="text"
              required
              maxLength={140}
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                lang === 'bn'
                  ? 'যেমন: মোড়ে সড়ক অবরোধ ও যান চলাচল বন্ধ'
                  : 'e.g. Highway blockade halting traffic'
              }
              className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
            />
          </label>

          {/* Details */}
          <label className="block">
            <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
              {lang === 'bn' ? 'বিস্তারিত বিবরণ' : 'Detailed Description'}
            </span>
            <textarea
              rows={3}
              maxLength={600}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'ঘটনার সময়, হতাহত বা প্রেক্ষাপট উল্লেখ করুন...'
                  : 'Include timing, context, or reported impact...'
              }
              className="w-full rounded-lg border border-[#DCE2DE] bg-white px-3 py-2 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
            />
          </label>

          {/* Optional Source URL */}
          <label className="block">
            <span className="mb-1 block font-medium text-[#2F3833] dark:text-[#D1D8D4]">
              {lang === 'bn' ? 'সংবাদ লিংক (ঐচ্ছিক)' : 'Source Link (optional)'}
            </span>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="h-10 w-full rounded-lg border border-[#DCE2DE] bg-white px-3 text-[#111815] focus:border-[#183D34] focus:outline-none dark:border-[#2E3531] dark:bg-[#111413] dark:text-[#F1F3F2]"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E7EBE8] bg-[#F8F9F8] px-6 py-3.5 dark:border-[#262C29] dark:bg-[#131615]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-lg border border-[#DCE2DE] bg-white px-4 text-[13.5px] font-medium text-[#3B4540] hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:bg-[#1D221F] dark:text-[#E5E9E6]"
          >
            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting || !user}
            className="h-10 cursor-pointer rounded-lg bg-[#183D34] px-5 text-[13.5px] font-semibold text-white hover:bg-[#123029] disabled:opacity-50 dark:bg-[#10B981] dark:text-[#0B1411] dark:hover:bg-[#34D399]"
          >
            {submitting
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : lang === 'bn'
                ? 'জমা দিন'
                : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
