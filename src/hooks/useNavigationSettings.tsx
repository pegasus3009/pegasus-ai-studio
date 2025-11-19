import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface NavigationSetting {
  id: string;
  menu_key: string;
  label_vi: string;
  label_en: string;
  icon: string;
  route: string;
  is_enabled: boolean;
  display_order: number;
}

export const useNavigationSettings = () => {
  const [settings, setSettings] = useState<NavigationSetting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettings();

    // Subscribe to realtime changes
    const channel = supabase
      .channel('navigation_settings_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'navigation_settings'
        },
        () => {
          fetchSettings();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("navigation_settings")
        .select("*")
        .eq("is_enabled", true)
        .order("display_order");

      if (error) throw error;
      setSettings(data || []);
    } catch (error) {
      console.error("Error fetching navigation settings:", error);
    } finally {
      setLoading(false);
    }
  };

  return { settings, loading };
};
