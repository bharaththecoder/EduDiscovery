import React, { useRef, useState, useEffect, startTransition } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Search, ListOrdered, Scale, Heart } from 'lucide-react';
import { motion, useMotionValue, useSpring, useVelocity, useTransform, AnimatePresence } from 'framer-motion';
import { useWishlist } from '@/contexts/WishlistContext';
import { useDeviceTier, useDetectedRefreshRate } from '@/utils/deviceTier';

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { wishlist } = useWishlist();
  const deviceTier = useDeviceTier();
  const detectedHz = useDetectedRefreshRate();
  const pathname = location.pathname;

  const navRef = useRef<HTMLElement>(null);
  const justScrubbedRef = useRef(false);
  const lastScrubIdxRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    isScrubbing: boolean;
    startX: number;
    startY: number;
    pointerId: number;
    holdTimer: ReturnType<typeof setTimeout> | null;
    navLeft: number;
    navWidth: number;
    itemW: number;
    isScrollable: boolean;
  }>({
    active: false,
    isScrubbing: false,
    startX: 0,
    startY: 0,
    pointerId: -1,
    holdTimer: null,
    navLeft: 0,
    navWidth: 0,
    itemW: 68,
    isScrollable: false,
  });

  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [skipNextLayoutAnim, setSkipNextLayoutAnim] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  useEffect(() => {
    if (pendingPath && pathname === pendingPath) {
      setPendingPath(null);
    }
  }, [pathname, pendingPath]);
  const scrubX = useMotionValue(0);
  const springConfig =
    detectedHz >= 120
      ? { stiffness: 700, damping: 38, mass: 0.45 }
      : detectedHz >= 90
        ? { stiffness: 640, damping: 37, mass: 0.5 }
        : { stiffness: 560, damping: 35, mass: 0.55 };
  const smoothScrubX = useSpring(scrubX, springConfig);
  const scrubVelocity = useVelocity(smoothScrubX);
  const scrubStretchX = useTransform(scrubVelocity, [-900, 0, 900], [1.14, 1, 1.14]);
  const [lensWidth, setLensWidth] = useState(68);

  const items = [
    { label: 'Home', icon: Home, path: '/home' },
    { label: 'Search', icon: Search, path: '/search' },
    { label: 'Web Options', icon: ListOrdered, path: '/web-options' },
    { label: 'Compare', icon: Scale, path: '/compare' },
    { label: 'Wishlist', icon: Heart, path: '/wishlist', badge: wishlist.length > 0 ? wishlist.length : undefined },
  ];

  useEffect(() => {
    const state = dragStateRef.current;
    return () => {
      if (state.holdTimer) {
        clearTimeout(state.holdTimer);
      }
    };
  }, []);

  const cacheNavGeometry = () => {
    const nav = navRef.current;
    if (!nav) return;
    const rect = nav.getBoundingClientRect();
    const state = dragStateRef.current;
    state.navLeft = rect.left;
    state.navWidth = rect.width;
    state.itemW = rect.width > 0 ? rect.width / items.length : 68;
    state.isScrollable = nav.scrollWidth > nav.clientWidth;
    const targetW = Math.max(60, state.itemW + (deviceTier === 'high' ? 4 : 2));
    setLensWidth(targetW);
  };

  const updateScrubFromClientX = (clientX: number) => {
    const state = dragStateRef.current;
    if (state.navWidth <= 0) return;

    const clampedRelX = Math.max(0, Math.min(state.navWidth - 1, clientX - state.navLeft));
    const idx = Math.min(items.length - 1, Math.max(0, Math.floor(clampedRelX / state.itemW)));

    if (deviceTier !== 'low') {
      const targetW = Math.max(60, state.itemW + (deviceTier === 'high' ? 4 : 2));
      const minX = 2;
      const maxX = state.navWidth - targetW - 2;
      const rawX = clientX - state.navLeft - targetW / 2;

      // Rubber-band edge resistance when dragging beyond bar edges
      let elasticX = rawX;
      if (rawX < minX) {
        elasticX = minX + (rawX - minX) * 0.25;
      } else if (rawX > maxX) {
        elasticX = maxX + (rawX - maxX) * 0.25;
      }
      scrubX.set(elasticX);
    }

    if (idx !== lastScrubIdxRef.current) {
      lastScrubIdxRef.current = idx;
      setScrubIndex(idx);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(6);
        } catch {
          // Ignore vibration restrictions
        }
      }
      if (state.isScrollable && navRef.current) {
        const targetBtn = navRef.current.querySelectorAll<HTMLButtonElement>('button.nav-item')[idx];
        targetBtn?.scrollIntoView({ behavior: deviceTier === 'low' ? 'auto' : 'smooth', inline: 'nearest', block: 'nearest' });
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const state = dragStateRef.current;
    if (state.holdTimer) clearTimeout(state.holdTimer);

    cacheNavGeometry();
    lastScrubIdxRef.current = null;
    state.active = true;
    state.isScrubbing = false;
    state.startX = e.clientX;
    state.startY = e.clientY;
    state.pointerId = e.pointerId;

    const startClientX = e.clientX;
    state.holdTimer = setTimeout(() => {
      if (!state.active) return;
      state.isScrubbing = true;
      try {
        navRef.current?.setPointerCapture(state.pointerId);
      } catch {
        // Pointer capture unsupported in some synthetic/test environments
      }
      updateScrubFromClientX(startClientX);
    }, 100);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    if (!state.active) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.isScrubbing) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        if (state.holdTimer) clearTimeout(state.holdTimer);
        state.active = false;
        return;
      }
      if (Math.abs(dx) > 4) {
        if (state.holdTimer) clearTimeout(state.holdTimer);
        state.isScrubbing = true;
        try {
          navRef.current?.setPointerCapture(state.pointerId);
        } catch {
          // Ignore if pointer capture is unavailable
        }
      }
    }

    if (state.isScrubbing) {
      updateScrubFromClientX(e.clientX);
    }
  };

  const finishScrub = (commitNavigation: boolean) => {
    const state = dragStateRef.current;
    if (state.holdTimer) {
      clearTimeout(state.holdTimer);
      state.holdTimer = null;
    }

    if (state.isScrubbing) {
      if (commitNavigation && scrubIndex !== null) {
        justScrubbedRef.current = true;
        setTimeout(() => {
          justScrubbedRef.current = false;
        }, 60);
        if (deviceTier !== 'low') {
          const targetW = Math.max(60, state.itemW + (deviceTier === 'high' ? 4 : 2));
          const snapX = scrubIndex * state.itemW + (state.itemW - targetW) / 2;
          scrubX.set(snapX);
        }
        const targetPath = items[scrubIndex]?.path;
        if (targetPath && targetPath !== pathname) {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try {
              navigator.vibrate(10);
            } catch {
              // Ignore vibration restrictions
            }
          }
          // Settle active pill directly at the released tab without flying from the previous tab
          setSkipNextLayoutAnim(true);
          setPendingPath(targetPath);
          startTransition(() => {
            navigate(targetPath);
          });
          setTimeout(() => setSkipNextLayoutAnim(false), 120);
        }
      }
      try {
        if (navRef.current?.hasPointerCapture(state.pointerId)) {
          navRef.current.releasePointerCapture(state.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }

    state.active = false;
    state.isScrubbing = false;
    lastScrubIdxRef.current = null;
    setScrubIndex(null);
  };

  return (
    <motion.nav
      ref={navRef}
      className="bottom-nav"
      aria-label="Mobile Navigation"
      animate={deviceTier === 'high' ? { scale: scrubIndex !== null ? 1.025 : 1 } : undefined}
      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
      style={{ touchAction: scrubIndex !== null ? 'none' : 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => finishScrub(true)}
      onPointerCancel={() => finishScrub(false)}
    >
      {/* Inner Clipped Glass Shell (keeps backdrop blur, sheen, and directional bezel clipped while droplet pops freely) */}
      <div className="bottom-nav-glass-shell" aria-hidden="true" />

      {/* Tier-Aware Liquid Glass Scrubbing Droplet */}
      <AnimatePresence>
        {scrubIndex !== null && deviceTier !== 'low' && (
          <motion.div
            aria-hidden="true"
            className="bottom-nav-droplet-glass"
            initial={{ opacity: 0, scale: 0.94, y: 0 }}
            animate={{
              opacity: 1,
              scale: deviceTier === 'high' ? 1.14 : 1.06,
              y: deviceTier === 'high' ? -1.5 : 0,
            }}
            exit={{
              opacity: 0,
              scale: 1,
              y: 0,
              transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
            }}
            transition={{ type: 'spring', stiffness: 480, damping: 28 }}
            style={{
              position: 'absolute',
              top: deviceTier === 'high' ? '-2px' : '0px',
              bottom: deviceTier === 'high' ? '-2px' : '0px',
              left: 0,
              width: `${lensWidth}px`,
              x: smoothScrubX,
              scaleX: deviceTier === 'high' ? scrubStretchX : 1,
              borderRadius: '30px',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        )}
      </AnimatePresence>
      {scrubIndex !== null && deviceTier === 'low' && (
        <div
          aria-hidden="true"
          className="bottom-nav-droplet-glass"
          style={{
            position: 'absolute',
            top: '2px',
            bottom: '2px',
            left: `${Math.max(2, scrubIndex * dragStateRef.current.itemW + 2)}px`,
            width: `${Math.max(56, dragStateRef.current.itemW - 4)}px`,
            borderRadius: '26px',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      {items.map(({ label, icon: Icon, path, badge }, idx) => {
        const active = (pendingPath ?? pathname) === path;
        const highlighted = scrubIndex !== null ? scrubIndex === idx : active;
        return (
          <motion.button
            key={path}
            type="button"
            className={`nav-item ${active ? 'active' : ''}`}
            onClick={() => {
              if (justScrubbedRef.current) return;
              navigate(path);
            }}
            aria-label={label}
            title={label}
            aria-current={active ? 'page' : undefined}
            whileTap={deviceTier === 'low' ? undefined : { scale: 0.9 }}
            animate={
              deviceTier === 'low'
                ? undefined
                : {
                    opacity: scrubIndex !== null && !highlighted ? 0.68 : 1,
                    scale: scrubIndex !== null && highlighted ? 1.04 : 1,
                  }
            }
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            style={{
              minWidth: '44px',
              minHeight: '46px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              borderRadius: '24px',
              padding: '5px 4px',
            }}
          >
            {active && scrubIndex === null && (
              skipNextLayoutAnim ? (
                <div
                  style={{
                    position: 'absolute',
                    inset: '1px',
                    borderRadius: '24px',
                    background: 'var(--liquid-pill-bg, var(--primary-light))',
                    border: '1px solid var(--liquid-pill-border, rgba(16, 185, 129, 0.24))',
                    boxShadow: 'var(--liquid-pill-shadow)',
                    zIndex: 0,
                  }}
                />
              ) : (
                <motion.div
                  layoutId="activeBottomNavBg"
                  style={{
                    position: 'absolute',
                    inset: '1px',
                    borderRadius: '24px',
                    background: 'var(--liquid-pill-bg, var(--primary-light))',
                    border: '1px solid var(--liquid-pill-border, rgba(16, 185, 129, 0.24))',
                    boxShadow: 'var(--liquid-pill-shadow)',
                    zIndex: 0,
                  }}
                  transition={
                  deviceTier === 'low'
                    ? { duration: 0.08 }
                    : { type: 'spring', stiffness: 500, damping: 34, mass: 0.7 }
                }
                />
              )
            )}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '2px 8px',
              }}
            >
              <Icon
                size={21}
                strokeWidth={highlighted ? 2.4 : 1.9}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  color: highlighted ? 'var(--primary)' : 'inherit',
                  filter: highlighted ? 'drop-shadow(0 2px 6px rgba(0, 135, 90, 0.26))' : 'none',
                  transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s ease, filter 0.2s ease',
                  transform: highlighted ? 'scale(1.12)' : 'scale(1)',
                }}
              />
              {badge !== undefined && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '0px',
                    minWidth: '16px',
                    height: '16px',
                    borderRadius: '999px',
                    background: '#ef4444',
                    color: '#fff',
                    fontSize: '9px',
                    fontWeight: '900',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    zIndex: 2,
                    border: '1.5px solid var(--surface)',
                    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.35)',
                  }}
                >
                  {badge}
                </span>
              )}
            </div>
          </motion.button>
        );
      })}
    </motion.nav>
  );
}
