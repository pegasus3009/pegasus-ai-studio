import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { AdminLayout } from '@/components/AdminLayout';
import { TranslationManagementTable } from '@/components/TranslationManagementTable';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Languages, Database, FileText } from 'lucide-react';
import { toast } from 'sonner';

interface Translation {
  id: string;
  translation_key: string;
  language: string;
  translation_value: string;
  category: string;
  created_at: string;
  updated_at: string;
}

interface Stats {
  total: number;
  byLanguage: { [key: string]: number };
  byCategory: { [key: string]: number };
}

export default function AdminTranslationsDashboard() {
  const { t } = useLanguage();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, byLanguage: {}, byCategory: {} });
  const [loading, setLoading] = useState(true);

  const loadTranslations = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('translations')
        .select('*')
        .order('category')
        .order('translation_key')
        .limit(50000);

      if (error) throw error;

      setTranslations(data || []);

      // Calculate stats
      const byLanguage: { [key: string]: number } = {};
      const byCategory: { [key: string]: number } = {};

      data?.forEach((t) => {
        byLanguage[t.language] = (byLanguage[t.language] || 0) + 1;
        byCategory[t.category] = (byCategory[t.category] || 0) + 1;
      });

      setStats({
        total: data?.length || 0,
        byLanguage,
        byCategory,
      });
    } catch (error) {
      console.error('Error loading translations:', error);
      toast.error(t('admin_translations.load_error', 'Lỗi khi tải bản dịch'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadTranslations();
    }
  }, [isAdmin]);

  if (adminLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">{t('admin_translations.dashboard_title', 'Quản lý Bản dịch')}</h1>
          <p className="text-muted-foreground mt-2">
            {t('admin_translations.dashboard_description', 'Quản lý tất cả bản dịch trong hệ thống')}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin_translations.total_translations', 'Tổng số bản dịch')}
              </CardTitle>
              <Database className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {Object.keys(stats.byLanguage).length} {t('admin_translations.languages', 'ngôn ngữ')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin_translations.by_language', 'Theo ngôn ngữ')}
              </CardTitle>
              <Languages className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                {Object.entries(stats.byLanguage).map(([lang, count]) => (
                  <div key={lang} className="flex justify-between text-sm">
                    <span className="font-medium">{lang.toUpperCase()}</span>
                    <span className="text-muted-foreground">{count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('admin_translations.categories', 'Danh mục')}
              </CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Object.keys(stats.byCategory).length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {t('admin_translations.unique_categories', 'danh mục khác nhau')}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Translation Management Table */}
        <Card>
          <CardHeader>
            <CardTitle>{t('admin_translations.manage_title', 'Quản lý bản dịch')}</CardTitle>
            <CardDescription>
              {t('admin_translations.manage_description', 'Tìm kiếm, chỉnh sửa và thêm mới bản dịch')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <TranslationManagementTable
                translations={translations}
                onRefresh={loadTranslations}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
