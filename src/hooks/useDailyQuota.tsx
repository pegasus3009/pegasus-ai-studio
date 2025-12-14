import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { toast } from "sonner";

export const useDailyQuota = () => {
  const { user } = useAuth();
  const [usage, setUsage] = useState<number>(0);
  const [extraQuota, setExtraQuota] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const dailyLimit = 5;

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    fetchUsage();
  }, [user]);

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

  const remaining = Math.max(0, dailyLimit - usage) + extraQuota;
  const hasQuota = remaining > 0;

  const checkQuotaAndNotify = (language: string = 'vi'): boolean => {
    if (!hasQuota) {
      toast.error(
        language === 'vi' 
          ? '📅 Bạn đã hết lượt miễn phí hôm nay (5 ảnh/ngày). Mua credits để tiếp tục hoặc quay lại ngày mai!' 
          : '📅 You have used all free turns today (5 images/day). Buy credits to continue or come back tomorrow!',
        {
          duration: 6000,
          action: {
            label: language === 'vi' ? 'Nạp Credits' : 'Buy Credits',
            onClick: () => window.location.href = '/top-up'
          }
        }
      );
      return false;
    }
    return true;
  };

  return {
    usage,
    remaining,
    dailyLimit,
    extraQuota,
    hasQuota,
    loading,
    refetch: fetchUsage,
    checkQuotaAndNotify
  };
};
