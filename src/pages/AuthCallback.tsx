import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const AuthCallback = () => {
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    const sub = supabase.auth.onAuthStateChange((event, session) => {
      console.log('[AuthCallback] event:', event, 'user:', session?.user?.id);
      if (event === 'SIGNED_IN' && session) {
        toast.success('Đăng nhập thành công!');
        navigate('/');
      }
    });

    // Also try to resolve immediately if session already exists
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        console.log('[AuthCallback] session ready, redirecting');
        navigate('/');
      }
    });

    // Safety: after 5s, go home even if no event (Supabase may have finished silently)
    const safety = setTimeout(() => navigate('/'), 5000);

    return () => {
      sub.data.subscription.unsubscribe();
      clearTimeout(safety);
    };
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        {isProcessing && (
          <div className="flex justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        )}
        <h2 className="text-2xl font-semibold mb-2">Đang hoàn tất đăng nhập...</h2>
        <p className="text-muted-foreground">Vui lòng đợi trong giây lát.</p>
      </div>
    </div>
  );
};

export default AuthCallback;
