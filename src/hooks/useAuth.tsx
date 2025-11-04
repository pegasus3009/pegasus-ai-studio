import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (event === 'SIGNED_IN') {
          toast.success('Welcome to Pegasus AI!');
          navigate('/');
        } else if (event === 'SIGNED_OUT') {
          toast.success('Signed out successfully');
          navigate('/auth');
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const signInWithGoogle = async () => {
    try {
      const redirectUrl = `${window.location.origin}/`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
          // Avoid redirecting inside the iframe — we will manually redirect the top window
          skipBrowserRedirect: true,
        } as any,
      });

      if (error) throw error;

      const url = data?.url;
      if (url) {
        // Try top-level navigation without touching window.top (avoids cross-origin errors)
        const opened = window.open(url, '_top');
        if (!opened) {
          // Fallback: programmatically click an anchor with target="_top"
          const a = document.createElement('a');
          a.href = url;
          a.target = '_top';
          a.rel = 'noreferrer';
          document.body.appendChild(a);
          a.click();
          a.remove();
          // Last resort: navigate current frame (may be blocked by Google if iframed)
          setTimeout(() => {
            if (window.location.href !== url) {
              window.location.href = url;
            }
          }, 100);
        }
      } else {
        toast.error('Không lấy được URL đăng nhập Google.');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to sign in with Google');
      console.error('Sign in error:', error);
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message || 'Failed to sign out');
      console.error('Sign out error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, signInWithGoogle, signOut, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
