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
import { Check, X, Eye, Wallet, Building2, Coins, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";

interface Transaction {
  id: string;
  user_id: string;
  subscription_plan: string;
  payment_method: string;
  amount: number;
  currency: string;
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
  const { tDynamic, language } = useLanguage();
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
      toast.error(tDynamic('admin_payments', 'no_access', 'text', 'You do not have permission to access this page'));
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
      toast.error(tDynamic('admin_payments', 'error_loading', 'text', 'Cannot load transaction list'));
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

  const handleVerifyTransaction = async (transactionId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-bank-transaction", {
        body: { transaction_id: transactionId }
      });

      if (error) throw error;

      if (data.verified) {
        toast.success("Giao dịch đã được xác minh tự động!");
        fetchTransactions();
        setSelectedTransaction(null);
      } else {
        toast.error(data.message || "Không thể xác minh giao dịch");
      }
    } catch (error) {
      console.error("Error verifying transaction:", error);
      toast.error("Lỗi khi xác minh giao dịch");
    } finally {
      setLoading(false);
    }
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
          // Check transaction type - handle both subscription and credit purchases
          if (transaction.transaction_type === "credit_purchase") {
            // Call purchase-credits function to add credits
            const { error: creditError } = await supabase.functions.invoke('purchase-credits', {
              body: { transactionId: transactionId }
            });

            if (creditError) {
              console.error('Failed to add credits:', creditError);
            } else {
              console.log(`Credits added for transaction ${transactionId}`);
            }
          } else {
            // Handle old subscription logic
            const planDuration = transaction.subscription_plan === 'premium' ? 30 : 90;
            const currentPeriodEnd = new Date();
            currentPeriodEnd.setDate(currentPeriodEnd.getDate() + planDuration);

            await supabase
              .from('subscriptions')
              .upsert({
                user_id: transaction.user_id,
                plan: transaction.subscription_plan,
                status: 'active',
                current_period_start: new Date().toISOString(),
                current_period_end: currentPeriodEnd.toISOString()
              }, { onConflict: 'user_id' });
          }
        }
      }

      toast.success(tDynamic('admin_payments', newStatus === "completed" ? 'success_approved' : 'success_rejected', 'text', newStatus === "completed" ? 'Transaction approved' : 'Transaction rejected'));
      setSelectedTransaction(null);
      setAdminNote("");
      fetchTransactions();
    } catch (error) {
      console.error("Error updating transaction:", error);
      toast.error(tDynamic('admin_payments', 'error_update', 'text', 'An error occurred'));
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
        <h1 className="text-4xl font-bold mb-8">{tDynamic('admin_payments', 'page_title', 'text', 'Payment Management')}</h1>

        {transactions.length === 0 ? (
          <Card className="p-12">
            <div className="text-center">
              <FileText className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-2xl font-semibold mb-2">{tDynamic('admin_payments', 'no_transactions', 'text', 'No transactions yet')}</h2>
              <p className="text-muted-foreground">
                {tDynamic('admin_payments', 'no_transactions_desc', 'text', 'Payment transactions from users will appear here')}
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4">
            {transactions.map((transaction) => (
              <Card key={transaction.id} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {getPaymentMethodIcon(transaction.payment_method)}
                    <div>
                      <p className="font-semibold">
                        {transaction.profiles?.full_name || tDynamic('admin_payments', 'unknown_user', 'text', 'Unknown User')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {transaction.subscription_plan.toUpperCase()} - {transaction.currency === 'VND' 
                          ? `${transaction.amount.toLocaleString('vi-VN')}đ`
                          : `$${transaction.amount}`
                        }
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(transaction.created_at).toLocaleString(language === 'vi' ? "vi-VN" : "en-US")}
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
                      {tDynamic('admin_payments', 'view_details', 'text', 'Details')}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={!!selectedTransaction} onOpenChange={() => setSelectedTransaction(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{tDynamic('admin_payments', 'transaction_details', 'text', 'Transaction Details')}</DialogTitle>
            </DialogHeader>
            {selectedTransaction && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>{tDynamic('admin_payments', 'user', 'text', 'User')}</Label>
                    <p className="font-semibold">{selectedTransaction.profiles?.full_name || tDynamic('admin_payments', 'unknown_user', 'text', 'Unknown')}</p>
                  </div>
                  <div>
                    <Label>{tDynamic('admin_payments', 'subscription_plan', 'text', 'Subscription Plan')}</Label>
                    <p className="font-semibold">{selectedTransaction.subscription_plan.toUpperCase()}</p>
                  </div>
                  <div>
                    <Label>{tDynamic('admin_payments', 'amount', 'text', 'Amount')}</Label>
                    <p className="font-semibold">
                      {selectedTransaction.currency === 'VND' 
                        ? `${selectedTransaction.amount.toLocaleString('vi-VN')}đ`
                        : `$${selectedTransaction.amount}`
                      }
                    </p>
                  </div>
                  <div>
                    <Label>{tDynamic('admin_payments', 'payment_method', 'text', 'Payment Method')}</Label>
                    <p className="font-semibold capitalize">{selectedTransaction.payment_method.replace("_", " ")}</p>
                  </div>
                </div>

                {selectedTransaction.transaction_proof && (
                  <div>
                    <Label>{tDynamic('admin_payments', 'payment_proof', 'text', 'Payment Proof')}</Label>
                    <img
                      src={selectedTransaction.transaction_proof}
                      alt="Payment proof"
                      className="w-full mt-2 rounded-lg border"
                    />
                  </div>
                )}

                <div>
                  <Label>{tDynamic('admin_payments', 'admin_note', 'text', 'Admin Note')}</Label>
                  <Textarea
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder={tDynamic('admin_payments', 'admin_note_placeholder', 'text', 'Enter note (optional)')}
                    rows={3}
                  />
                </div>

                {selectedTransaction.status === "pending" && (
                  <div className="flex gap-3">
                    {selectedTransaction.payment_method === "bank_transfer" && (
                      <Button
                        onClick={() => handleVerifyTransaction(selectedTransaction.id)}
                        disabled={loading}
                        variant="outline"
                        className="flex-1"
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        {loading ? tDynamic('admin_payments', 'verifying', 'text', 'Verifying...') : tDynamic('admin_payments', 'verify_auto', 'text', 'Auto Verify')}
                      </Button>
                    )}
                    <Button
                      onClick={() => handleUpdateStatus(selectedTransaction.id, "completed")}
                      disabled={loading}
                      className="flex-1 bg-green-500 hover:bg-green-600"
                    >
                      <Check className="mr-2 h-4 w-4" />
                      {tDynamic('admin_payments', 'approve_transaction', 'text', 'Approve Transaction')}
                    </Button>
                    <Button
                      onClick={() => handleUpdateStatus(selectedTransaction.id, "rejected")}
                      disabled={loading}
                      variant="destructive"
                      className="flex-1"
                    >
                      <X className="mr-2 h-4 w-4" />
                      {tDynamic('admin_payments', 'reject', 'text', 'Reject')}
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
