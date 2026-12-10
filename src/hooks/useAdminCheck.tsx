import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';

/**
 * redirect: true (mặc định) dành cho trang quản trị — người không phải admin bị đưa về trang chủ.
 * redirect: false dành cho trang thường chỉ cần biết có phải admin không, không chặn ai.
 */
export const useAdminCheck = ({ redirect = true }: { redirect?: boolean } = {}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAdmin = async () => {
      if (!user) {
        setIsAdmin(false);
        if (redirect) navigate('/auth');
        else setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .eq('role', 'admin')
          .maybeSingle();

        if (error) throw error;

        if (!data) {
          setIsAdmin(false);
          if (!redirect) return;
          toast.error(t('admin.no_access', 'Bạn không có quyền truy cập trang này'));
          navigate('/');
          return;
        }

        setIsAdmin(true);
      } catch (error) {
        console.error('Error checking admin status:', error);
        setIsAdmin(false);
        if (!redirect) return;
        toast.error(t('admin.error_check', 'Lỗi kiểm tra quyền truy cập'));
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    checkAdmin();
  }, [user, navigate, redirect]);

  return { isAdmin, loading };
};
