import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDailyQuota } from "@/hooks/useDailyQuota";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { TrendingUp, Zap, Calendar, Award } from "lucide-react";
import { Link } from "react-router-dom";

interface UsageStats {
  usage_date: string;
  images_processed: number;
  extra_quota: number;
}

export default function QuotaDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { usage, remaining, dailyLimit, isPremium, loading: quotaLoading } = useDailyQuota();
  const [weeklyData, setWeeklyData] = useState<UsageStats[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [weeklyAverage, setWeeklyAverage] = useState(0);
  const [peakDay, setPeakDay] = useState<{ date: string; count: number } | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchUsageStats();
  }, [user, navigate]);

  const fetchUsageStats = async () => {
    if (!user) return;

    // Get last 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: weeklyData, error: weeklyError } = await supabase
      .from("daily_usage")
      .select("usage_date, images_processed, extra_quota")
      .eq("user_id", user.id)
      .gte("usage_date", sevenDaysAgo.toISOString().split('T')[0])
      .order("usage_date", { ascending: true });

    if (weeklyError) {
      console.error("Error fetching weekly data:", weeklyError);
    } else {
      setWeeklyData(weeklyData || []);
      
      // Calculate weekly average
      const total = (weeklyData || []).reduce((sum, day) => sum + day.images_processed, 0);
      setWeeklyAverage(total / 7);
      
      // Find peak day
      const peak = (weeklyData || []).reduce((max, day) => 
        day.images_processed > max.count ? { date: day.usage_date, count: day.images_processed } : max,
        { date: '', count: 0 }
      );
      if (peak.count > 0) setPeakDay(peak);
    }

    // Get monthly total
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: monthlyData, error: monthlyError } = await supabase
      .from("daily_usage")
      .select("images_processed")
      .eq("user_id", user.id)
      .gte("usage_date", thirtyDaysAgo.toISOString().split('T')[0]);

    if (monthlyError) {
      console.error("Error fetching monthly data:", monthlyError);
    } else {
      const total = (monthlyData || []).reduce((sum, day) => sum + day.images_processed, 0);
      setMonthlyTotal(total);
    }
  };

  const chartData = weeklyData.map(day => ({
    date: new Date(day.usage_date).toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' }),
    'Ảnh đã xử lý': day.images_processed,
  }));

  if (quotaLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center">Đang tải...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold">Thống kê Quota</h1>
          {!isPremium && (
            <Link to="/topup">
              <Button>
                <Zap className="mr-2 h-4 w-4" />
                Mua thêm Quota
              </Button>
            </Link>
          )}
        </div>

        {/* Current Quota Status */}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <Zap className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Quota Hôm Nay</h3>
            </div>
            {isPremium ? (
              <p className="text-3xl font-bold text-primary">Không giới hạn</p>
            ) : (
              <div>
                <p className="text-3xl font-bold">{remaining}/{dailyLimit}</p>
                <p className="text-sm text-muted-foreground mt-1">Đã dùng: {usage}</p>
              </div>
            )}
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <TrendingUp className="h-5 w-5 text-green-500" />
              <h3 className="font-semibold">Tuần này</h3>
            </div>
            <p className="text-3xl font-bold">{weeklyData.reduce((sum, day) => sum + day.images_processed, 0)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              Trung bình: {weeklyAverage.toFixed(1)} ảnh/ngày
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <Calendar className="h-5 w-5 text-blue-500" />
              <h3 className="font-semibold">30 Ngày Qua</h3>
            </div>
            <p className="text-3xl font-bold">{monthlyTotal}</p>
            {peakDay && (
              <p className="text-sm text-muted-foreground mt-1">
                Đỉnh: {peakDay.count} ảnh ({new Date(peakDay.date).toLocaleDateString('vi-VN')})
              </p>
            )}
          </Card>
        </div>

        {/* Weekly Chart */}
        <Card className="p-6 mb-8">
          <h2 className="text-2xl font-bold mb-6">Sử dụng 7 ngày qua</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="Ảnh đã xử lý" fill="hsl(var(--primary))" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Premium Suggestion */}
        {!isPremium && (
          <Card className="p-6 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
            <div className="flex items-start gap-4">
              <Award className="h-8 w-8 text-primary flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-xl font-bold mb-2">Nâng cấp Premium để không giới hạn</h3>
                <p className="text-muted-foreground mb-4">
                  Với gói Premium, bạn sẽ có quota không giới hạn và nhiều tính năng cao cấp khác.
                </p>
                <div className="flex gap-3">
                  <Link to="/premium">
                    <Button>
                      <Award className="mr-2 h-4 w-4" />
                      Nâng cấp Premium
                    </Button>
                  </Link>
                  <Link to="/topup">
                    <Button variant="outline">
                      Hoặc mua thêm Quota
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
