import { useState, useEffect } from 'react';

export type DeviceTier = 'high' | 'medium' | 'low';

interface NavigatorWithExtras extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

/**
 * Classifies the current device into 'high', 'medium', or 'low' performance tier
 * using CPU concurrency, device memory, network Save-Data, and reduced-motion signals.
 */
export function detectDeviceTier(): DeviceTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'medium';
  }

  const nav = navigator as NavigatorWithExtras;

  // Accessibility & data-saver preferences take immediate priority
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 'low';
  }
  if (nav.connection?.saveData) {
    return 'low';
  }
  const netType = nav.connection?.effectiveType;
  if (netType === '2g' || netType === 'slow-2g') {
    return 'low';
  }

  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;

  let score = 0;

  if (cores >= 8) score += 2;
  else if (cores >= 4) score += 1;

  if (mem !== null) {
    if (mem >= 6) score += 2;
    else if (mem >= 4) score += 1;
  } else {
    // Fallback when deviceMemory is unavailable (e.g., Safari/Firefox)
    score += cores >= 8 ? 2 : 1;
  }

  if (netType === '3g') {
    score = Math.max(0, score - 1);
  }

  if (score >= 4) return 'high';
  if (score >= 2) return 'medium';
  return 'low';
}

/**
 * Writes `data-device-tier` onto `<html>` so CSS can adapt blur, shadows, and animations.
 */
export function applyDeviceTierAttribute(): DeviceTier {
  const tier = detectDeviceTier();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.deviceTier = tier;
  }
  return tier;
}

/**
 * React hook returning the current device tier and keeping `data-device-tier` synced
 * if `prefers-reduced-motion` changes dynamically.
 */
export function useDeviceTier(): DeviceTier {
  const [tier, setTier] = useState<DeviceTier>(() => applyDeviceTierAttribute());

  useEffect(() => {
    setTier(applyDeviceTierAttribute());
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setTier(applyDeviceTierAttribute());
    mq.addEventListener?.('change', handleChange);
    return () => mq.removeEventListener?.('change', handleChange);
  }, []);

  return tier;
}
