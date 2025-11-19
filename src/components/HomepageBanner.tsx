import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { X, Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { useGeolocation } from '@/hooks/useGeolocation';

interface Banner {
  id: string;
  title: string;
  content: string;
  type: string;
  priority: number;
  link_url: string | null;
  link_text: string | null;
  target_countries: string[] | null;
}

export const HomepageBanner = () => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [dismissedBanners, setDismissedBanners] = useState<string[]>([]);
  const { country, loading: geoLoading } = useGeolocation();

  useEffect(() => {
    // Load dismissed banners from localStorage
    const dismissed = localStorage.getItem('dismissed_banners');
    if (dismissed) {
      setDismissedBanners(JSON.parse(dismissed));
    }

    fetchBanners();

    // Subscribe to realtime updates
    const channel = supabase
      .channel('banners-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'banners',
        },
        () => {
          fetchBanners();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchBanners = async () => {
    const { data, error } = await supabase
      .from('banners')
      .select('*')
      .eq('is_active', true)
      .lte('start_date', new Date().toISOString())
      .or(`end_date.is.null,end_date.gte.${new Date().toISOString()}`)
      .order('priority', { ascending: false });

    if (error) {
      console.error('Error fetching banners:', error);
      return;
    }

    setBanners(data || []);
  };

  const handleDismiss = (bannerId: string) => {
    const newDismissed = [...dismissedBanners, bannerId];
    setDismissedBanners(newDismissed);
    localStorage.setItem('dismissed_banners', JSON.stringify(newDismissed));
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'warning':
        return <AlertTriangle className="h-4 w-4" />;
      case 'success':
        return <CheckCircle className="h-4 w-4" />;
      case 'error':
        return <XCircle className="h-4 w-4" />;
      default:
        return <Info className="h-4 w-4" />;
    }
  };

  const getAlertVariant = (type: string) => {
    switch (type) {
      case 'warning':
        return 'default';
      case 'error':
        return 'destructive';
      default:
        return 'default';
    }
  };

  // Filter banners based on user's country
  const visibleBanners = banners.filter((banner) => {
    // Check if banner is dismissed
    if (dismissedBanners.includes(banner.id)) return false;

    // If still loading geolocation or no target countries specified, show banner
    if (geoLoading || !banner.target_countries || banner.target_countries.length === 0) {
      return true;
    }

    // If user country is detected and banner has target countries, check if it matches
    if (country && banner.target_countries) {
      return banner.target_countries.includes(country);
    }

    // Default to showing banner if country detection failed
    return true;
  });

  if (visibleBanners.length === 0) return null;

  return (
    <div className="space-y-3 mb-6">
      {visibleBanners.map((banner) => (
        <Alert key={banner.id} variant={getAlertVariant(banner.type)} className="relative">
          <div className="flex items-start gap-3">
            {getIcon(banner.type)}
            <div className="flex-1">
              <AlertTitle className="mb-1">{banner.title}</AlertTitle>
              <AlertDescription className="text-sm">
                {banner.content}
                {banner.link_url && banner.link_text && (
                  <Button
                    variant="link"
                    size="sm"
                    className="ml-2 h-auto p-0"
                    asChild
                  >
                    <a
                      href={banner.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {banner.link_text} →
                    </a>
                  </Button>
                )}
              </AlertDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 absolute top-2 right-2"
              onClick={() => handleDismiss(banner.id)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </Alert>
      ))}
    </div>
  );
};
