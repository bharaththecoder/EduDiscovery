import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { University } from '@/types';
import { getAllColleges, getCollegeById as fetchCollegeById, clearCollegesCache, readSlimCache } from '@/services/collegeQueries';
import { normalizeCampusImageUrl } from '@/constants/assets';
import { getCollegeCategory } from '@/utils/collegeCategory';

interface UniversityContextType {
  universities: University[];
  loading: boolean;
  error: string | null;
  getUniversityById: (id: string) => Promise<University | undefined>;
  refreshColleges: () => Promise<void>;
}

const defaultUniversityContext: UniversityContextType = {
  universities: [],
  loading: false,
  error: null,
  getUniversityById: async () => undefined,
  refreshColleges: async () => {},
};

const UniversityContext = createContext<UniversityContextType>(defaultUniversityContext);

function mergeVerifiedLocalFields(u: University): University {
  return {
    ...u,
    image: normalizeCampusImageUrl(u.image),
    category: u.category || getCollegeCategory(u),
  };
}

export function UniversityProvider({ children }: { children: React.ReactNode }) {
  const [universities, setUniversities] = useState<University[]>(() => (readSlimCache() || []).map(mergeVerifiedLocalFields));
  const [loading, setLoading] = useState<boolean>(() => !(readSlimCache()?.length));
  const [error, setError] = useState<string | null>(null);
  const isInitialMount = useRef(true);

  const loadColleges = React.useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setLoading(true);
      setError(null);
    }

    try {
      const rawList = await getAllColleges(forceRefresh);
      if (rawList && rawList.length > 0) {
        const list = rawList.map(mergeVerifiedLocalFields);
        setUniversities(prev => {
          // If lists are identical in length and ids, avoid replacing array reference to prevent scroll jumps
          if (prev.length === list.length && prev[0]?.id === list[0]?.id && prev[prev.length - 1]?.id === list[list.length - 1]?.id) {
            // Check if any fees or cutoffs meaningfully differed
            const hasChanged = list.some((item, idx) => item.convenerFee !== prev[idx]?.convenerFee);
            if (!hasChanged) return prev;
          }
          return list;
        });
      }
    } catch (e: any) {
      console.error("[UniversityContext] Error loading universities from online service:", e);
      setError(e?.message || "Failed to load live college data. Check network connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      loadColleges(false);
    }
  }, [loadColleges]);

  const getUniversityById = React.useCallback(async (id: string): Promise<University | undefined> => {
    if (!id) return undefined;
    const normalized = id.trim().toLowerCase();

    // Check in-state memory first only if it already has full details
    const found = universities.find(u => u.id.toLowerCase() === normalized);
    if (found && found.programs && found.facilities) return found;

    // Fetch full record from /api/colleges?id=... and merge verified local fee/category data
    const remote = await fetchCollegeById(id);
    return remote ? mergeVerifiedLocalFields(remote) : found;
  }, [universities]);

  const refreshColleges = React.useCallback(async () => {
    clearCollegesCache();
    await loadColleges(true);
  }, [loadColleges]);

  const value = React.useMemo(() => ({
    universities,
    loading,
    error,
    getUniversityById,
    refreshColleges
  }), [universities, loading, error, getUniversityById, refreshColleges]);

  return (
    <UniversityContext.Provider value={value}>
      {children}
    </UniversityContext.Provider>
  );
}

export function useUniversities() {
  try {
    const context = useContext(UniversityContext);
    return context || defaultUniversityContext;
  } catch (err) {
    console.warn('[useUniversities] Context resolution fallback:', err);
    return defaultUniversityContext;
  }
}
