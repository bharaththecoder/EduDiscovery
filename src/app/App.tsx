import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { useAuth } from '@/contexts/AuthContext';
import Layout from '@/components/layout/Layout';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import ErrorBoundary from '@/components/ErrorBoundary';
import {
  applyDeviceTierAttribute,
  applyFpsTargetAttribute,
  detectDisplayRefreshRate,
  useDetectedRefreshRate,
} from '@/utils/deviceTier';

// Resilient lazy loader that retries cleanly if Vite HMR or browser chunk cache fails
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const key = 'edudiscovery_chunk_retry';
    try {
      const component = await factory();
      sessionStorage.removeItem(key);
      return component;
    } catch (error: any) {
      const isDynamicImportError =
        error?.message?.includes('Failed to fetch dynamically imported module') ||
        error?.message?.includes('Importing a module script failed') ||
        error?.name === 'TypeError';

      const hasRetried = sessionStorage.getItem(key);
      if (isDynamicImportError && !hasRetried) {
        sessionStorage.setItem(key, 'true');
        window.location.reload();
        return new Promise(() => {});
      }
      throw error;
    }
  });
}

const LandingPage = lazyWithRetry(() => import('@/pages/LandingPage'));
const HomePage = lazyWithRetry(() => import('@/pages/HomePage'));
const SearchPage = lazyWithRetry(() => import('@/pages/SearchPage'));
const ComparePage = lazyWithRetry(() => import('@/pages/ComparePage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('@/pages/PrivacyPolicyPage'));
const TermsOfServicePage = lazyWithRetry(() => import('@/pages/TermsOfServicePage'));
const UniversityDetailPage = lazyWithRetry(() => import('@/pages/UniversityDetailPage'));
const ProfilePage = lazyWithRetry(() => import('@/pages/ProfilePage'));
const QuizPage = lazyWithRetry(() => import('@/pages/QuizPage'));
const QuizResultPage = lazyWithRetry(() => import('@/pages/QuizResultPage'));
const AdminSeedPage = lazyWithRetry(() => import('@/pages/AdminSeedPage'));
const NotFoundPage = lazyWithRetry(() => import('@/pages/NotFoundPage'));
const WishlistPage = lazyWithRetry(() => import('@/pages/WishlistPage'));
const WebOptionsPage = lazyWithRetry(() => import('@/pages/WebOptionsPage'));

const LegacyCollegeRedirect = () => {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={id ? `/university/${encodeURIComponent(id)}` : '/search'} replace />;
};

const RequireAuth = () => {
  const { currentUser, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!currentUser) return <Navigate to="/" replace />;

  return <Outlet />;
};

const LoadingScreen = () => (
  <div style={{
    position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg)', gap: '16px', zIndex: 9999,
  }}>
    <div style={{
      width: '40px', height: '40px', border: '3px solid var(--primary-light)',
      borderTopColor: 'var(--primary)', borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    }} />
    <p style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-muted)', margin: 0 }}>
      Initializing EduDiscovery...
    </p>
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

function App() {
  const { currentUser } = useAuth();
  const detectedHz = useDetectedRefreshRate();
  const motionTransition =
    detectedHz >= 120
      ? { type: 'spring' as const, stiffness: 520, damping: 32, mass: 0.7 }
      : detectedHz >= 90
        ? { type: 'spring' as const, stiffness: 460, damping: 30, mass: 0.75 }
        : { type: 'spring' as const, stiffness: 400, damping: 28, mass: 0.8 };

  useEffect(() => {
    applyDeviceTierAttribute();
    applyFpsTargetAttribute();
    detectDisplayRefreshRate();
    // Preload core navigation chunks during browser idle time so initial data fetches aren't starved
    const preloadChunks = () => {
      import('@/pages/HomePage');
      import('@/pages/SearchPage');
      import('@/pages/WebOptionsPage');
      import('@/pages/ComparePage');
      import('@/pages/WishlistPage');
      import('@/pages/ProfilePage');
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void });
    if (typeof ric.requestIdleCallback === 'function') {
      const idleId = ric.requestIdleCallback(preloadChunks, { timeout: 3000 });
      return () => ric.cancelIdleCallback?.(idleId);
    }
    const timer = setTimeout(preloadChunks, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    CapApp.addListener('backButton', ({ canGoBack }) => {
      const path = window.location.pathname;
      if (canGoBack && path !== '/' && path !== '/home') {
        window.history.back();
      } else if (path !== '/' && path !== '/home') {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    }).then((handle) => {
      listenerHandle = handle;
    });

    return () => {
      listenerHandle?.remove();
    };
  }, []);

  return (
    <MotionConfig transition={motionTransition} reducedMotion="user">
    <ErrorBoundary>
      <BrowserRouter>
        <AnalyticsTracker />

        <div className="app-container" style={{ position: 'relative', zIndex: 1 }}>
          <Suspense fallback={<LoadingScreen />}>
            <Routes>
              {/* Public */}
              <Route path="/" element={currentUser ? <Navigate to="/home" replace /> : <LandingPage />} />

              {/* Unified In-App Layout for identical, smooth transitions */}
              <Route element={<Layout />}>
                {/* Public Guest Discovery: Search, University Details, and College Comparison are accessible without login */}
                <Route path="/search" element={<SearchPage />} />
                <Route path="/university/:id" element={<UniversityDetailPage />} />
                <Route path="/college/:id" element={<LegacyCollegeRedirect />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsOfServicePage />} />

                {/* Protected Routes: Require authentication for personalized dashboard & counseling tools */}
                <Route element={<RequireAuth />}>
                  <Route path="/home" element={<HomePage />} />
                  <Route path="/quiz" element={<QuizPage />} />
                  <Route path="/quiz-results" element={<QuizResultPage />} />
                  <Route path="/web-options" element={<WebOptionsPage />} />
                  <Route path="/predictor" element={<Navigate to="/web-options" replace />} />
                  <Route path="/wishlist" element={<WishlistPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/admin/seed-colleges" element={<AdminSeedPage />} />
                </Route>
              </Route>

              {/* 404 Fallback */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </div>
      </BrowserRouter>
    </ErrorBoundary>
    </MotionConfig>
  );
}

export default App;
