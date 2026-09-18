import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useGeolocation } from "./useGeolocation";

interface NavigationSetting {
  id: string;
  menu_key: string;
  label_vi: string;
  label_en: string;
  icon: string;
  route: string;
  is_enabled: boolean;
  display_order: number;
  target_countries: string[] | null;
}

export const useNavigationSettings = () => {
  const [settings, setSettings] = useState<NavigationSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const geolocation = useGeolocation();
  const { country, loading: geoLoading } = geolocation;

  useEffect(() => {
    fetchSettings();

    // Subscribe to realtime changes
    const channel = supabase
      .channel(`navigation_settings_changes-${Math.random().toString(36).slice(2)}`)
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

  // Filter settings based on user's country
  const filteredSettings = settings.filter((setting) => {
    // If still loading geolocation or no target countries specified, show setting
    if (geoLoading || !setting.target_countries || setting.target_countries.length === 0) {
      return true;
    }

    // If user country is detected and setting has target countries, check if it matches
    if (country && setting.target_countries) {
      return setting.target_countries.includes(country);
    }

    // Default to showing setting if country detection failed
    return true;
  });

  return { settings: filteredSettings, loading: loading || geoLoading };
};
