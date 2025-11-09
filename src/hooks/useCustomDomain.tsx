import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

interface CustomDomainSetting {
  domain: string;
  enabled: boolean;
}

export function useCustomDomain() {
  const [customDomain, setCustomDomain] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCustomDomain();
  }, []);

  const fetchCustomDomain = async () => {
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "custom_domain")
        .single();

      if (error) throw error;

      const setting = data?.setting_value as unknown as CustomDomainSetting;
      
      if (setting?.enabled && setting?.domain) {
        // Ensure domain has protocol
        const domain = setting.domain.startsWith("http") 
          ? setting.domain 
          : `https://${setting.domain}`;
        setCustomDomain(domain);
      } else {
        setCustomDomain(window.location.origin);
      }
    } catch (error) {
      console.error("Error fetching custom domain:", error);
      setCustomDomain(window.location.origin);
    } finally {
      setLoading(false);
    }
  };

  return { domain: customDomain, loading };
}
