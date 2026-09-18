import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

interface CreditBalance {
  total_credits: number;
  used_credits: number;
  available_credits: number;
}

export const useCredits = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [credits, setCredits] = useState<CreditBalance>({
    total_credits: 0,
    used_credits: 0,
    available_credits: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setCredits({ total_credits: 0, used_credits: 0, available_credits: 0 });
      setLoading(false);
      return;
    }

    fetchCredits();

    // Set up realtime subscription for credit updates (unique channel per hook instance
    // so multiple components mounting this hook never reuse a subscribed channel)
    const channel = supabase
      .channel(`credit-changes-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_credits',
          filter: `user_id=eq.${user.id}`
        },
        () => {
          fetchCredits();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchCredits = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_credits')
        .select('total_credits, used_credits')
        .eq('user_id', user.id)
        .single();

      if (error) {
        console.error('Error fetching credits:', error);
        // If user doesn't have credit record yet, initialize with welcome credits via edge function
        if (error.code === 'PGRST116') {
          const { error: initError } = await supabase.functions.invoke('initialize-welcome-credits');
          if (initError) {
            console.error('Error initializing welcome credits:', initError);
          } else {
            fetchCredits(); // Refetch after creating
            return;
          }
        }
        setCredits({ total_credits: 0, used_credits: 0, available_credits: 0 });
      } else if (data) {
        setCredits({
          total_credits: data.total_credits,
          used_credits: data.used_credits,
          available_credits: data.total_credits - data.used_credits
        });
      }
    } catch (error) {
      console.error('Error fetching credits:', error);
      setCredits({ total_credits: 0, used_credits: 0, available_credits: 0 });
    }
    setLoading(false);
  };

  const hasCredits = credits.available_credits > 0;

  const checkCreditsAndRedirect = (showToast: boolean = true) => {
    if (credits.available_credits <= 0) {
      if (showToast) {
        toast.error('💳 Bạn đã hết credits. Vui lòng nạp thêm để tiếp tục!', {
          duration: 6000,
          action: {
            label: 'Nạp Credits',
            onClick: () => navigate('/top-up')
          }
        });
      }
      return false;
    }
    return true;
  };

  return {
    credits,
    loading,
    hasCredits,
    refetch: fetchCredits,
    checkCreditsAndRedirect
  };
};
