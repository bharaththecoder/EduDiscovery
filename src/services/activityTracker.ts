// ============================================================
// EduDiscovery — Activity Tracker Service (MongoDB via /api/user)
// ============================================================
import { auth } from './firebase';
import { apiFetch } from './apiClient';

interface ActivityEvent {
  collegeId: string;
  name: string;
  image?: string;
  city?: string;
  timestamp: number;
}

interface SearchEvent {
  query: string;
  timestamp: number;
}

interface UserActivity {
  recentViews: ActivityEvent[];
  recentSearches: SearchEvent[];
  comparisons?: { collegeIds: string[]; timestamp: number }[];
  webOptionsRuns?: { rank: number; category: string; branch?: string; timestamp: number }[];
  wishlistEvents?: { collegeId: string; action: 'add' | 'remove'; timestamp: number }[];
  pageVisits?: { path: string; timestamp: number }[];
}

const MAX_RECENT = 15;
const RECENT_VIEWS_CACHE_PREFIX = 'edudiscovery_recent_views_';
const VIEW_SYNC_DEBOUNCE_MS = 2500;
let pendingViewsSyncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingViewsPayload: ActivityEvent[] | null = null;

export function getCachedRecentViews(userId?: string): ActivityEvent[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${RECENT_VIEWS_CACHE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setCachedRecentViews(userId: string, views: ActivityEvent[]): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${RECENT_VIEWS_CACHE_PREFIX}${userId}`, JSON.stringify(views));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeEvent<T extends { timestamp: number }>(
  arr: T[],
  newEvent: T,
  key: keyof T
): T[] {
  const filtered = arr.filter(e => e[key] !== newEvent[key]);
  return [newEvent, ...filtered].slice(0, MAX_RECENT);
}

async function getAuthHeaders(): Promise<Record<string, string> | null> {
  if (!auth.currentUser) return null;
  try {
    const token = await auth.currentUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  } catch {
    return null;
  }
}

export async function trackView(
  userId: string,
  college: { id: string; name: string; image?: string; city?: string }
): Promise<void> {
  if (!userId || !college?.id) return;
  const newEvent: ActivityEvent = {
    collegeId: college.id,
    name: college.name,
    image: college.image,
    city: college.city,
    timestamp: Date.now(),
  };
  const updatedViews = mergeEvent(getCachedRecentViews(userId), newEvent, 'collegeId');
  setCachedRecentViews(userId, updatedViews);

  pendingViewsPayload = updatedViews;
  if (pendingViewsSyncTimer) {
    clearTimeout(pendingViewsSyncTimer);
  }
  pendingViewsSyncTimer = setTimeout(async () => {
    const payload = pendingViewsPayload;
    pendingViewsPayload = null;
    pendingViewsSyncTimer = null;
    if (!payload) return;
    try {
      const headers = await getAuthHeaders();
      if (!headers) return;
      await apiFetch('/api/user?action=activity', {
        method: 'POST',
        headers,
        body: JSON.stringify({ recentViews: payload }),
      });
    } catch (err) {
      console.warn('[activityTracker] trackView failed:', err);
    }
  }, VIEW_SYNC_DEBOUNCE_MS);
}

export async function trackSearch(
  userId: string,
  query: string
): Promise<void> {
  if (!userId || !query?.trim()) return;
  try {
    const headers = await getAuthHeaders();
    if (!headers) return;
    const current = await getActivity(userId);
    const newSearch: SearchEvent = {
      query: query.trim(),
      timestamp: Date.now(),
    };
    const updatedSearches = mergeEvent(current.recentSearches || [], newSearch, 'query');
    await apiFetch('/api/user?action=activity', {
      method: 'POST',
      headers,
      body: JSON.stringify({ recentSearches: updatedSearches }),
    });
  } catch (err) {
    console.warn('[activityTracker] trackSearch failed:', err);
  }
}

export async function getActivity(userId: string): Promise<UserActivity> {
  if (!userId) return { recentViews: [], recentSearches: [] };
  try {
    const headers = await getAuthHeaders();
    if (!headers) {
      return { recentViews: getCachedRecentViews(userId), recentSearches: [] };
    }
    const resp = await apiFetch('/api/user', { headers });
    if (resp.ok) {
      const data = await resp.json();
      const activity = (data?.activity || { recentViews: [], recentSearches: [] }) as UserActivity;
      if (Array.isArray(activity.recentViews)) {
        setCachedRecentViews(userId, activity.recentViews);
      }
      return activity;
    }
  } catch (err) {
    console.warn('[activityTracker] getActivity failed:', err);
  }
  return { recentViews: getCachedRecentViews(userId), recentSearches: [] };
}

export async function trackActivityField(
  userId: string,
  field: 'comparisons' | 'webOptionsRuns' | 'wishlistEvents' | 'pageVisits',
  entry: Record<string, unknown>,
  maxItems = 15
): Promise<void> {
  if (!userId) return;
  try {
    const headers = await getAuthHeaders();
    if (!headers) return;
    const current = await getActivity(userId);
    const existing = Array.isArray(current[field]) ? (current[field] as Record<string, unknown>[]) : [];
    const updated = [{ ...entry, timestamp: Date.now() }, ...existing].slice(0, maxItems);
    await apiFetch('/api/user?action=activity', {
      method: 'POST',
      headers,
      body: JSON.stringify({ [field]: updated }),
    });
  } catch (err) {
    console.warn(`[activityTracker] ${field} failed:`, err);
  }
}
