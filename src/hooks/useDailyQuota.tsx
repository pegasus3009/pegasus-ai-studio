import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { useSubscription } from "./useSubscription";

export const useDailyQuota = () => {
  const { user } = useAuth();
  const { isPremium } = useSubscription();
  const [usage, setUsage] = useState<number>(0);
  const [extraQuota, setExtraQuota] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const dailyLimit = 5;

  useEffect(() => {
    if (!user || isPremium) {
      setLoading(false);
      return;
    }

    fetchUsage();
  }, [user, isPremium]);

  const fetchUsage = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .rpc('get_daily_usage', { _user_id: user.id });

      if (error) {
        console.error('Error fetching daily usage:', error);
        setUsage(0);
      } else {
        setUsage(data || 0);
      }

      // Fetch extra quota
      const { data: dailyUsageData } = await supabase
        .from('daily_usage')
        .select('extra_quota')
        .eq('user_id', user.id)
        .eq('usage_date', new Date().toISOString().split('T')[0])
        .single();

      setExtraQuota(dailyUsageData?.extra_quota || 0);
    } catch (error) {
      console.error('Error fetching daily usage:', error);
      setUsage(0);
      setExtraQuota(0);
    }
    setLoading(false);
  };

  const remaining = isPremium ? null : Math.max(0, dailyLimit - usage) + extraQuota;
  const hasQuota = isPremium || remaining! > 0;

  return {
    usage,
    remaining,
    dailyLimit,
    extraQuota,
    hasQuota,
    isPremium,
    loading,
    refetch: fetchUsage
  };
};
