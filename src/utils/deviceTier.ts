import { useState, useEffect } from 'react';

export type DeviceTier = 'high' | 'medium' | 'low';
export type DeviceTierMode = 'auto' | DeviceTier;
export type FpsTarget = 'auto' | 60 | 90 | 120;

interface NavigatorWithExtras extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
    downlink?: number;
  };
  getBattery?: () => Promise<{ level: number; charging: boolean }>;
}

const OVERRIDE_KEY = 'edudiscovery_device_tier_override';
const FPS_KEY = 'edudiscovery_fps_target';
const CALIBRATED_KEY = 'edudiscovery_calibrated_tier';
const TIER_CHANGE_EVENT = 'edudiscovery:device-tier-change';
const FPS_CHANGE_EVENT = 'edudiscovery:fps-target-change';
const REFRESH_RATE_EVENT = 'edudiscovery:refresh-rate-detected';

let cachedGpuInfo: { renderer: string; gpuTier: DeviceTier | null } | null = null;
let calibrationStarted = false;
let batteryChecked = false;
let inMemoryOverride: DeviceTierMode = 'auto';
let inMemoryFpsTarget: FpsTarget = 'auto';
let detectedRefreshRateHz: 60 | 90 | 120 | 144 = 60;
let refreshProbeStarted = false;

export function getFpsTarget(): FpsTarget {
  if (typeof window === 'undefined') return inMemoryFpsTarget;
  try {
    const val = localStorage.getItem(FPS_KEY);
    if (val === '60' || val === '90' || val === '120') return Number(val) as FpsTarget;
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function getEffectiveFps(
  target: FpsTarget = getFpsTarget(),
  detectedHz: number = detectedRefreshRateHz
): 60 | 90 | 120 | 144 {
  if (target === 60 || target === 90 || target === 120) return target;
  if (detectedHz >= 135) return 144;
  if (detectedHz >= 105) return 120;
  if (detectedHz >= 78) return 90;
  return 60;
}

export function applyFpsTargetAttribute(target: FpsTarget = getFpsTarget()): FpsTarget {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.fpsTarget = String(target);
    document.documentElement.dataset.effectiveFps = String(getEffectiveFps(target, detectedRefreshRateHz));
  }
  return target;
}

export function detectDisplayRefreshRate(): void {
  if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined' || refreshProbeStarted) return;
  refreshProbeStarted = true;
  let frames = 0;
  let startTs = 0;

  const tick = (now: number) => {
    if (frames === 0) {
      startTs = now;
    }
    frames++;
    if (frames < 18) {
      requestAnimationFrame(tick);
      return;
    }
    const elapsed = now - startTs;
    if (elapsed > 0) {
      const rawHz = ((frames - 1) * 1000) / elapsed;
      const snapped: 60 | 90 | 120 | 144 =
        rawHz >= 132 ? 144 : rawHz >= 105 ? 120 : rawHz >= 78 ? 90 : 60;
      detectedRefreshRateHz = snapped;
      applyFpsTargetAttribute(getFpsTarget());
      window.dispatchEvent(new CustomEvent(REFRESH_RATE_EVENT, { detail: snapped }));
    }
  };

  requestAnimationFrame(tick);
}

export function useDetectedRefreshRate(): 60 | 90 | 120 | 144 {
  const [hz, setHz] = useState<60 | 90 | 120 | 144>(detectedRefreshRateHz);

  useEffect(() => {
    detectDisplayRefreshRate();
    setHz(detectedRefreshRateHz);
    if (typeof window === 'undefined') return;
    const onDetected = () => setHz(detectedRefreshRateHz);
    window.addEventListener(REFRESH_RATE_EVENT, onDetected);
    return () => window.removeEventListener(REFRESH_RATE_EVENT, onDetected);
  }, []);

  return hz;
}

export function setFpsTarget(target: FpsTarget): FpsTarget {
  inMemoryFpsTarget = target;
  if (typeof window !== 'undefined') {
    try {
      if (target === 'auto') {
        localStorage.removeItem(FPS_KEY);
      } else {
        localStorage.setItem(FPS_KEY, String(target));
      }
    } catch {
      // Ignore storage errors
    }
  }
  applyFpsTargetAttribute(target);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FPS_CHANGE_EVENT, { detail: target }));
  }
  return target;
}

