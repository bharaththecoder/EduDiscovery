import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { analytics } from '@/services/firebase';
import { logEvent } from 'firebase/analytics';
import { useAuth } from '@/contexts/AuthContext';
import { trackActivityField } from '@/services/activityTracker';

export default function AnalyticsTracker() {
  const location = useLocation();
  const { currentUser } = useAuth();

  useEffect(() => {
    if (analytics) {
      logEvent(analytics, 'page_view', {
        page_path: location.pathname,
        page_search: location.search,
      });
    }
    if (currentUser?.id) {
      void trackActivityField(currentUser.id, 'pageVisits', {
        path: location.pathname,
        search: location.search || '',
      }, 30);
    }
  }, [location.pathname, location.search, currentUser?.id]);

  return null;
}
