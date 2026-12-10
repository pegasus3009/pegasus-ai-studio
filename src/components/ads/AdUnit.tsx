import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { isPiBrowser } from '@/lib/pi';

interface AdUnitProps {
  position: 'header' | 'footer' | 'sidebar_left' | 'sidebar_right' | 'in_content' | 'between_results' | 'popup' | 'sticky_bottom';
  className?: string;
}

interface AdData {
  id: string;
  name: string;
  network: string;
  ad_slot_id: string | null;
  ad_code: string | null;
  width: number | null;
  height: number | null;
  is_responsive: boolean;
}

declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

const AdUnitInner = ({ position, className = '' }: AdUnitProps) => {
  const [adData, setAdData] = useState<AdData | null>(null);
  const [excludedRoutes, setExcludedRoutes] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isExcluded, setIsExcluded] = useState(false);
  const adRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const location = useLocation();

  // Fetch excluded routes from database
  useEffect(() => {
    const fetchExcludedRoutes = async () => {
      const { data } = await supabase
        .from('ad_excluded_routes')
        .select('route')
        .eq('is_active', true);
      
      if (data) {
        setExcludedRoutes(data.map(r => r.route));
      }
    };
    fetchExcludedRoutes();
  }, []);

  // Check if current route is excluded
  useEffect(() => {
    const excluded = excludedRoutes.some(route => 
      location.pathname.toLowerCase().startsWith(route.toLowerCase())
    );
    setIsExcluded(excluded);
  }, [location.pathname, excludedRoutes]);

  useEffect(() => {
    const fetchAdUnit = async () => {
      const { data } = await supabase
        .from('ad_units')
        .select('id, name, network, ad_slot_id, ad_code, width, height, is_responsive')
        .eq('position', position)
        .eq('is_enabled', true)
        .order('display_order', { ascending: true })
        .limit(1)
        .single();

      if (data) {
        setAdData(data);
      }
    };

    fetchAdUnit();
  }, [position]);

  useEffect(() => {
    if (!adData || isLoaded) return;

    const trackImpression = async () => {
      await supabase.rpc('increment_ad_impression', {
        _ad_unit_id: adData.id,
        _user_id: user?.id || null,
        _page_url: window.location.pathname,
        _country: null,
        _device_type: /mobile/i.test(navigator.userAgent) ? 'mobile' : 'desktop'
      });
    };

    if (adData.network === 'google_adsense' && adData.ad_slot_id) {
      // Load Google AdSense
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        trackImpression();
        setIsLoaded(true);
      } catch (error) {
        console.error('AdSense error:', error);
      }
    } else if (adData.ad_code) {
      // Custom ad code - inject directly
      if (adRef.current) {
        adRef.current.innerHTML = adData.ad_code;
        trackImpression();
        setIsLoaded(true);
      }
    }
  }, [adData, isLoaded, user?.id]);

  if (!adData || isExcluded) return null;

  const getPositionStyles = () => {
    switch (position) {
      case 'header':
        return 'w-full max-w-[728px] h-[90px] mx-auto';
      case 'footer':
        return 'w-full max-w-[728px] h-[90px] mx-auto';
      case 'sidebar_left':
      case 'sidebar_right':
        return 'w-[300px] h-[250px]';
      case 'in_content':
      case 'between_results':
        return 'w-full max-w-[336px] h-[280px] mx-auto';
      case 'sticky_bottom':
        return 'w-full h-[50px] fixed bottom-0 left-0 right-0 z-50';
      case 'popup':
        return 'w-[300px] h-[250px]';
      default:
        return '';
    }
  };

  if (adData.network === 'google_adsense' && adData.ad_slot_id) {
    return (
      <div 
        className={`ad-container overflow-hidden ${getPositionStyles()} ${className}`}
        data-ad-position={position}
      >
        <ins
          className="adsbygoogle"
          style={{ 
            display: 'block',
            width: adData.is_responsive ? '100%' : `${adData.width}px`,
            height: adData.is_responsive ? 'auto' : `${adData.height}px`
          }}
          data-ad-client="ca-pub-5798221931387116"
          data-ad-slot={adData.ad_slot_id}
          data-ad-format={adData.is_responsive ? 'auto' : undefined}
          data-full-width-responsive={adData.is_responsive ? 'true' : undefined}
        />
      </div>
    );
  }

  return (
    <div 
      ref={adRef}
      className={`ad-container overflow-hidden ${getPositionStyles()} ${className}`}
      data-ad-position={position}
    />
  );
};

/** Không hiển thị quảng cáo bên thứ ba trong Pi Browser. */
export const AdUnit = (props: AdUnitProps) => (isPiBrowser() ? null : <AdUnitInner {...props} />);
