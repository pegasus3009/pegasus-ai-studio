import { useState, useEffect } from 'react';

interface GeolocationData {
  country: string | null;
  loading: boolean;
  error: string | null;
}

export const useGeolocation = (): GeolocationData => {
  const [country, setCountry] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check if we have cached data
    const cachedCountry = localStorage.getItem('user_country');
    const cacheTimestamp = localStorage.getItem('user_country_timestamp');
    
    // Use cache if it's less than 24 hours old
    if (cachedCountry && cacheTimestamp) {
      const cacheAge = Date.now() - parseInt(cacheTimestamp);
      if (cacheAge < 24 * 60 * 60 * 1000) {
        setCountry(cachedCountry);
        setLoading(false);
        return;
      }
    }

    // Fetch geolocation data
    const fetchGeolocation = async () => {
      try {
        const response = await fetch('https://ipapi.co/json/');
        if (!response.ok) throw new Error('Failed to fetch geolocation');
        
        const data = await response.json();
        const userCountry = data.country_code || null;
        
        // Cache the result
        if (userCountry) {
          localStorage.setItem('user_country', userCountry);
          localStorage.setItem('user_country_timestamp', Date.now().toString());
        }
        
        setCountry(userCountry);
        setError(null);
      } catch (err) {
        console.error('Geolocation error:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        // Default to null country on error
        setCountry(null);
      } finally {
        setLoading(false);
      }
    };

    fetchGeolocation();
  }, []);

  return { country, loading, error };
};