export function useFpsTarget(): FpsTarget {
  const [fps, setFps] = useState<FpsTarget>(() => getFpsTarget());

  useEffect(() => {
    const current = getFpsTarget();
    setFps(current);
    applyFpsTargetAttribute(current);
    if (typeof window === 'undefined') return;
    const sync = () => setFps(getFpsTarget());
    window.addEventListener(FPS_CHANGE_EVENT, sync);
    return () => window.removeEventListener(FPS_CHANGE_EVENT, sync);
  }, []);

  return fps;
}

/**
 * Safely probes the WebGL renderer once to detect software renderers vs flagship GPUs.
 */
export function detectGpuInfo(): { renderer: string; gpuTier: DeviceTier | null } {
  if (cachedGpuInfo) return cachedGpuInfo;
  if (typeof document === 'undefined') {
    cachedGpuInfo = { renderer: 'SSR', gpuTier: null };
    return cachedGpuInfo;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) {
      cachedGpuInfo = { renderer: 'No WebGL', gpuTier: 'low' };
      return cachedGpuInfo;
    }

    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');

    // Release WebGL context immediately to avoid leaking GPU contexts
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const lower = renderer.toLowerCase();
    let gpuTier: DeviceTier | null = null;

    if (
      lower.includes('swiftshader') ||
      lower.includes('llvmpipe') ||
      lower.includes('microsoft basic render') ||
      lower.includes('software')
    ) {
      gpuTier = 'low';
    } else if (
      lower.includes('apple gpu') ||
      lower.includes('adreno (tm) 7') ||
      lower.includes('adreno 7') ||
      lower.includes('mali-g7') ||
      lower.includes('rtx') ||
      lower.includes('radeon rx') ||
      lower.includes('apple m')
    ) {
      gpuTier = 'high';
    }

    cachedGpuInfo = { renderer: renderer || 'WebGL', gpuTier };
    return cachedGpuInfo;
  } catch {
    cachedGpuInfo = { renderer: 'WebGL', gpuTier: null };
    return cachedGpuInfo;
  }
}

export function getDeviceTierOverride(): DeviceTierMode {
  if (typeof window === 'undefined') return inMemoryOverride;
  try {
    const val = localStorage.getItem(OVERRIDE_KEY);
    if (val === 'high' || val === 'medium' || val === 'low') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

export function setDeviceTierOverride(mode: DeviceTierMode): DeviceTier {
  inMemoryOverride = mode;
  if (typeof window !== 'undefined') {
    try {
      if (mode === 'auto') {
        localStorage.removeItem(OVERRIDE_KEY);
      } else {
        localStorage.setItem(OVERRIDE_KEY, mode);
      }
    } catch {
      // Ignore storage access errors
    }
  }
  const next = applyDeviceTierAttribute();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TIER_CHANGE_EVENT, { detail: next }));
  }
  return next;
}

function stepDownTier(tier: DeviceTier): DeviceTier {
  if (tier === 'high') return 'medium';
  if (tier === 'medium') return 'low';
  return 'low';
}

/**
 * Classifies the current device into 'high', 'medium', or 'low' performance tier
 * using user override, accessibility, network, CPU, RAM, GPU renderer, and session calibration.
 */
