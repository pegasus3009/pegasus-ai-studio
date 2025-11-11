import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { DollarSign, Users, TrendingUp, Package } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

interface RevenueStats {
  totalRevenue: number;
  monthlyRevenue: number;
  totalTransactions: number;
  activeSubscriptions: number;
  planBreakdown: { plan: string; count: number; revenue: number }[];
}

interface Transaction {
  id: string;
  subscription_plan: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  profiles?: { full_name: string | null };
}

export default function AdminRevenue() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<RevenueStats>({
    totalRevenue: 0,
    monthlyRevenue: 0,
    totalTransactions: 0,
    activeSubscriptions: 0,
    planBreakdown: []
  });
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAdminAndFetch();
  }, [user, navigate]);

  const checkAdminAndFetch = async () => {
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user!.id)
      .eq("role", "admin")
      .single();

    if (!roleData) {
      toast.error("Bạn không có quyền truy cập trang này");
      navigate("/");
      return;
    }

    fetchRevenueStats();
    fetchRecentTransactions();
  };

  const fetchRevenueStats = async () => {
    // Fetch all completed transactions
    const { data: transactions } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("status", "completed");

    if (!transactions) return;

    // Calculate total revenue
    const totalRevenue = transactions.reduce((sum, t) => sum + Number(t.amount), 0);

    // Calculate monthly revenue (current month)
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyRevenue = transactions
      .filter(t => new Date(t.created_at) >= startOfMonth)
      .reduce((sum, t) => sum + Number(t.amount), 0);

    // Get active subscriptions
    const { data: subscriptions } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("status", "active")
      .neq("plan", "free");

    // Calculate plan breakdown
    const planMap = new Map<string, { count: number; revenue: number }>();
    transactions.forEach(t => {
      const plan = t.subscription_plan;
      const current = planMap.get(plan) || { count: 0, revenue: 0 };
      planMap.set(plan, {
        count: current.count + 1,
        revenue: current.revenue + Number(t.amount)
      });
    });

    const planBreakdown = Array.from(planMap.entries()).map(([plan, data]) => ({
      plan,
      ...data
    }));

    setStats({
      totalRevenue,
      monthlyRevenue,
      totalTransactions: transactions.length,
      activeSubscriptions: subscriptions?.length || 0,
      planBreakdown
    });
  };

  const fetchRecentTransactions = async () => {
    const { data } = await supabase
      .from("payment_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10);

    if (!data) return;

    const transactionsWithProfiles = await Promise.all(
      data.map(async (transaction) => {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", transaction.user_id)
          .single();
        
        return { ...transaction, profiles: profile };
      })
    );

    setRecentTransactions(transactionsWithProfiles as any);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      pending: "outline",
      completed: "default",
      rejected: "destructive",
      expired: "secondary"
    };
    return variants[status] || "outline";
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-24">
        <div className="mb-8 animate-slide-up">
          <h1 className="text-4xl font-bold mb-2">Thống kê doanh thu</h1>
          <p className="text-muted-foreground">Quản lý và theo dõi doanh thu từ subscription</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="p-6 animate-slide-up">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Tổng doanh thu</p>
              <DollarSign className="w-5 h-5 text-primary" />
            </div>
            <p className="text-3xl font-bold">${stats.totalRevenue.toFixed(2)}</p>
          </Card>

          <Card className="p-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Doanh thu tháng này</p>
              <TrendingUp className="w-5 h-5 text-primary" />
            </div>
            <p className="text-3xl font-bold">${stats.monthlyRevenue.toFixed(2)}</p>
          </Card>

          <Card className="p-6 animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Tổng giao dịch</p>
              <Package className="w-5 h-5 text-primary" />
            </div>
            <p className="text-3xl font-bold">{stats.totalTransactions}</p>
          </Card>

          <Card className="p-6 animate-slide-up" style={{ animationDelay: '0.3s' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Subscription đang hoạt động</p>
              <Users className="w-5 h-5 text-primary" />
            </div>
            <p className="text-3xl font-bold">{stats.activeSubscriptions}</p>
          </Card>
        </div>

        <Tabs defaultValue="breakdown" className="space-y-6">
          <TabsList>
            <TabsTrigger value="breakdown">Phân tích theo gói</TabsTrigger>
            <TabsTrigger value="transactions">Giao dịch gần đây</TabsTrigger>
          </TabsList>

          <TabsContent value="breakdown" className="animate-fade-in">
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4">Doanh thu theo gói đăng ký</h2>
              <div className="space-y-4">
                {stats.planBreakdown.map((item) => (
                  <div key={item.plan} className="flex items-center justify-between p-4 border border-border rounded-lg">
                    <div>
                      <p className="font-semibold capitalize">{item.plan}</p>
                      <p className="text-sm text-muted-foreground">{item.count} giao dịch</p>
                    </div>
                    <p className="text-xl font-bold text-primary">${item.revenue.toFixed(2)}</p>
                  </div>
                ))}
                {stats.planBreakdown.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">Chưa có dữ liệu</p>
                )}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="transactions" className="animate-fade-in">
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4">10 giao dịch gần đây</h2>
              <div className="space-y-3">
                {recentTransactions.map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between p-4 border border-border rounded-lg">
                    <div className="flex-1">
                      <p className="font-semibold">{transaction.profiles?.full_name || "Unknown User"}</p>
                      <p className="text-sm text-muted-foreground">
                        {transaction.subscription_plan.toUpperCase()} - {transaction.currency === 'VND' 
                          ? `${transaction.amount.toLocaleString('vi-VN')} VND`
                          : `$${transaction.amount}`
                        }
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(transaction.created_at).toLocaleString("vi-VN")}
                      </p>
                    </div>
                    <Badge variant={getStatusBadge(transaction.status)}>
                      {transaction.status}
                    </Badge>
                  </div>
                ))}
                {recentTransactions.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">Chưa có giao dịch</p>
                )}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
