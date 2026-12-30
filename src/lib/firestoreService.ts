import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isQuotaExceededError,
} from '../firebase';
import type { IncidentCategory, IncidentRecord } from '../types';

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const REPORT_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  locationMax: 140,
  summaryMin: 4,
  summaryMax: 140,
  detailsMax: 600,
  sourceUrlMax: 500,
  sourceUrlPattern: /^https?:\/\/.+/,
  isoDatePattern: /^\d{4}-\d{2}-\d{2}$/,
  latMin: 20.0,
  latMax: 27.0,
  lngMin: 87.0,
  lngMax: 93.0,
} as const;

const CITIZEN_COLLECTION = 'citizen_reports';

export function subscribePublicCitizenReports(
  onData: (reports: IncidentRecord[]) => void,
  onQuotaExceeded?: () => void
): Unsubscribe {
  const q = query(
    collection(db, CITIZEN_COLLECTION),
    where('isPublic', '==', true),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const records: IncidentRecord[] = [];
      snapshot.forEach((snap) => {
        const d = snap.data();
        records.push({
          id: String(d.id ?? snap.id),
          authorId: typeof d.authorId === 'string' ? d.authorId : undefined,
          isPublic: d.isPublic === true,
          districtId: String(d.districtId ?? 'dhaka'),
          district: String(d.district ?? ''),
          districtEn: String(d.districtEn ?? ''),
          division: String(d.division ?? ''),
          location: String(d.location ?? ''),
          lat: Number(d.lat ?? 23.8103),
          lng: Number(d.lng ?? 90.4125),
          dateLabel: String(d.dateLabel ?? ''),
          isoDate: typeof d.isoDate === 'string' ? d.isoDate : undefined,
          startDayIndex: Number(d.startDayIndex ?? 59),
          endDayIndex: Number(d.endDayIndex ?? 59),
          categories: Array.isArray(d.categories)
            ? (d.categories as IncidentCategory[])
            : ['clash'],
          primaryCategory: (d.primaryCategory as IncidentCategory) || 'clash',
          severity: Number(d.severity ?? 2),
          summary: String(d.summary ?? ''),
          details: String(d.details ?? ''),
          origin: 'citizen',
          sourceUrl: typeof d.sourceUrl === 'string' ? d.sourceUrl : undefined,
        });
      });

      records.sort((a, b) => {
        const da = a.isoDate ?? '';
        const dbDate = b.isoDate ?? '';
        if (dbDate !== da) return dbDate.localeCompare(da);
        return b.id.localeCompare(a.id);
      });
      onData(records);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        onQuotaExceeded?.();
        return;
      }
      console.error('citizen_reports listener error:', error);
    }
  );
}

export async function createCitizenReportDoc(
  record: IncidentRecord,
  user: User
): Promise<void> {
  const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, REPORT_LIMITS.idMax);
  const clampedLat = Math.max(REPORT_LIMITS.latMin, Math.min(REPORT_LIMITS.latMax, record.lat));
  const clampedLng = Math.max(REPORT_LIMITS.lngMin, Math.min(REPORT_LIMITS.lngMax, record.lng));
  const cleanSummary = record.summary.trim().slice(0, REPORT_LIMITS.summaryMax);
  const cleanDetails = (record.details.trim() || cleanSummary).slice(0, REPORT_LIMITS.detailsMax);
  const cleanLocation = record.location.trim().slice(0, REPORT_LIMITS.locationMax) || record.district;
  const isoDate =
    record.isoDate && REPORT_LIMITS.isoDatePattern.test(record.isoDate)
      ? record.isoDate
      : '2026-12-29';

  const payload: Record<string, unknown> = {
    id: safeId,
    authorId: user.uid,
    isPublic: true,
    districtId: record.districtId.slice(0, 64),
    district: record.district.slice(0, 100),
    districtEn: record.districtEn.slice(0, 100),
    division: record.division.slice(0, 60),
    location: cleanLocation,
    lat: clampedLat,
    lng: clampedLng,
    dateLabel: record.dateLabel.slice(0, 60),
    isoDate,
    startDayIndex: Math.max(1, Math.min(59, Math.round(record.startDayIndex))),
    endDayIndex: Math.max(1, Math.min(59, Math.round(record.endDayIndex))),
    categories: record.categories.slice(0, 5),
    primaryCategory: record.primaryCategory,
    severity: Math.max(1, Math.min(4, Math.round(record.severity))),
    summary: cleanSummary,
    details: cleanDetails,
    origin: 'citizen',
    status: 'submitted',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const trimmedUrl = record.sourceUrl?.trim();
  if (
    trimmedUrl &&
    trimmedUrl.length <= REPORT_LIMITS.sourceUrlMax &&
    REPORT_LIMITS.sourceUrlPattern.test(trimmedUrl)
  ) {
    payload.sourceUrl = trimmedUrl;
  }

  const path = `${CITIZEN_COLLECTION}/${safeId}`;
  try {
    await setDoc(doc(db, CITIZEN_COLLECTION, safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCitizenReportDoc(reportId: string): Promise<void> {
  const path = `${CITIZEN_COLLECTION}/${reportId}`;
  try {
    await deleteDoc(doc(db, CITIZEN_COLLECTION, reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSavedIncidents(
  userId: string,
  onIds: (ids: Set<string>) => void,
  onQuotaExceeded?: () => void
): Unsubscribe {
  const colPath = `users/${userId}/saved_incidents`;
  const q = query(
    collection(db, colPath),
    where('ownerId', '==', userId),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const next = new Set<string>();
      snapshot.forEach((snap) => next.add(snap.id));
      onIds(next);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        onQuotaExceeded?.();
        return;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export async function toggleSavedIncidentDoc(
  userId: string,
  incident: IncidentRecord,
  isSaved: boolean
): Promise<void> {
  const safeId = incident.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, REPORT_LIMITS.idMax);
  const docPath = `users/${userId}/saved_incidents/${safeId}`;
  const ref = doc(db, 'users', userId, 'saved_incidents', safeId);
  try {
    if (isSaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        incidentId: safeId,
        ownerId: userId,
        summary: incident.summary.trim().slice(0, 200) || safeId,
        district: (incident.district || incident.districtEn || 'বাংলাদেশ').slice(0, 100),
        dateLabel: (incident.dateLabel || '').slice(0, 60) || '—',
        primaryCategory: incident.primaryCategory,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isSaved ? OperationType.DELETE : OperationType.CREATE, docPath);
  }
}