export function detectDeviceTier(): DeviceTier {
  const override = getDeviceTierOverride();
  if (override !== 'auto') return override;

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

  const { gpuTier } = detectGpuInfo();
  if (gpuTier === 'low') return 'low';

  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;

  let score = 0;

  if (cores >= 8) score += 2;
  else if (cores >= 4) score += 1;

  if (mem !== null) {
    if (mem >= 6) score += 2;
    else if (mem >= 4) score += 1;
  } else {
    score += cores >= 8 ? 2 : 1;
  }

  if (gpuTier === 'high') score += 1;
  if (netType === '3g') score = Math.max(0, score - 1);

  let tier: DeviceTier = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';

  // Apply session-calibrated downgrade if runtime frame-time/battery calibration stepped down
  try {
    const calibrated = sessionStorage.getItem(CALIBRATED_KEY) as DeviceTier | null;
    if (calibrated === 'low') return 'low';
    if (calibrated === 'medium' && tier === 'high') tier = 'medium';
  } catch {
    // Ignore sessionStorage errors
  }

  return tier;
}

/**
 * Passively samples ~45 startup frames via rAF and steps down the tier if the device
 * experiences sustained jank (< 33fps or multiple > 48ms frames), e.g. thermal throttling.
 */
export function startAdaptiveCalibration(): void {
  if (typeof window === 'undefined' || getDeviceTierOverride() !== 'auto') return;

  if (!batteryChecked && typeof navigator !== 'undefined') {
    batteryChecked = true;
    const nav = navigator as NavigatorWithExtras;
    nav.getBattery?.().then((battery) => {
      if (!battery.charging && battery.level > 0 && battery.level < 0.2) {
        const current = detectDeviceTier();
        if (current !== 'low') {
          const next = stepDownTier(current);
          try {
            sessionStorage.setItem(CALIBRATED_KEY, next);
          } catch {}
          applyDeviceTierAttribute();
          window.dispatchEvent(new CustomEvent(TIER_CHANGE_EVENT, { detail: next }));
        }
      }
    }).catch(() => {});
  }

  if (calibrationStarted || typeof requestAnimationFrame === 'undefined') return;
  calibrationStarted = true;

  let frameCount = 0;
  let jankFrames = 0;
  let totalDelta = 0;
  let lastTs = performance.now();

  const sample = (now: number) => {
    const delta = now - lastTs;
    lastTs = now;
    if (frameCount > 2) {
      totalDelta += delta;
      if (delta > 48) jankFrames++;
    }
    frameCount++;

    if (frameCount < 45) {
      requestAnimationFrame(sample);
      return;
    }

    const avgDelta = totalDelta / Math.max(1, frameCount - 3);
    if (avgDelta > 30 || jankFrames >= 4) {
      const current = detectDeviceTier();
      const next = stepDownTier(current);
      if (next !== current) {
        try {
          sessionStorage.setItem(CALIBRATED_KEY, next);
        } catch {}
        applyDeviceTierAttribute();
        window.dispatchEvent(new CustomEvent(TIER_CHANGE_EVENT, { detail: next }));
      }
    }
  };

  requestAnimationFrame(sample);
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

export function getDeviceTelemetry() {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as NavigatorWithExtras;
  const { renderer } = detectGpuInfo();
  return {
    tier: detectDeviceTier(),
    mode: getDeviceTierOverride(),
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
    memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    gpu: renderer,
  };
}

/**
 * React hook returning the current device tier and keeping `data-device-tier` synced
 * across user overrides, reduced-motion changes, and live frame calibration.
 */
export function useDeviceTier(): DeviceTier {
  const [tier, setTier] = useState<DeviceTier>(() => applyDeviceTierAttribute());

  useEffect(() => {
    setTier(applyDeviceTierAttribute());
    startAdaptiveCalibration();

    if (typeof window === 'undefined') return;

    const handleSync = () => setTier(applyDeviceTierAttribute());
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mq?.addEventListener?.('change', handleSync);
    window.addEventListener(TIER_CHANGE_EVENT, handleSync);

    return () => {
      mq?.removeEventListener?.('change', handleSync);
      window.removeEventListener(TIER_CHANGE_EVENT, handleSync);
    };
  }, []);

  return tier;
}
