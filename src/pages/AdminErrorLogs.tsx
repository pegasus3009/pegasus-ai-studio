import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AlertCircle, CheckCircle, RefreshCw, Trash2, Eye, Wrench } from "lucide-react";
import { format } from "date-fns";

interface ErrorLog {
  id: string;
  user_id: string | null;
  error_message: string;
  error_stack: string | null;
  page_url: string;
  page_route: string | null;
  user_agent: string | null;
  created_at: string;
  is_resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  notes: string | null;
}

export default function AdminErrorLogs() {
  const { loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [logs, setLogs] = useState<ErrorLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<ErrorLog | null>(null);
  const [notes, setNotes] = useState("");
  const [filter, setFilter] = useState<"all" | "unresolved" | "resolved">("unresolved");

  useEffect(() => {
    if (!adminLoading) {
      fetchLogs();
    }
  }, [adminLoading, filter]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("error_logs")
        .select("*")
        .order("created_at", { ascending: false });

      if (filter === "unresolved") {
        query = query.eq("is_resolved", false);
      } else if (filter === "resolved") {
        query = query.eq("is_resolved", true);
      }

      const { data, error } = await query;

      if (error) throw error;
      setLogs(data || []);
    } catch (error) {
      console.error("Error fetching logs:", error);
      toast.error(t('admin_error_logs.error_loading'));
    } finally {
      setLoading(false);
    }
  };

  const markAsResolved = async (logId: string) => {
    try {
      const { error } = await supabase
        .from("error_logs")
        .update({
          is_resolved: true,
          resolved_at: new Date().toISOString(),
          notes: notes || null,
        })
        .eq("id", logId);

      if (error) throw error;

      toast.success(t('admin_error_logs.marked_resolved'));
      fetchLogs();
      setSelectedLog(null);
      setNotes("");
    } catch (error) {
      console.error("Error updating log:", error);
      toast.error(t('admin_error_logs.error_updating'));
    }
  };

  const checkAndFix = async (log: ErrorLog) => {
    // Auto-analyze error and provide solution
    let solution = "";
    const errorMsg = log.error_message.toLowerCase();
    
    if (errorMsg.includes("network") || errorMsg.includes("fetch")) {
      solution = "Network error - Check API endpoint and network connection";
    } else if (errorMsg.includes("undefined") || errorMsg.includes("null")) {
      solution = "Null reference - Add proper null checks before accessing properties";
    } else if (errorMsg.includes("permission") || errorMsg.includes("unauthorized")) {
      solution = "Permission error - Check RLS policies and authentication";
    } else if (errorMsg.includes("timeout")) {
      solution = "Timeout error - Optimize query or increase timeout duration";
    } else {
      solution = "Error detected - Review stack trace and error message for details";
    }
    
    setSelectedLog(log);
    setNotes(solution);
    
    toast.info(t('admin_error_logs.analysis_complete'));
  };

  const deleteLog = async (logId: string) => {
    if (!confirm(t('admin_error_logs.confirm_delete'))) return;

    try {
      const { error } = await supabase
        .from("error_logs")
        .delete()
        .eq("id", logId);

      if (error) throw error;

      toast.success(t('admin_error_logs.deleted'));
      fetchLogs();
      setSelectedLog(null);
    } catch (error) {
      console.error("Error deleting log:", error);
      toast.error(t('admin_error_logs.error_deleting'));
    }
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Error Logs</h1>
          <Button onClick={fetchLogs} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Làm mới
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
            size="sm"
          >
            Tất cả
          </Button>
          <Button
            variant={filter === "unresolved" ? "default" : "outline"}
            onClick={() => setFilter("unresolved")}
            size="sm"
          >
            Chưa xử lý
          </Button>
          <Button
            variant={filter === "resolved" ? "default" : "outline"}
            onClick={() => setFilter("resolved")}
            size="sm"
          >
            Đã xử lý
          </Button>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thời gian</TableHead>
                <TableHead>Trang</TableHead>
                <TableHead>Lỗi</TableHead>
                <TableHead>User ID</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Không có error logs
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap">
                      {format(new Date(log.created_at), "dd/MM/yyyy HH:mm")}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {log.page_route || log.page_url}
                    </TableCell>
                    <TableCell className="max-w-[300px] truncate">
                      {log.error_message}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.user_id ? log.user_id.substring(0, 8) + "..." : "Guest"}
                    </TableCell>
                    <TableCell>
                      {log.is_resolved ? (
                        <Badge variant="outline" className="gap-1">
                          <CheckCircle className="h-3 w-3" />
                          Đã xử lý
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <AlertCircle className="h-3 w-3" />
                          Chưa xử lý
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedLog(log)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {!log.is_resolved && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => checkAndFix(log)}
                        >
                          <Wrench className="h-4 w-4 mr-1" />
                          {t('admin_error_logs.check_fix')}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => deleteLog(log.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>

        <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Chi tiết Error Log</DialogTitle>
            </DialogHeader>
            {selectedLog && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Thời gian</label>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(selectedLog.created_at), "dd/MM/yyyy HH:mm:ss")}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Trang</label>
                  <p className="text-sm text-muted-foreground break-all">
                    {selectedLog.page_url}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Route</label>
                  <p className="text-sm text-muted-foreground">
                    {selectedLog.page_route || "N/A"}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">User ID</label>
                  <p className="text-sm text-muted-foreground font-mono">
                    {selectedLog.user_id || "Guest"}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Error Message</label>
                  <p className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                    {selectedLog.error_message}
                  </p>
                </div>
                {selectedLog.error_stack && (
                  <div>
                    <label className="text-sm font-medium">Stack Trace</label>
                    <pre className="text-xs text-muted-foreground bg-muted p-3 rounded-md overflow-x-auto">
                      {selectedLog.error_stack}
                    </pre>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium">User Agent</label>
                  <p className="text-xs text-muted-foreground">
                    {selectedLog.user_agent || "N/A"}
                  </p>
                </div>
                {selectedLog.notes && (
                  <div>
                    <label className="text-sm font-medium">Ghi chú</label>
                    <p className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                      {selectedLog.notes}
                    </p>
                  </div>
                )}
                {!selectedLog.is_resolved && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Thêm ghi chú (tùy chọn)</label>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Nhập ghi chú về cách xử lý lỗi này..."
                      rows={3}
                    />
                    <Button
                      onClick={() => markAsResolved(selectedLog.id)}
                      className="w-full"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Đánh dấu đã xử lý
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
