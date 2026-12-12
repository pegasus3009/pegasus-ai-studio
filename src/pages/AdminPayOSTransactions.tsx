import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, RefreshCw, ExternalLink, Search } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

interface PaymentTransaction {
  id: string;
  user_id: string;
  subscription_plan: string;
  amount: number;
  status: string;
  payment_method: string;
  created_at: string;
  updated_at: string;
  bank_info: {
    payos_order_code?: number;
    payos_payment_url?: string;
    payos_status?: string;
    completed_at?: string;
  } | null;
  admin_note?: string;
}

export default function AdminPayOSTransactions() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTransaction, setSelectedTransaction] = useState<PaymentTransaction | null>(null);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [refundNote, setRefundNote] = useState("");
  const [refundLoading, setRefundLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAdminAndFetch();
  }, [user, navigate]);

  const checkAdminAndFetch = async () => {
    if (!user) return;

    const { data: roleData } = await supabase.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });

    if (!roleData) {
      toast.error(t('admin_payos.no_permission', 'Bạn không có quyền truy cập trang này'));
      navigate("/");
      return;
    }

    fetchTransactions();
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("payment_transactions")
        .select("*")
        .eq("payment_method", "bank_transfer")
        .not("bank_info->>payos_order_code", "is", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setTransactions(data as any || []);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      toast.error(t('admin_payos.fetch_error', 'Lỗi khi tải danh sách giao dịch'));
    } finally {
      setLoading(false);
    }
  };

  const handleRefund = async () => {
    if (!selectedTransaction) return;

    setRefundLoading(true);
    try {
      // Call admin-refund edge function with service_role access
      const { data, error } = await supabase.functions.invoke("admin-refund", {
        body: {
          transactionId: selectedTransaction.id,
          refundNote: refundNote,
        },
      });

      if (error) throw error;

      if (!data?.success) {
        throw new Error(data?.error || "Refund failed");
      }

      toast.success(`${t('admin_payos.refund_success', 'Đã hoàn tiền thành công')} - ${t('admin_payos.credits_deducted', 'Trừ {{count}} credits').replace('{{count}}', data.creditsRefunded)}`);
      setRefundDialogOpen(false);
      setRefundNote("");
      fetchTransactions();
    } catch (error) {
      console.error("Error refunding:", error);
      toast.error(error instanceof Error ? error.message : t('admin_payos.refund_error', 'Lỗi khi hoàn tiền'));
    } finally {
      setRefundLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      completed: "default",
      pending: "secondary",
      failed: "destructive",
      rejected: "destructive",
      expired: "outline",
      refunded: "outline",
    };

    const labels: Record<string, string> = {
      completed: t('admin_payos.status_completed', 'Thành công'),
      pending: t('admin_payos.status_pending', 'Chờ xử lý'),
      failed: t('admin_payos.status_failed', 'Thất bại'),
      rejected: 'Thất bại / Failed',
      expired: 'Hết hạn / Expired',
      refunded: t('admin_payos.status_refunded', 'Đã hoàn tiền'),
    };

    return (
      <Badge variant={variants[status] || "outline"}>
        {labels[status] || status}
      </Badge>
    );
  };

  const filteredTransactions = transactions.filter((t) => {
    const search = searchTerm.toLowerCase();
    return (
      t.subscription_plan.toLowerCase().includes(search) ||
      t.bank_info?.payos_order_code?.toString().includes(search) ||
      t.user_id.toLowerCase().includes(search) ||
      t.status.toLowerCase().includes(search)
    );
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{t('admin_payos.title', 'Giao dịch PayOS')}</h1>
            <p className="text-muted-foreground">
              {t('admin_payos.subtitle', 'Quản lý tất cả giao dịch thanh toán qua PayOS')}
            </p>
          </div>
          <Button onClick={fetchTransactions} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('admin_payos.refresh', 'Làm mới')}
          </Button>
        </div>

        <Card className="p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('admin_payos.search_placeholder', 'Tìm kiếm theo gói, mã đơn, user ID, trạng thái...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {t('admin_payos.no_transactions', 'Không có giao dịch nào')}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('admin_payos.order_code', 'Mã đơn')}</TableHead>
                    <TableHead>{t('admin_payos.package', 'Gói')}</TableHead>
                    <TableHead>{t('admin_payos.amount', 'Số tiền')}</TableHead>
                    <TableHead>{t('admin_payos.status', 'Trạng thái')}</TableHead>
                    <TableHead>PayOS Status</TableHead>
                    <TableHead>{t('admin_payos.created_date', 'Ngày tạo')}</TableHead>
                    <TableHead>{t('admin_payos.actions', 'Thao tác')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((transaction) => (
                    <TableRow key={transaction.id}>
                      <TableCell className="font-mono text-sm">
                        {transaction.bank_info?.payos_order_code || "N/A"}
                      </TableCell>
                      <TableCell>{transaction.subscription_plan}</TableCell>
                      <TableCell>
                        {transaction.amount.toLocaleString("vi-VN")} VND
                      </TableCell>
                      <TableCell>{getStatusBadge(transaction.status)}</TableCell>
                      <TableCell>
                        {transaction.bank_info?.payos_status ? (
                          <Badge variant="outline">
                            {transaction.bank_info.payos_status}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {new Date(transaction.created_at).toLocaleString("vi-VN")}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {transaction.bank_info?.payos_payment_url && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                window.open(
                                  transaction.bank_info?.payos_payment_url,
                                  "_blank"
                                )
                              }
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          )}
                          {transaction.status === "completed" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedTransaction(transaction);
                                setRefundDialogOpen(true);
                              }}
                            >
                              {t('admin_payos.refund', 'Hoàn tiền')}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>

        <Dialog open={refundDialogOpen} onOpenChange={setRefundDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin_payos.refund_confirm_title', 'Xác nhận hoàn tiền')}</DialogTitle>
              <DialogDescription>
                {t('admin_payos.refund_confirm_desc', 'Hoàn tiền cho giao dịch')}{" "}
                {selectedTransaction?.bank_info?.payos_order_code}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="p-4 bg-secondary/50 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">{t('admin_payos.package', 'Gói')}:</span>
                  <span className="font-semibold">
                    {selectedTransaction?.subscription_plan}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">{t('admin_payos.amount', 'Số tiền')}:</span>
                  <span className="font-semibold">
                    {selectedTransaction?.amount.toLocaleString("vi-VN")} VND
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t('admin_payos.refund_note_label', 'Ghi chú (bắt buộc)')}</label>
                <Textarea
                  value={refundNote}
                  onChange={(e) => setRefundNote(e.target.value)}
                  placeholder={t('admin_payos.refund_note_placeholder', 'Lý do hoàn tiền...')}
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setRefundDialogOpen(false)}
                disabled={refundLoading}
              >
                {t('admin_payos.cancel', 'Hủy')}
              </Button>
              <Button
                onClick={handleRefund}
                disabled={!refundNote.trim() || refundLoading}
              >
                {refundLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t('admin_payos.confirm_refund', 'Xác nhận hoàn tiền')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
