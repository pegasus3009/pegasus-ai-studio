import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, TrendingUp, Star, Users, Award } from "lucide-react";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { Badge } from "@/components/ui/badge";

interface StyleStats {
  totalStyles: number;
  approvedStyles: number;
  pendingStyles: number;
  totalUsage: number;
}

interface PopularStyle {
  id: string;
  name: string;
  image_url: string;
  usage_count: number;
  category: string | null;
}

interface CategoryStats {
  category: string;
  count: number;
  usage: number;
}

export default function AdminStyleAnalytics() {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StyleStats>({
    totalStyles: 0,
    approvedStyles: 0,
    pendingStyles: 0,
    totalUsage: 0
  });
  const [popularStyles, setPopularStyles] = useState<PopularStyle[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStats[]>([]);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate("/");
    }
  }, [isAdmin, adminLoading, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchAnalytics();
    }
  }, [isAdmin]);

  const fetchAnalytics = async () => {
    try {
      // Fetch all creative styles
      const { data: styles, error } = await supabase
        .from('creative_styles')
        .select('*');

      if (error) throw error;

      // Calculate stats
      const totalStyles = styles?.length || 0;
      const approvedStyles = styles?.filter(s => s.is_approved).length || 0;
      const pendingStyles = styles?.filter(s => !s.is_approved).length || 0;
      const totalUsage = styles?.reduce((sum, s) => sum + (s.usage_count || 0), 0) || 0;

      setStats({
        totalStyles,
        approvedStyles,
        pendingStyles,
        totalUsage
      });

      // Get top 10 popular styles
      const popular = [...(styles || [])]
        .sort((a, b) => (b.usage_count || 0) - (a.usage_count || 0))
        .slice(0, 10)
        .map(s => ({
          id: s.id,
          name: s.name,
          image_url: s.image_url,
          usage_count: s.usage_count || 0,
          category: s.category
        }));

      setPopularStyles(popular);

      // Calculate category statistics
      const categoryMap = new Map<string, { count: number; usage: number }>();
      
      styles?.forEach(style => {
        const cat = style.category || 'Other';
        const current = categoryMap.get(cat) || { count: 0, usage: 0 };
        categoryMap.set(cat, {
          count: current.count + 1,
          usage: current.usage + (style.usage_count || 0)
        });
      });

      const categoryStatsArray = Array.from(categoryMap.entries())
        .map(([category, data]) => ({
          category,
          count: data.count,
          usage: data.usage
        }))
        .sort((a, b) => b.usage - a.usage);

      setCategoryStats(categoryStatsArray);

    } catch (error: any) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Phân tích phong cách sáng tạo</h1>
          <p className="text-muted-foreground">Thống kê và xu hướng sử dụng phong cách</p>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Tổng phong cách</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStyles}</div>
              <p className="text-xs text-muted-foreground">
                {stats.approvedStyles} đã duyệt, {stats.pendingStyles} chờ duyệt
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Đã phê duyệt</CardTitle>
              <Star className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.approvedStyles}</div>
              <p className="text-xs text-muted-foreground">
                {stats.totalStyles > 0 ? Math.round((stats.approvedStyles / stats.totalStyles) * 100) : 0}% của tổng số
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Chờ duyệt</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pendingStyles}</div>
              <p className="text-xs text-muted-foreground">
                Cần xem xét và phê duyệt
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Lượt sử dụng</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsage}</div>
              <p className="text-xs text-muted-foreground">
                Tổng số lần phong cách được áp dụng
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Popular Styles */}
        <Card>
          <CardHeader>
            <CardTitle>Top 10 phong cách phổ biến</CardTitle>
            <CardDescription>Phong cách được sử dụng nhiều nhất</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {popularStyles.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Chưa có dữ liệu</p>
              ) : (
                popularStyles.map((style, index) => (
                  <div key={style.id} className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold">
                      {index + 1}
                    </div>
                    <img 
                      src={style.image_url} 
                      alt={style.name}
                      className="w-12 h-12 object-cover rounded"
                    />
                    <div className="flex-1">
                      <div className="font-medium">{style.name}</div>
                      {style.category && (
                        <Badge variant="outline" className="text-xs mt-1">
                          {style.category}
                        </Badge>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{style.usage_count}</div>
                      <div className="text-xs text-muted-foreground">lượt dùng</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Category Statistics */}
        <Card>
          <CardHeader>
            <CardTitle>Thống kê theo danh mục</CardTitle>
            <CardDescription>Số lượng và mức độ sử dụng theo từng danh mục</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {categoryStats.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Chưa có dữ liệu</p>
              ) : (
                categoryStats.map((cat) => (
                  <div key={cat.category} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary">{cat.category}</Badge>
                      <span className="text-sm text-muted-foreground">
                        {cat.count} phong cách
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{cat.usage}</div>
                      <div className="text-xs text-muted-foreground">lượt dùng</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
