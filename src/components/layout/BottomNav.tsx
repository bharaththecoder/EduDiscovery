import React, { useRef, useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Search, ListOrdered, Scale, Heart } from 'lucide-react';
import { motion, useMotionValue, useSpring, useVelocity, useTransform, AnimatePresence } from 'framer-motion';
import { useWishlist } from '@/contexts/WishlistContext';
import { useDeviceTier } from '@/utils/deviceTier';

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { wishlist } = useWishlist();
  const deviceTier = useDeviceTier();
  const pathname = location.pathname;

  const navRef = useRef<HTMLElement>(null);
  const justScrubbedRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    isScrubbing: boolean;
    startX: number;
    startY: number;
    pointerId: number;
    holdTimer: ReturnType<typeof setTimeout> | null;
  }>({
    active: false,
    isScrubbing: false,
    startX: 0,
    startY: 0,
    pointerId: -1,
    holdTimer: null,
  });

  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [skipNextLayoutAnim, setSkipNextLayoutAnim] = useState(false);
  const scrubX = useMotionValue(0);
  const smoothScrubX = useSpring(scrubX, { stiffness: 580, damping: 36, mass: 0.55 });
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
    return () => {
      if (dragStateRef.current.holdTimer) {
        clearTimeout(dragStateRef.current.holdTimer);
      }
    };
  }, []);

  const updateScrubFromClientX = (clientX: number) => {
    const nav = navRef.current;
    if (!nav) return;
    const rect = nav.getBoundingClientRect();
    if (rect.width <= 0) return;

    const itemW = rect.width / items.length;
    const clampedRelX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    const idx = Math.min(items.length - 1, Math.max(0, Math.floor(clampedRelX / itemW)));

    const targetW = Math.max(66, itemW + 6);
    const minX = 2;
    const maxX = rect.width - targetW - 2;
    const rawX = clientX - rect.left - targetW / 2;

    // Rubber-band edge resistance when dragging beyond bar edges
    let elasticX = rawX;
    if (rawX < minX) {
      elasticX = minX + (rawX - minX) * 0.25;
    } else if (rawX > maxX) {
      elasticX = maxX + (rawX - maxX) * 0.25;
    }

    setLensWidth(targetW);
    scrubX.set(elasticX);
    setScrubIndex(idx);

    if (nav.scrollWidth > nav.clientWidth) {
      const targetBtn = nav.querySelectorAll<HTMLButtonElement>('button.nav-item')[idx];
      targetBtn?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const state = dragStateRef.current;
    if (state.holdTimer) clearTimeout(state.holdTimer);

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
    }, 140);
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
      if (Math.abs(dx) > 6) {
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
        const targetPath = items[scrubIndex]?.path;
        if (targetPath && targetPath !== pathname) {
          // Settle active pill directly at the released tab without flying from the previous tab
          setSkipNextLayoutAnim(true);
          navigate(targetPath);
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
    setScrubIndex(null);
  };

  return (
    <motion.nav
      ref={navRef}
      className="bottom-nav"
      aria-label="Mobile Navigation"
      animate={{ scale: scrubIndex !== null ? 1.02 : 1 }}
      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => finishScrub(true)}
      onPointerCancel={() => finishScrub(false)}
    >
      {/* Inner Clipped Glass Shell (keeps backdrop blur, sheen, and directional bezel clipped while droplet pops freely) */}
      <div className="bottom-nav-glass-shell" aria-hidden="true" />

      {/* Unclipped Magnified Liquid Glass Scrubbing Droplet */}
      <AnimatePresence>
        {scrubIndex !== null && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1.24 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 480, damping: 28 }}
            style={{
              position: 'absolute',
              top: deviceTier === 'high' ? '-4px' : '2px',
              bottom: deviceTier === 'high' ? '-4px' : '2px',
              left: 0,
              width: `${lensWidth}px`,
              x: smoothScrubX,
              scaleX: deviceTier === 'high' ? scrubStretchX : 1,
              borderRadius: '30px',
              background: 'var(--liquid-pill-bg, var(--primary-light))',
              border: '1px solid var(--liquid-pill-border, rgba(16, 185, 129, 0.44))',
              boxShadow: 'var(--liquid-pill-shadow), 0 10px 28px -2px rgba(16, 185, 129, 0.38)',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        )}
      </AnimatePresence>

      {items.map(({ label, icon: Icon, path, badge }, idx) => {
        const active = pathname === path;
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
            aria-current={active ? 'page' : undefined}
            whileTap={{ scale: 0.9 }}
            animate={{
              opacity: scrubIndex !== null && !highlighted ? 0.68 : 1,
              scale: scrubIndex !== null && highlighted ? 1.04 : 1,
            }}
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
                size={19}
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
            <span
              style={{
                position: 'relative',
                zIndex: 1,
                fontSize: '10px',
                fontWeight: highlighted ? '750' : '600',
                color: highlighted ? 'var(--primary)' : 'inherit',
                letterSpacing: '-0.01em',
                lineHeight: 1.15,
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </span>
          </motion.button>
        );
      })}
    </motion.nav>
  );
}
