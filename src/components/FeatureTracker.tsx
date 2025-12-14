import { useFeatureTracking } from '@/hooks/useFeatureTracking';

export function FeatureTracker() {
  useFeatureTracking();
  return null;
}
