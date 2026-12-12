import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { toast } from "sonner";
import { DollarSign, Users, TrendingUp, Package } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { formatMoney, sumByCurrency } from "@/lib/money";

type CurrencyTotal = { currency: string; total: number; count: number };

interface RevenueStats {
  totalRevenue: CurrencyTotal[];
  monthlyRevenue: CurrencyTotal[];
  totalTransactions: number;
  activeSubscriptions: number;
  planBreakdown: { plan: string; count: number; revenue: CurrencyTotal[] }[];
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

/** One line per currency; different currencies are never added together. */
function CurrencyLines({ totals }: { totals: CurrencyTotal[] }) {
  if (totals.length === 0) return <p className="text-3xl font-bold">—</p>;
  return (
    <div className="space-y-1">
      {totals.map((r) => (
        <p key={r.currency} className="text-2xl font-bold">
          {formatMoney(r.total, r.currency)}
        </p>
      ))}
    </div>
  );
}

export default function AdminRevenue() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [stats, setStats] = useState<RevenueStats>({
    totalRevenue: [],
    monthlyRevenue: [],
    totalTransactions: 0,
    activeSubscriptions: 0,
    planBreakdown: []
  });
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (!adminLoading && isAdmin && user) {
      fetchRevenueStats();
      fetchRecentTransactions();
    }
  }, [isAdmin, adminLoading, user]);

  const fetchRevenueStats = async () => {
    // Fetch all completed transactions
    const { data: transactions } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("status", "completed");

    if (!transactions) return;

    // Total revenue, one total per currency (VND, USD and PI are never added together)
    const totalRevenue = sumByCurrency(transactions);

    // Calculate monthly revenue (current month)
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyRevenue = sumByCurrency(
      transactions.filter(t => new Date(t.created_at) >= startOfMonth)
    );

    // Get plan breakdown - no subscriptions anymore
    const planMap = new Map<string, typeof transactions>();
    transactions.forEach(t => {
      planMap.set(t.subscription_plan, [...(planMap.get(t.subscription_plan) || []), t]);
    });

    const planBreakdown = Array.from(planMap.entries()).map(([plan, rows]) => ({
      plan,
      count: rows.length,
      revenue: sumByCurrency(rows)
    }));

    setStats({
      totalRevenue,
      monthlyRevenue,
      totalTransactions: transactions.length,
      activeSubscriptions: 0, // No longer tracking subscriptions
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
          <h1 className="text-4xl font-bold mb-2">Thống kê doanh thu / Revenue</h1>
          <p className="text-muted-foreground">Doanh thu theo từng loại tiền, không cộng gộp VND, USD và π. / Revenue per currency; VND, USD and π are never added together.</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="p-6 animate-slide-up">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Tổng doanh thu / Total revenue</p>
              <DollarSign className="w-5 h-5 text-primary" />
            </div>
            <CurrencyLines totals={stats.totalRevenue} />
          </Card>

          <Card className="p-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Doanh thu tháng này / This month</p>
              <TrendingUp className="w-5 h-5 text-primary" />
            </div>
            <CurrencyLines totals={stats.monthlyRevenue} />
          </Card>

          <Card className="p-6 animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Tổng giao dịch / Transactions</p>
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
            <TabsTrigger value="breakdown">Theo gói / By package</TabsTrigger>
            <TabsTrigger value="transactions">Giao dịch gần đây / Recent</TabsTrigger>
          </TabsList>

          <TabsContent value="breakdown" className="animate-fade-in">
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4">Doanh thu theo gói / Revenue by package</h2>
              <div className="space-y-4">
                {stats.planBreakdown.map((item) => (
                  <div key={item.plan} className="flex items-center justify-between p-4 border border-border rounded-lg">
                    <div>
                      <p className="font-semibold capitalize">{item.plan}</p>
                      <p className="text-sm text-muted-foreground">{item.count} giao dịch / transactions</p>
                    </div>
                    <div className="text-right">
                      {item.revenue.map((r) => (
                        <p key={r.currency} className="text-xl font-bold text-primary">{formatMoney(r.total, r.currency)}</p>
                      ))}
                    </div>
                  </div>
                ))}
                {stats.planBreakdown.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">Chưa có dữ liệu / No data yet</p>
                )}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="transactions" className="animate-fade-in">
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4">10 giao dịch gần đây / 10 most recent transactions</h2>
              <div className="space-y-3">
                {recentTransactions.map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between p-4 border border-border rounded-lg">
                    <div className="flex-1">
                      <p className="font-semibold">{transaction.profiles?.full_name || "Unknown User"}</p>
                      <p className="text-sm text-muted-foreground">
                        {transaction.subscription_plan.toUpperCase()} - {formatMoney(transaction.amount, transaction.currency)}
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
                  <p className="text-center text-muted-foreground py-8">Chưa có giao dịch / No transactions yet</p>
                )}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
