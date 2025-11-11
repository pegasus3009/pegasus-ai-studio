import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  RefreshCw,
  Eye,
  Calendar
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";

interface VietQRLog {
  id: string;
  transaction_id: string | null;
  check_type: string;
  status: string;
  vietqr_response: any;
  matched_bank_transaction: any;
  error_message: string | null;
  checked_by: string;
  created_at: string;
  payment_transactions: {
    id: string;
    amount: number;
    subscription_plan: string;
    user_id: string;
  } | null;
}

export default function AdminVietQRLogs() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState<VietQRLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<VietQRLog | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAdminAndFetch();
  }, [user, navigate]);

  const checkAdminAndFetch = async () => {
    if (!user) return;

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (!roleData || roleData.role !== "admin") {
      toast.error("Bạn không có quyền truy cập trang này");
      navigate("/");
      return;
    }

    fetchLogs();
  };

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("vietqr_transaction_logs")
        .select(`
          *,
          payment_transactions (
            id,
            amount,
            subscription_plan,
            user_id
          )
        `)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      setLogs(data || []);
    } catch (error) {
      console.error("Error fetching logs:", error);
      toast.error("Không thể tải logs");
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "success":
        return (
          <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Thành công
          </Badge>
        );
      case "failed":
        return (
          <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="h-3 w-3 mr-1" />
            Thất bại
          </Badge>
        );
      case "no_match":
        return (
          <Badge className="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <AlertCircle className="h-3 w-3 mr-1" />
            Không khớp
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getCheckTypeBadge = (checkType: string) => {
    switch (checkType) {
      case "webhook":
        return <Badge variant="default">Webhook</Badge>;
      case "manual":
        return <Badge variant="secondary">Thủ công</Badge>;
      case "auto":
        return <Badge variant="outline">Tự động</Badge>;
      default:
        return <Badge variant="outline">{checkType}</Badge>;
    }
  };

  const viewDetails = (log: VietQRLog) => {
    setSelectedLog(log);
    setDetailsOpen(true);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">VietQR Transaction Logs</h1>
            <p className="text-muted-foreground">
              Theo dõi chi tiết các lần kiểm tra giao dịch VietQR
            </p>
          </div>
          <Button onClick={fetchLogs} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        </div>

        <Card className="p-6">
          {loading ? (
            <div className="text-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
              <p className="text-muted-foreground mt-2">Đang tải logs...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
              <p className="text-muted-foreground">Chưa có log nào</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Số tiền</TableHead>
                    <TableHead>Gói</TableHead>
                    <TableHead>Kiểm tra bởi</TableHead>
                    <TableHead className="text-right">Hành động</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-sm">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          {format(new Date(log.created_at), "dd/MM/yyyy HH:mm:ss")}
                        </div>
                      </TableCell>
                      <TableCell>{getCheckTypeBadge(log.check_type)}</TableCell>
                      <TableCell>{getStatusBadge(log.status)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {log.transaction_id ? log.transaction_id.substring(0, 8) : "N/A"}
                      </TableCell>
                      <TableCell>
                        {log.payment_transactions?.amount 
                          ? new Intl.NumberFormat("vi-VN", {
                              style: "currency",
                              currency: "VND",
                            }).format(log.payment_transactions.amount)
                          : "N/A"}
                      </TableCell>
                      <TableCell>
                        {log.payment_transactions?.subscription_plan || "N/A"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{log.checked_by}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => viewDetails(log)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      {/* Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Chi tiết Log</DialogTitle>
            <DialogDescription>
              Thông tin chi tiết về lần kiểm tra giao dịch
            </DialogDescription>
          </DialogHeader>
          
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Thời gian</p>
                  <p className="text-sm">
                    {format(new Date(selectedLog.created_at), "dd/MM/yyyy HH:mm:ss")}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Trạng thái</p>
                  <div className="mt-1">{getStatusBadge(selectedLog.status)}</div>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Loại kiểm tra</p>
                  <div className="mt-1">{getCheckTypeBadge(selectedLog.check_type)}</div>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Kiểm tra bởi</p>
                  <p className="text-sm">{selectedLog.checked_by}</p>
                </div>
              </div>

              {selectedLog.error_message && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
                  <p className="text-sm font-medium text-red-800 dark:text-red-200">
                    Lỗi
                  </p>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                    {selectedLog.error_message}
                  </p>
                </div>
              )}

              {selectedLog.matched_bank_transaction && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">
                    Giao dịch ngân hàng khớp
                  </p>
                  <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto">
                    {JSON.stringify(selectedLog.matched_bank_transaction, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.vietqr_response && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">
                    VietQR Response
                  </p>
                  <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto">
                    {JSON.stringify(selectedLog.vietqr_response, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.payment_transactions && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">
                    Thông tin giao dịch
                  </p>
                  <div className="bg-muted p-3 rounded-lg text-sm space-y-1">
                    <p><strong>ID:</strong> {selectedLog.payment_transactions.id}</p>
                    <p>
                      <strong>Số tiền:</strong>{" "}
                      {new Intl.NumberFormat("vi-VN", {
                        style: "currency",
                        currency: "VND",
                      }).format(selectedLog.payment_transactions.amount)}
                    </p>
                    <p><strong>Gói:</strong> {selectedLog.payment_transactions.subscription_plan}</p>
                    <p><strong>User ID:</strong> {selectedLog.payment_transactions.user_id}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
