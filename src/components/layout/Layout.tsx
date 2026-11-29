import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import Navbar from './Navbar';
import BottomNav from './BottomNav';
import AppUpdateBanner from './AppUpdateBanner';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useDeviceTier } from '@/utils/deviceTier';

export default function Layout() {
  const location = useLocation();
  const [isNavigating, setIsNavigating] = useState(false);
  const deviceTier = useDeviceTier();



  // Route Change Progress Bar & Scroll Restoration
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    setIsNavigating(true);
    const timer = setTimeout(() => setIsNavigating(false), 500);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  // Auto-hide browser scrollbar until user scrolls
  useEffect(() => {
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const handleScroll = () => {
      document.documentElement.classList.add('is-scrolling');
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        document.documentElement.classList.remove('is-scrolling');
      }, 900);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimer) clearTimeout(scrollTimer);
      document.documentElement.classList.remove('is-scrolling');
    };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', position: 'relative' }}>
      {/* Feature 4: Top Loading Progress Bar (GPU scaleX, zero layout thrash) */}
      {isNavigating && (
        <motion.div
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ 
            scaleX: [0, 0.7, 1],
            opacity: [1, 1, 0]
          }}
          transition={{
            duration: 0.45,
            times: [0, 0.7, 1],
            ease: 'easeInOut'
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            transformOrigin: 'left center',
            height: '3px',
            background: 'linear-gradient(90deg, var(--accent) 0%, #059669 50%, var(--primary) 100%)',
            willChange: 'transform, opacity',
            zIndex: 99999,
            pointerEvents: 'none',
          }}
        />
      )}



      <Navbar />
      <main
        style={{
          flex: 1,
          width: '100%',
          /* Reserve space for the fixed bottom nav on mobile */
          paddingBottom: 'var(--bottom-nav-clearance, 80px)',
          position: 'relative',
          zIndex: 1,
        }}
        className="main-scroll-area"
      >
        <motion.div
          key={location.pathname}
          initial={
            deviceTier === 'low'
              ? { opacity: 0 }
              : { opacity: 0, y: deviceTier === 'medium' ? 3 : 4 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={
            deviceTier === 'low'
              ? { duration: 0.08, ease: 'easeOut' }
              : deviceTier === 'medium'
                ? { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0.36, ease: [0.16, 1, 0.3, 1] }
          }
          style={{ width: '100%', minHeight: '100%', display: 'flex', flexDirection: 'column' }}
        >
          <ErrorBoundary fallbackTitle="View Recovery">
            <Outlet />
          </ErrorBoundary>
        </motion.div>
      </main>
      <BottomNav />
      <AppUpdateBanner />
    </div>
  );
}
