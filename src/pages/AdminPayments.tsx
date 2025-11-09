import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Check, X, Eye, Wallet, Building2, Coins } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Transaction {
  id: string;
  user_id: string;
  subscription_plan: string;
  payment_method: string;
  amount: number;
  status: string;
  transaction_proof: string | null;
  created_at: string;
  admin_note: string | null;
  transaction_type: string;
  quota_package_id: string | null;
  profiles?: {
    full_name: string | null;
  };
}

export default function AdminPayments() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [loading, setLoading] = useState(false);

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

    fetchTransactions();
  };

  const fetchTransactions = async () => {
    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching transactions:", error);
      toast.error("Không thể tải danh sách giao dịch");
      return;
    }

    // Fetch profile names separately
    const transactionsWithProfiles = await Promise.all(
      (data || []).map(async (transaction) => {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", transaction.user_id)
          .single();
        
        return {
          ...transaction,
          profiles: profile
        };
      })
    );

    setTransactions(transactionsWithProfiles as any);
  };

  const handleUpdateStatus = async (transactionId: string, newStatus: "completed" | "rejected") => {
    setLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("payment_transactions")
        .update({
          status: newStatus,
          admin_note: adminNote || null
        })
        .eq("id", transactionId);

      if (updateError) throw updateError;

      if (newStatus === "completed") {
        const transaction = transactions.find(t => t.id === transactionId);
        if (transaction) {
          // Check transaction type
          if (transaction.transaction_type === "quota_topup") {
            // Handle quota top-up approval
            const { data: quotaPackage } = await supabase
              .from("quota_packages")
              .select("quota_amount")
              .eq("id", transaction.quota_package_id)
              .single();

            if (quotaPackage) {
              await supabase.rpc("add_extra_quota", {
                _user_id: transaction.user_id,
                _amount: quotaPackage.quota_amount
              });
            }
          } else {
            // Handle subscription approval
            const endDate = new Date();
            endDate.setMonth(endDate.getMonth() + 1);

            await supabase
              .from("subscriptions")
              .update({
                plan: transaction.subscription_plan,
                status: "active",
                current_period_start: new Date().toISOString(),
                current_period_end: endDate.toISOString()
              })
              .eq("user_id", transaction.user_id);
          }
        }
      }

      toast.success(`Đã ${newStatus === "completed" ? "duyệt" : "từ chối"} giao dịch`);
      setSelectedTransaction(null);
      setAdminNote("");
      fetchTransactions();
    } catch (error) {
      console.error("Error updating transaction:", error);
      toast.error("Có lỗi xảy ra");
    } finally {
      setLoading(false);
    }
  };

  const getPaymentMethodIcon = (method: string) => {
    switch (method) {
      case "crypto": return <Wallet className="h-5 w-5" />;
      case "pi_coin": return <Coins className="h-5 w-5" />;
      case "bank_transfer": return <Building2 className="h-5 w-5" />;
      default: return null;
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: "bg-yellow-500/10 text-yellow-500",
      completed: "bg-green-500/10 text-green-500",
      rejected: "bg-red-500/10 text-red-500",
      expired: "bg-gray-500/10 text-gray-500"
    };
    return badges[status as keyof typeof badges] || badges.pending;
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold mb-8">Quản lý thanh toán</h1>

        <div className="grid gap-4">
          {transactions.map((transaction) => (
            <Card key={transaction.id} className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {getPaymentMethodIcon(transaction.payment_method)}
                  <div>
                    <p className="font-semibold">
                      {transaction.profiles?.full_name || "Unknown User"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {transaction.subscription_plan.toUpperCase()} - ${transaction.amount}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(transaction.created_at).toLocaleString("vi-VN")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadge(transaction.status)}`}>
                    {transaction.status}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedTransaction(transaction);
                      setAdminNote(transaction.admin_note || "");
                    }}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Chi tiết
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Dialog open={!!selectedTransaction} onOpenChange={() => setSelectedTransaction(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Chi tiết giao dịch</DialogTitle>
            </DialogHeader>
            {selectedTransaction && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Người dùng</Label>
                    <p className="font-semibold">{selectedTransaction.profiles?.full_name || "Unknown"}</p>
                  </div>
                  <div>
                    <Label>Gói đăng ký</Label>
                    <p className="font-semibold">{selectedTransaction.subscription_plan.toUpperCase()}</p>
                  </div>
                  <div>
                    <Label>Số tiền</Label>
                    <p className="font-semibold">${selectedTransaction.amount}</p>
                  </div>
                  <div>
                    <Label>Phương thức</Label>
                    <p className="font-semibold capitalize">{selectedTransaction.payment_method.replace("_", " ")}</p>
                  </div>
                </div>

                {selectedTransaction.transaction_proof && (
                  <div>
                    <Label>Chứng từ thanh toán</Label>
                    <img
                      src={selectedTransaction.transaction_proof}
                      alt="Payment proof"
                      className="w-full mt-2 rounded-lg border"
                    />
                  </div>
                )}

                <div>
                  <Label>Ghi chú quản trị viên</Label>
                  <Textarea
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Nhập ghi chú (không bắt buộc)"
                    rows={3}
                  />
                </div>

                {selectedTransaction.status === "pending" && (
                  <div className="flex gap-4">
                    <Button
                      onClick={() => handleUpdateStatus(selectedTransaction.id, "completed")}
                      disabled={loading}
                      className="flex-1 bg-green-500 hover:bg-green-600"
                    >
                      <Check className="mr-2 h-4 w-4" />
                      Duyệt giao dịch
                    </Button>
                    <Button
                      onClick={() => handleUpdateStatus(selectedTransaction.id, "rejected")}
                      disabled={loading}
                      variant="destructive"
                      className="flex-1"
                    >
                      <X className="mr-2 h-4 w-4" />
                      Từ chối
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
