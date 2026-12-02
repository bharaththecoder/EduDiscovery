// src/services/collegeQueries.ts
// Efficient Online-First Firestore Query Service for AP Colleges (EduDiscovery)
// Queries live Firestore 'colleges' collection with deduplicated in-memory singleton session cache.
// Zero stale localStorage collisions, zero synthetic multipliers.

import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db, isFirestoreReady } from './firebase';
import type { University, BranchCutoff, CategoryCutoffs } from '@/types';

const SLIM_CACHE_KEY = 'edudiscovery_colleges_slim_v1';
let inMemoryColleges: University[] | null = null;
const detailCache = new Map<string, University>();
let activeFetchPromise: Promise<University[]> | null = null;

function toSlimSummary(c: University): University {
  return {
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    code: c.code,
    city: c.city,
    district: c.district,
    state: c.state,
    region: c.region,
    category: c.category,
    convenerFee: c.convenerFee,
    mgmtFee: c.mgmtFee,
    branchFees: c.branchFees,
    tags: c.tags,
    image: c.image,
    nirf: c.nirf,
    naac: c.naac,
    avgPackage: c.avgPackage,
    placementRate: c.placementRate,
    cutoffs: c.cutoffs,
    feeIntelligence: c.feeIntelligence,
    feeAttribution: c.feeAttribution,
  } as University;
}

function saveSlimCache(colleges: University[]): void {
  if (typeof window === 'undefined') return;
  try {
    const slim = colleges.map(toSlimSummary);
    localStorage.setItem(SLIM_CACHE_KEY, JSON.stringify({ ts: Date.now(), colleges: slim }));
  } catch {
    // Ignore storage quota errors on constrained APK WebViews
  }
}

export function readSlimCache(): University[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SLIM_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.colleges) && parsed.colleges.length > 0) {
      return parsed.colleges as University[];
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

/**
 * Fetch all colleges via rate-limited /api/colleges (CDN-cached), with Firestore & slim localStorage fallbacks.
 */
export async function getAllColleges(forceRefresh = false): Promise<University[]> {
  if (!forceRefresh && inMemoryColleges && inMemoryColleges.length > 0) {
    return inMemoryColleges;
  }

  // Deduplicate concurrent requests
  if (activeFetchPromise) {
    return activeFetchPromise;
  }

  activeFetchPromise = (async () => {
    // 1. Rate-Limited & Edge-Cached Serverless API
    if (typeof fetch !== 'undefined' && typeof window !== 'undefined' && window.location.protocol !== 'file:') {
      try {
        const url = forceRefresh ? `/api/colleges?t=${Date.now()}` : '/api/colleges';
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          cache: forceRefresh ? 'no-store' : 'default',
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.colleges) && data.colleges.length > 0) {
            inMemoryColleges = data.colleges as University[];
            saveSlimCache(inMemoryColleges);
            return inMemoryColleges;
          }
        }
      } catch {
        // Fall through to Firestore / cache
      }
    }

    // 2. Direct Live Firestore Query fallback
    try {
      if (isFirestoreReady(db)) {
        const colRef = collection(db, 'colleges');
        const snap = await getDocs(colRef);

        if (!snap.empty) {
          const remoteColleges = snap.docs.map(d => ({
            id: d.id,
            ...d.data()
          })) as University[];

          if (remoteColleges.length > 0) {
            inMemoryColleges = remoteColleges;
            saveSlimCache(remoteColleges);
            return remoteColleges;
          }
        }
      }
    } catch (err) {
      console.warn('[collegeQueries] Live Firestore fetch failed, checking slim cache:', err);
    }

    // 3. Slim APK-safe localStorage cache
    const cached = readSlimCache();
    if (cached && cached.length > 0) {
      inMemoryColleges = cached;
      return cached;
    }

    // 4. Empty catalog fallback (API/Firestore offline with no cache)
    return [];
  })().finally(() => {
    activeFetchPromise = null;
  });

  return activeFetchPromise;
}

/**
 * Clear in-memory session cache for colleges
 */
export function clearCollegesCache(): void {
  inMemoryColleges = null;
  detailCache.clear();
}

/**
 * Query a single college document by ID via /api/colleges?id=..., Firestore, or fallback
 */
