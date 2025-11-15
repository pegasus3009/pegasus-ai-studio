import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const AuthCallback = () => {
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Wait for Supabase to process the OAuth callback
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Auth callback error:', error);
          toast.error('Đăng nhập thất bại');
          navigate('/auth');
          return;
        }

        if (session) {
          // Session established successfully
          console.log('✅ OAuth session established');
          navigate('/');
        } else {
          // No session yet, wait a bit more
          setTimeout(() => {
            navigate('/');
          }, 500);
        }
      } catch (err) {
        console.error('Callback processing error:', err);
        navigate('/auth');
      } finally {
        setIsProcessing(false);
      }
    };

    handleCallback();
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
