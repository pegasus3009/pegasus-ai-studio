import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { 
  Activity, 
  TrendingUp, 
  TrendingDown,
  Loader2, 
  RefreshCw, 
  Zap,
  Clock,
  Image,
  AlertTriangle,
  BarChart3,
  Calendar
} from "lucide-react";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";

interface UsageStats {
  totalImages: number;
  todayImages: number;
  last7DaysImages: number;
  avgPerDay: number;
  peakHour: number;
  topOperations: { operation: string; count: number }[];
}

interface DailyUsage {
  date: string;
  count: number;
}

interface HourlyUsage {
  hour: number;
  count: number;
}

interface OperationUsage {
  operation_type: string;
  count: number;
}

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];

export default function AdminAIUsage() {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<UsageStats>({
    totalImages: 0,
    todayImages: 0,
    last7DaysImages: 0,
    avgPerDay: 0,
    peakHour: 0,
    topOperations: []
  });
  const [dailyUsage, setDailyUsage] = useState<DailyUsage[]>([]);
  const [hourlyUsage, setHourlyUsage] = useState<HourlyUsage[]>([]);
  const [operationUsage, setOperationUsage] = useState<OperationUsage[]>([]);
  const [recentErrors, setRecentErrors] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadStats(),
        loadDailyUsage(),
        loadHourlyUsage(),
        loadOperationUsage(),
        loadRecentErrors()
      ]);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    const today = new Date();
    const todayStart = startOfDay(today).toISOString();
    const todayEnd = endOfDay(today).toISOString();
    const last7Days = subDays(today, 7).toISOString();

    // Total images
    const { count: totalImages } = await supabase
      .from('processed_images')
      .select('*', { count: 'exact', head: true });

    // Today images
    const { count: todayImages } = await supabase
      .from('processed_images')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', todayStart)
      .lte('created_at', todayEnd);

    // Last 7 days
    const { count: last7DaysImages } = await supabase
      .from('processed_images')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', last7Days);

    // Top operations
    const { data: operationsData } = await supabase
      .from('processed_images')
      .select('operation_type')
      .gte('created_at', last7Days);

    const operationCounts: Record<string, number> = {};
    operationsData?.forEach(item => {
      operationCounts[item.operation_type] = (operationCounts[item.operation_type] || 0) + 1;
    });

    const topOperations = Object.entries(operationCounts)
      .map(([operation, count]) => ({ operation, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    setStats({
      totalImages: totalImages || 0,
      todayImages: todayImages || 0,
      last7DaysImages: last7DaysImages || 0,
      avgPerDay: Math.round((last7DaysImages || 0) / 7),
      peakHour: 0,
      topOperations
    });
  };

  const loadDailyUsage = async () => {
    const days: DailyUsage[] = [];
    
    for (let i = 6; i >= 0; i--) {
      const date = subDays(new Date(), i);
      const start = startOfDay(date).toISOString();
      const end = endOfDay(date).toISOString();

      const { count } = await supabase
        .from('processed_images')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', start)
        .lte('created_at', end);

      days.push({
        date: format(date, 'dd/MM'),
        count: count || 0
      });
    }

    setDailyUsage(days);
  };

  const loadHourlyUsage = async () => {
    const today = new Date();
    const todayStart = startOfDay(today).toISOString();

    const { data } = await supabase
      .from('processed_images')
      .select('created_at')
      .gte('created_at', todayStart);

    const hourCounts: Record<number, number> = {};
    for (let i = 0; i < 24; i++) {
      hourCounts[i] = 0;
    }

    data?.forEach(item => {
      const hour = new Date(item.created_at).getHours();
      hourCounts[hour]++;
    });

    const hourlyData = Object.entries(hourCounts).map(([hour, count]) => ({
      hour: parseInt(hour),
      count
    }));

    setHourlyUsage(hourlyData);
  };

  const loadOperationUsage = async () => {
    const last7Days = subDays(new Date(), 7).toISOString();

    const { data } = await supabase
      .from('processed_images')
      .select('operation_type')
      .gte('created_at', last7Days);

    const operationCounts: Record<string, number> = {};
    data?.forEach(item => {
      operationCounts[item.operation_type] = (operationCounts[item.operation_type] || 0) + 1;
    });

    const usage = Object.entries(operationCounts)
      .map(([operation_type, count]) => ({ operation_type, count }))
      .sort((a, b) => b.count - a.count);

    setOperationUsage(usage);
  };

  const loadRecentErrors = async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .or('title.ilike.%AI Rate Limit%,title.ilike.%AI Credits%,message.ilike.%quota AI%')
      .order('created_at', { ascending: false })
      .limit(10);

    setRecentErrors(data || []);
  };

  const getOperationLabel = (type: string) => {
    const labels: Record<string, string> = {
      'style_transfer': 'Chuyển đổi phong cách',
      'enhance': 'Nâng cao ảnh',
      'background_removal': 'Xóa nền',
      'upscale': 'Phóng to ảnh',
      'variation': 'Tạo biến thể',
      'couple_photo': 'Ảnh cặp đôi',
      'smart_crop': 'Crop thông minh',
      'mix_styles': 'Trộn phong cách',
      'manga': 'Manga/Comic'
    };
    return labels[type] || type;
  };

  const percentChange = stats.avgPerDay > 0 
    ? Math.round(((stats.todayImages - stats.avgPerDay) / stats.avgPerDay) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6" />
            AI Usage Dashboard
          </h1>
          <p className="text-muted-foreground">
            Theo dõi việc sử dụng AI gateway theo thời gian thực
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  Tổng ảnh đã xử lý
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalImages.toLocaleString()}</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Hôm nay
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold flex items-center gap-2">
                  {stats.todayImages}
                  {percentChange !== 0 && (
                    <Badge variant={percentChange > 0 ? "default" : "secondary"} className="text-xs">
                      {percentChange > 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                      {percentChange > 0 ? '+' : ''}{percentChange}%
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  7 ngày qua
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.last7DaysImages.toLocaleString()}</div>
                <p className="text-sm text-muted-foreground">~{stats.avgPerDay}/ngày</p>
              </CardContent>
            </Card>

            <Card className={recentErrors.length > 0 ? "border-yellow-500/50" : ""}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Lỗi Rate Limit
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-500">{recentErrors.length}</div>
                <p className="text-sm text-muted-foreground">gần đây</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Usage Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Usage 7 Ngày Qua
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyUsage}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="date" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Bar 
                        dataKey="count" 
                        fill="hsl(var(--primary))" 
                        radius={[4, 4, 0, 0]}
                        name="Số ảnh"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Hourly Usage Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Usage Theo Giờ (Hôm Nay)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={hourlyUsage}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="hour" 
                        className="text-xs"
                        tickFormatter={(value) => `${value}h`}
                      />
                      <YAxis className="text-xs" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        labelFormatter={(value) => `${value}:00`}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="count" 
                        stroke="hsl(var(--primary))" 
                        strokeWidth={2}
                        dot={{ fill: 'hsl(var(--primary))' }}
                        name="Số ảnh"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Operation Usage & Recent Errors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Operation Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Phân Bố Theo Loại Xử Lý
                </CardTitle>
                <CardDescription>7 ngày qua</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {operationUsage.slice(0, 8).map((op, index) => {
                    const total = operationUsage.reduce((acc, o) => acc + o.count, 0);
                    const percentage = Math.round((op.count / total) * 100);
                    
                    return (
                      <div key={op.operation_type} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>{getOperationLabel(op.operation_type)}</span>
                          <span className="text-muted-foreground">{op.count} ({percentage}%)</span>
                        </div>
                        <Progress value={percentage} className="h-2" />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Recent Rate Limit Errors */}
            <Card className={recentErrors.length > 0 ? "border-yellow-500/50" : ""}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  Lỗi Rate Limit Gần Đây
                </CardTitle>
                <CardDescription>
                  Các lần hệ thống gặp giới hạn AI
                </CardDescription>
              </CardHeader>
              <CardContent>
                {recentErrors.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Chưa có lỗi rate limit nào</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[300px] overflow-auto">
                    {recentErrors.map((error) => (
                      <div 
                        key={error.id}
                        className="p-3 rounded-lg border bg-yellow-500/5 border-yellow-500/30"
                      >
                        <p className="font-medium text-sm">{error.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">{error.message}</p>
                        <p className="text-xs text-muted-foreground mt-2">
                          {format(new Date(error.created_at), 'dd/MM/yyyy HH:mm:ss')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Top Operations Table */}
          <Card>
            <CardHeader>
              <CardTitle>Chi Tiết Loại Xử Lý</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loại xử lý</TableHead>
                    <TableHead className="text-right">Số lượng (7 ngày)</TableHead>
                    <TableHead className="text-right">Tỷ lệ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {operationUsage.map((op) => {
                    const total = operationUsage.reduce((acc, o) => acc + o.count, 0);
                    const percentage = Math.round((op.count / total) * 100);
                    
                    return (
                      <TableRow key={op.operation_type}>
                        <TableCell className="font-medium">
                          {getOperationLabel(op.operation_type)}
                        </TableCell>
                        <TableCell className="text-right">{op.count.toLocaleString()}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline">{percentage}%</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
