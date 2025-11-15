import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

const AuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const verifyState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const stateFromUrl = urlParams.get('state');
      const storedState = sessionStorage.getItem('oauth_state');

      // Verify CSRF state parameter
      if (stateFromUrl && storedState && stateFromUrl === storedState) {
        // State is valid, clear it
        sessionStorage.removeItem('oauth_state');
        console.log('✅ OAuth state verified');
      } else if (stateFromUrl && storedState) {
        // State mismatch - possible CSRF attack
        console.error('❌ OAuth state mismatch - possible CSRF attack');
        toast.error('Authentication failed: Security check failed');
        navigate('/auth');
        return;
      }

      // Redirect to home page - Supabase will handle the rest
      navigate('/');
    };

    verifyState();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h2 className="text-2xl font-semibold mb-2">Completing sign in...</h2>
        <p className="text-muted-foreground">Please wait while we complete your authentication.</p>
      </div>
    </div>
  );
};

export default AuthCallback;