export async function getCollegeById(id: string): Promise<University | undefined> {
  if (!id) return undefined;
  const normalizedId = id.trim().toLowerCase();

  if (detailCache.has(normalizedId)) {
    return detailCache.get(normalizedId);
  }

  // 1. Try API detail endpoint for full record (programs, facilities, reviews)
  if (typeof fetch !== 'undefined' && typeof window !== 'undefined' && window.location.protocol !== 'file:') {
    try {
      const res = await fetch(`/api/colleges?id=${encodeURIComponent(normalizedId)}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.college) {
          const item = data.college as University;
          detailCache.set(normalizedId, item);
          return item;
        }
      }
    } catch {
      // Fall through to Firestore / fallback
    }
  }

  // 2. Query Firestore document directly
  try {
    if (isFirestoreReady(db)) {
      const docRef = doc(db, 'colleges', id);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const item = { id: snap.id, ...snap.data() } as University;
        detailCache.set(normalizedId, item);
        return item;
      }
    }
  } catch (e) {
    console.warn(`[collegeQueries] Direct getDoc failed for ${id}:`, e);
  }

  // 3. In-memory summary fallback
  if (inMemoryColleges) {
    const found = inMemoryColleges.find(c => c.id.toLowerCase() === normalizedId);
    if (found) return found;
  }

  return undefined;
}

/**
 * Query colleges by AP Region (AU Region, SVU Region, Statewide)
 */
export async function getCollegesByRegion(region: 'AU' | 'SVU' | 'Statewide'): Promise<University[]> {
  const colleges = await getAllColleges();
  return colleges.filter(c => c.region === region || (region !== 'Statewide' && c.region === 'Statewide'));
}

/**
 * Query colleges by city or district
 */
export async function getCollegesByCity(city: string): Promise<University[]> {
  const colleges = await getAllColleges();
  const searchCity = city.trim().toLowerCase();
  return colleges.filter(c => c.city.toLowerCase() === searchCity);
}

/**
 * Query colleges within maximum Category-A Convenor Fee
 */
export async function getCollegesByMaxConvenerFee(maxFee: number): Promise<University[]> {
  const colleges = await getAllColleges();
  return colleges.filter(c => (c.convenerFee || 70000) <= maxFee);
}

/**
 * Helper to get the specific closing cutoff rank for a given category and gender.
 * Strictly uses authentic recorded numbers. Zero synthetic multipliers.
 */
export function getCategoryCutoff(
  cutoff: BranchCutoff,
  category: string,
  gender: string,
  year?: '2024' | '2023' | '2022'
): number | null {
  const isFemale = gender.toLowerCase() === 'female' || gender.toLowerCase() === 'girls';
  const cat = category.toUpperCase().trim();

  // If a specific year is requested and historicalStatements exist, use that statement
  const targetRecord: CategoryCutoffs = (year && cutoff.historicalStatements && cutoff.historicalStatements[year])
    ? cutoff.historicalStatements[year]
    : cutoff;

  let val: number | null | undefined = null;

  if (cat === 'OC' || cat === 'GENERAL') {
    val = isFemale ? (targetRecord.ocGirls ?? targetRecord.ocBoys) : targetRecord.ocBoys;
  } else if (cat === 'EWS') {
    val = isFemale ? (targetRecord.ewsGirls ?? targetRecord.ewsBoys ?? targetRecord.ews) : (targetRecord.ewsBoys ?? targetRecord.ews);
  } else if (cat === 'BC-A' || cat === 'BCA') {
    val = isFemale ? (targetRecord.bcAGirls ?? targetRecord.bcABoys ?? targetRecord.bcA) : (targetRecord.bcABoys ?? targetRecord.bcA);
  } else if (cat === 'BC-B' || cat === 'BCB') {
    val = isFemale ? (targetRecord.bcBGirls ?? targetRecord.bcBBoys ?? targetRecord.bcB) : (targetRecord.bcBBoys ?? targetRecord.bcB);
  } else if (cat === 'BC-C' || cat === 'BCC') {
    val = isFemale ? (targetRecord.bcCGirls ?? targetRecord.bcCBoys ?? targetRecord.bcC) : (targetRecord.bcCBoys ?? targetRecord.bcC);
  } else if (cat === 'BC-D' || cat === 'BCD') {
    val = isFemale ? (targetRecord.bcDGirls ?? targetRecord.bcDBoys ?? targetRecord.bcD) : (targetRecord.bcDBoys ?? targetRecord.bcD);
  } else if (cat === 'BC-E' || cat === 'BCE') {
    val = isFemale ? (targetRecord.bcEGirls ?? targetRecord.bcEBoys ?? targetRecord.bcE) : (targetRecord.bcEBoys ?? targetRecord.bcE);
  } else if (cat === 'SC') {
    val = isFemale ? (targetRecord.scGirls ?? targetRecord.scBoys ?? targetRecord.sc) : (targetRecord.scBoys ?? targetRecord.sc);
  } else if (cat === 'ST') {
    val = isFemale ? (targetRecord.stGirls ?? targetRecord.stBoys ?? targetRecord.st) : (targetRecord.stBoys ?? targetRecord.st);
  }

  // If specific category is unallotted, fall back strictly to General OC closing rank without fake multipliers
  if (val === null || val === undefined) {
    val = isFemale ? (targetRecord.ocGirls ?? targetRecord.ocBoys) : targetRecord.ocBoys;
  }

  return val ?? null;
}
