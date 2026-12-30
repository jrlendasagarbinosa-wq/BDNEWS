import { Bookmark, Check, Copy, ExternalLink, MapPin, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CATEGORY_META,
  getCategoryColor,
  getCategoryLabel,
  getDistrictName,
  getDivisionName,
  getSeverityColor,
  getSeverityLabel,
} from '../lib/constants';
import type { IncidentRecord, Language, MacroCategory } from '../types';

interface IncidentDetailModalProps {
  incident: IncidentRecord | null;
  macros: MacroCategory[];
  isDark: boolean;
  lang: Language;
  onClose: () => void;
  onViewOnMap?: (incident: IncidentRecord) => void;
  onDeleteCitizenReport?: (id: string) => void;
  canDelete?: boolean;
  isSaved?: boolean;
  onToggleSave?: (incident: IncidentRecord) => void;
}

export function IncidentDetailModal({
  incident,
  macros,
  isDark,
  lang,
  onClose,
  onViewOnMap,
  onDeleteCitizenReport,
  canDelete = false,
  isSaved = false,
  onToggleSave,
}: IncidentDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!incident) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [incident, onClose]);

  if (!incident) return null;

  const macroId = CATEGORY_META[incident.primaryCategory]?.macroId;
  const macro = macros.find((m) => m.id === macroId);
  const severityColor = getSeverityColor(incident.severity, isDark);

  const handleCopy = () => {
    const text = `${incident.summary}\n${incident.dateLabel} · ${incident.location}, ${incident.district}\n${incident.details}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="incident-modal-title"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[#DCE2DE] bg-white shadow-2xl dark:border-[#2E3531] dark:bg-[#181C1A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E7EBE8] px-6 py-5 dark:border-[#262C29]">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[#5C6861] dark:text-[#98A39D]">
              <span className="font-mono-num">{incident.dateLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{getDistrictName(incident, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>{getDivisionName(incident.division, lang)}</span>
              {incident.origin === 'citizen' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#183D34] dark:text-[#34D399]">
                    {lang === 'bn' ? 'নাগরিক প্রতিবেদন' : 'Citizen Report'}
                  </span>
                </>
              )}
              {incident.origin === 'crawled' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#B91C1C] dark:text-[#F87171]">
                    {lang === 'bn' ? 'লাইভ ক্রল' : 'Live Crawled'}
                    {incident.sourceName ? ` · ${incident.sourceName}` : ''}
                  </span>
                </>
              )}
            </div>
            <h2
              id="incident-modal-title"
              className="font-editorial text-[21px] leading-snug font-bold text-[#111815] dark:text-[#F1F3F2]"
            >
              {incident.summary}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#5C6861] transition-colors hover:bg-[#F1F4F2] hover:text-[#111815] dark:text-[#9CA6A0] dark:hover:bg-[#242A27] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-5">
          {/* Details prose */}
          <p className="text-[15.5px] leading-relaxed text-[#2A332E] dark:text-[#DCE2DE]">
            {incident.details}
          </p>

          {/* Clean unboxed hairline metadata ledger */}
          <div className="divide-y divide-[#EBEEEC] border-t border-b border-[#EBEEEC] text-[13.5px] dark:divide-[#262C29] dark:border-[#262C29]">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#5C6861] dark:text-[#95A09A]">
                {lang === 'bn' ? 'স্থান ও এলাকা' : 'Location'}
              </span>
              <span className="text-right font-medium text-[#111815] dark:text-[#F1F3F2]">
                {incident.location}, {getDistrictName(incident, lang)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#5C6861] dark:text-[#95A09A]">
                {lang === 'bn' ? 'শ্রেণি' : 'Categories'}
              </span>
              <span className="text-right font-medium text-[#111815] dark:text-[#F1F3F2]">
                {incident.categories
                  .map((c) => getCategoryLabel(c, lang, true))
                  .join(' · ')}
              </span>
            </div>

            {macro && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[#5C6861] dark:text-[#95A09A]">
                  {lang === 'bn' ? 'বৃহৎ সূচক' : 'Monitoring Domain'}
                </span>
                <span className="text-right font-medium text-[#111815] dark:text-[#F1F3F2]">
                  {lang === 'bn' ? macro.labelBn : macro.labelEn}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#5C6861] dark:text-[#95A09A]">
                {lang === 'bn' ? 'তীব্রতার মাত্রা' : 'Severity'}
              </span>
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[1, 2, 3, 4].map((lvl) => (
                    <span
                      key={lvl}
                      className="h-2 w-5 rounded-sm"
                      style={{
                        backgroundColor:
                          lvl <= incident.severity
                            ? severityColor
                            : isDark
                              ? '#2B322E'
                              : '#E2E6E3',
                      }}
                    />
                  ))}
                </div>
                <span
                  className="font-mono-num text-[13px] font-semibold"
                  style={{ color: severityColor }}
                >
                  {getSeverityLabel(incident.severity, lang)} ({incident.severity}/4)
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#5C6861] dark:text-[#95A09A]">
                {lang === 'bn' ? 'স্থানাঙ্ক (GPS)' : 'Coordinates'}
              </span>
              <span className="font-mono-num text-[12.5px] text-[#3B4540] dark:text-[#C5CDC8]">
                {incident.lat.toFixed(4)}°N, {incident.lng.toFixed(4)}°E
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#5C6861] dark:text-[#95A09A]">
                {lang === 'bn' ? 'প্রাথমিক ধরন রঙ' : 'Map Marker'}
              </span>
              <span className="inline-flex items-center gap-2 font-medium text-[#111815] dark:text-[#F1F3F2]">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{
                    backgroundColor: getCategoryColor(incident.primaryCategory, isDark),
                  }}
                />
                {getCategoryLabel(incident.primaryCategory, lang)}
              </span>
            </div>

            {incident.sourceUrl && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[#5C6861] dark:text-[#95A09A]">
                  {lang === 'bn' ? 'সংবাদ সূত্র' : 'Source'}
                </span>
                <a
                  href={incident.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#183D34] underline underline-offset-2 hover:opacity-80 dark:text-[#34D399]"
                >
                  <span>{lang === 'bn' ? 'লিংক খুলুন' : 'Open Link'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EBE8] bg-[#F8F9F8] px-6 py-3.5 dark:border-[#262C29] dark:bg-[#131615]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8DFDA] bg-white px-3 text-[13px] font-medium text-[#1F2723] transition-colors hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:bg-[#1D221F] dark:text-[#E5E9E6] dark:hover:bg-[#252B28]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>
                {copied
                  ? lang === 'bn'
                    ? 'কপি হয়েছে'
                    : 'Copied'
                  : lang === 'bn'
                    ? 'তথ্য কপি করুন'
                    : 'Copy Info'}
              </span>
            </button>

            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(incident)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                  isSaved
                    ? 'border-[#183D34] bg-[#183D34]/10 text-[#183D34] dark:border-[#34D399] dark:bg-[#34D399]/15 dark:text-[#34D399]'
                    : 'border-[#D8DFDA] bg-white text-[#1F2723] hover:bg-[#F2F4F3] dark:border-[#2F3632] dark:bg-[#1D221F] dark:text-[#E5E9E6] dark:hover:bg-[#252B28]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                <span>
                  {isSaved
                    ? lang === 'bn'
                      ? 'সংরক্ষিত'
                      : 'Saved'
                    : lang === 'bn'
                      ? 'সংরক্ষণ করুন'
                      : 'Save'}
                </span>
              </button>
            )}

            {incident.origin === 'citizen' && canDelete && onDeleteCitizenReport && (
              <button
                type="button"
                onClick={() => {
                  onDeleteCitizenReport(incident.id);
                  onClose();
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-[13px] font-medium text-[#B91C1C] transition-colors hover:bg-[#FEE2E2] dark:border-[#5B2121] dark:bg-[#2A1515] dark:text-[#F87171]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onViewOnMap && (
              <button
                type="button"
                onClick={() => {
                  onViewOnMap(incident);
                  onClose();
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#183D34] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#123029] dark:bg-[#10B981] dark:text-[#0B1411] dark:hover:bg-[#34D399]"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মানচিত্রে দেখুন' : 'Focus on Map'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
