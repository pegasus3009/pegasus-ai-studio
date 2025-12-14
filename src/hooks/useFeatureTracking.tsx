import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

const featureRouteMap: Record<string, string> = {
  '/studio': 'Studio',
  '/trends': 'Trends',
  '/restoration': 'Restoration',
  '/my-styles': 'My Styles',
  '/history': 'History',
  '/top-up': 'Top Up',
  '/profile': 'Profile',
  '/referral': 'Referral',
};

export function useFeatureTracking() {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!user) return;

    const featureName = featureRouteMap[location.pathname];
    if (!featureName) return;

    const trackFeature = async () => {
      try {
        // Check if feature usage exists
        const { data: existing } = await supabase
          .from('user_feature_usage')
          .select('id, usage_count')
          .eq('user_id', user.id)
          .eq('feature_name', featureName)
          .maybeSingle();

        if (existing) {
          // Update usage count
          await supabase
            .from('user_feature_usage')
            .update({
              usage_count: existing.usage_count + 1,
              last_used_at: new Date().toISOString()
            })
            .eq('id', existing.id);
        } else {
          // Insert new record
          await supabase
            .from('user_feature_usage')
            .insert({
              user_id: user.id,
              feature_name: featureName,
              usage_count: 1
            });
        }
      } catch (error) {
        console.error('Feature tracking error:', error);
      }
    };

    // Debounce tracking to avoid duplicate calls
    const timeoutId = setTimeout(trackFeature, 1000);
    return () => clearTimeout(timeoutId);
  }, [user, location.pathname]);
}
