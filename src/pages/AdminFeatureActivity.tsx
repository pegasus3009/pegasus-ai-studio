import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Search, Eye, CheckCircle, AlertTriangle, XCircle, Clock, RefreshCw, Activity, Image, Zap, Sparkles, Wand2, Copy } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface FeatureLog {
  id: string;
  user_id: string | null;
  feature_name: string;
  action: string;
  status: string;
  error_type: string | null;
  error_message: string | null;
  error_suggestion: string | null;
  prompt: string | null;
  metadata: any;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  admin_notes: string | null;
}

interface FeatureStats {
  feature_name: string;
  total_count: number;
  success_count: number;
  error_count: number;
  report_count: number;
}

export default function AdminFeatureActivity() {
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { language } = useLanguage();
  const [logs, setLogs] = useState<FeatureLog[]>([]);
  const [stats, setStats] = useState<FeatureStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<FeatureLog | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [filter, setFilter] = useState({
    status: "all",
    feature: "all",
    errorType: "all",
  });
  const [searchTerm, setSearchTerm] = useState("");

  const analyzeSelectedLog = async () => {
    if (!selectedLog) return;
    setAnalysisLoading(true);
    setAnalysisResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-feature-error", {
        body: { logId: selectedLog.id, language },
      });
      if (error) throw error;
      setAnalysisResult(data?.analysis_text || data?.analysis || null);
      toast.success(language === "vi" ? "Đã phân tích xong" : "Analysis complete");
    } catch (err: any) {
      console.error("Analyze error:", err);
      toast.error(language === "vi" ? "Không thể phân tích lỗi" : "Failed to analyze");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const copyAnalysis = async () => {
    if (!analysisResult) return;
    try {
      await navigator.clipboard.writeText(analysisResult);
      toast.success(language === "vi" ? "Đã copy nội dung" : "Copied");
    } catch {
      toast.error(language === "vi" ? "Không thể copy" : "Copy failed");
    }
  };

  useEffect(() => {
    if (!adminLoading && isAdmin) {
      fetchLogs();
      fetchStats();
    }
  }, [adminLoading, isAdmin, filter]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("feature_activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      if (filter.status !== "all") {
        query = query.eq("status", filter.status);
      }
      if (filter.feature !== "all") {
        query = query.eq("feature_name", filter.feature);
      }
      if (filter.errorType !== "all") {
        query = query.eq("error_type", filter.errorType);
      }

      const { data, error } = await query;
      if (error) throw error;
      setLogs(data || []);
    } catch (error: any) {
      console.error("Error fetching logs:", error);
      toast.error("Không thể tải logs");
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      // Get stats grouped by feature
      const { data, error } = await supabase
        .from("feature_activity_logs")
        .select("feature_name, status")
        .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

      if (error) throw error;

      // Calculate stats
      const statsMap = new Map<string, FeatureStats>();
      (data || []).forEach((log: any) => {
        const existing = statsMap.get(log.feature_name) || {
          feature_name: log.feature_name,
          total_count: 0,
          success_count: 0,
          error_count: 0,
          report_count: 0,
        };
        existing.total_count++;
        if (log.status === "success") existing.success_count++;
        if (log.status === "error") existing.error_count++;
        if (log.status === "reported") existing.report_count++;
        statsMap.set(log.feature_name, existing);
      });

      setStats(Array.from(statsMap.values()));
    } catch (error: any) {
      console.error("Error fetching stats:", error);
    }
  };

  const markAsResolved = async (logId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from("feature_activity_logs")
        .update({
          resolved_at: new Date().toISOString(),
          resolved_by: user?.id,
          admin_notes: adminNotes || null,
        })
        .eq("id", logId);

      if (error) throw error;
      toast.success("Đã đánh dấu đã xử lý");
      setSelectedLog(null);
      setAdminNotes("");
      fetchLogs();
    } catch (error: any) {
      console.error("Error marking as resolved:", error);
      toast.error("Không thể cập nhật");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "success":
        return <Badge className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />Thành công</Badge>;
      case "error":
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Lỗi</Badge>;
      case "reported":
        return <Badge className="bg-orange-500"><AlertTriangle className="w-3 h-3 mr-1" />Báo cáo</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getErrorTypeBadge = (errorType: string | null) => {
    if (!errorType) return null;
    const colors: Record<string, string> = {
      content_policy: "bg-purple-500",
      rate_limit: "bg-yellow-500",
      credits: "bg-blue-500",
      timeout: "bg-gray-500",
      region: "bg-pink-500",
      unknown: "bg-red-500",
    };
    const labels: Record<string, string> = {
      content_policy: "Nội dung",
      rate_limit: "Quá tải",
      credits: "Credits",
      timeout: "Timeout",
      region: "Vùng",
      unknown: "Không rõ",
    };
    return (
      <Badge className={colors[errorType] || "bg-gray-500"}>
        {labels[errorType] || errorType}
      </Badge>
    );
  };

  const getFeatureIcon = (feature: string) => {
    if (feature.includes("collection")) return <Sparkles className="w-4 h-4" />;
    if (feature.includes("style")) return <Zap className="w-4 h-4" />;
    return <Image className="w-4 h-4" />;
  };

  const filteredLogs = logs.filter(log => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      log.feature_name?.toLowerCase().includes(search) ||
      log.error_message?.toLowerCase().includes(search) ||
      log.prompt?.toLowerCase().includes(search)
    );
  });

  if (adminLoading) {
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Activity className="w-6 h-6" />
              Hoạt động tính năng
            </h1>
            <p className="text-muted-foreground">
              Theo dõi hoạt động và lỗi của các tính năng tạo ảnh
            </p>
          </div>
          <Button onClick={() => { fetchLogs(); fetchStats(); }} variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Làm mới
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <Card key={stat.feature_name}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  {getFeatureIcon(stat.feature_name)}
                  {stat.feature_name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="text-2xl font-bold">{stat.total_count}</div>
                  <div className="flex gap-2 text-xs">
                    <span className="text-green-500">{stat.success_count} ✓</span>
                    <span className="text-red-500">{stat.error_count} ✗</span>
                    {stat.report_count > 0 && (
                      <span className="text-orange-500">{stat.report_count} ⚠</span>
                    )}
                  </div>
                </div>
                <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-green-500" 
                    style={{ width: `${(stat.success_count / stat.total_count) * 100}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Tìm kiếm..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={filter.status} onValueChange={(v) => setFilter({ ...filter, status: v })}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả</SelectItem>
                  <SelectItem value="success">Thành công</SelectItem>
                  <SelectItem value="error">Lỗi</SelectItem>
                  <SelectItem value="reported">Báo cáo</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filter.feature} onValueChange={(v) => setFilter({ ...filter, feature: v })}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Tính năng" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả tính năng</SelectItem>
                  <SelectItem value="collection_generator">Bộ sưu tập</SelectItem>
                  <SelectItem value="style_preview">Style Preview</SelectItem>
                  <SelectItem value="process_image">Xử lý ảnh</SelectItem>
                  <SelectItem value="text_to_image">Text to Image</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filter.errorType} onValueChange={(v) => setFilter({ ...filter, errorType: v })}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Loại lỗi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả</SelectItem>
                  <SelectItem value="content_policy">Nội dung</SelectItem>
                  <SelectItem value="rate_limit">Quá tải</SelectItem>
                  <SelectItem value="credits">Credits</SelectItem>
                  <SelectItem value="timeout">Timeout</SelectItem>
                  <SelectItem value="region">Vùng</SelectItem>
                  <SelectItem value="unknown">Không rõ</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Logs Table */}
        <Card>
          <CardHeader>
            <CardTitle>Lịch sử hoạt động</CardTitle>
            <CardDescription>
              {filteredLogs.length} bản ghi
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Tính năng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Loại lỗi</TableHead>
                    <TableHead>Thông báo</TableHead>
                    <TableHead>Đã xử lý</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => (
                    <TableRow key={log.id} className={log.status === "error" || log.status === "reported" ? "bg-destructive/5" : ""}>
                      <TableCell className="text-xs">
                        {format(new Date(log.created_at), "dd/MM HH:mm")}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getFeatureIcon(log.feature_name)}
                          <span className="text-sm">{log.feature_name}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(log.status)}</TableCell>
                      <TableCell>{getErrorTypeBadge(log.error_type)}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-sm">
                        {log.error_message || "-"}
                      </TableCell>
                      <TableCell>
                        {log.resolved_at ? (
                          <Badge variant="outline" className="text-green-500">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Đã xử lý
                          </Badge>
                        ) : log.status === "error" || log.status === "reported" ? (
                          <Badge variant="outline" className="text-yellow-500">
                            <Clock className="w-3 h-3 mr-1" />
                            Chờ xử lý
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                               onClick={() => {
                                 setSelectedLog(log);
                                 setAdminNotes(log.admin_notes || "");
                                 setAnalysisResult(null);
                               }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>Chi tiết log</DialogTitle>
                            </DialogHeader>
                            {selectedLog && (
                              <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <label className="text-sm font-medium">Tính năng</label>
                                    <p className="text-sm text-muted-foreground">{selectedLog.feature_name}</p>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">Trạng thái</label>
                                    <div className="mt-1">{getStatusBadge(selectedLog.status)}</div>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">Loại lỗi</label>
                                    <div className="mt-1">{getErrorTypeBadge(selectedLog.error_type) || "-"}</div>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">Thời gian</label>
                                    <p className="text-sm text-muted-foreground">
                                      {format(new Date(selectedLog.created_at), "dd/MM/yyyy HH:mm:ss")}
                                    </p>
                                  </div>
                                </div>

                                {selectedLog.error_message && (
                                  <div>
                                    <label className="text-sm font-medium">Thông báo lỗi</label>
                                    <p className="text-sm text-destructive mt-1">{selectedLog.error_message}</p>
                                  </div>
                                )}

                                {selectedLog.error_suggestion && (
                                  <div>
                                    <label className="text-sm font-medium">Gợi ý</label>
                                    <p className="text-sm text-muted-foreground mt-1">{selectedLog.error_suggestion}</p>
                                  </div>
                                )}

                                {selectedLog.prompt && (
                                  <div>
                                    <label className="text-sm font-medium">Prompt</label>
                                    <p className="text-sm text-muted-foreground mt-1 p-2 bg-muted rounded max-h-32 overflow-y-auto">
                                      {selectedLog.prompt}
                                    </p>
                                  </div>
                                )}

                                {selectedLog.user_id && (
                                  <div>
                                    <label className="text-sm font-medium">User ID</label>
                                    <p className="text-sm text-muted-foreground font-mono">{selectedLog.user_id}</p>
                                  </div>
                                )}

                                {!selectedLog.resolved_at && (selectedLog.status === "error" || selectedLog.status === "reported") && (
                                  <div className="space-y-3 pt-4 border-t">
                                    <div className="flex items-center justify-between gap-2">
                                      <label className="text-sm font-medium">Phân tích lỗi</label>
                                      <div className="flex gap-2">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          onClick={analyzeSelectedLog}
                                          disabled={analysisLoading}
                                        >
                                          {analysisLoading ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                          ) : (
                                            <Wand2 className="w-4 h-4" />
                                          )}
                                          <span className="ml-2">Phân tích</span>
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          onClick={copyAnalysis}
                                          disabled={!analysisResult}
                                        >
                                          <Copy className="w-4 h-4" />
                                          <span className="ml-2">Copy</span>
                                        </Button>
                                      </div>
                                    </div>

                                    {analysisResult && (
                                      <div className="text-sm whitespace-pre-wrap bg-muted rounded p-3 max-h-64 overflow-y-auto">
                                        {analysisResult}
                                      </div>
                                    )}

                                    <div className="space-y-2">
                                      <label className="text-sm font-medium">Ghi chú admin</label>
                                      <Textarea
                                        value={adminNotes}
                                        onChange={(e) => setAdminNotes(e.target.value)}
                                        placeholder="Ghi chú về cách xử lý..."
                                        rows={3}
                                      />
                                      <Button onClick={() => markAsResolved(selectedLog.id)} className="w-full">
                                        <CheckCircle className="w-4 h-4 mr-2" />
                                        Đánh dấu đã xử lý
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {selectedLog.resolved_at && (
                                  <div className="pt-4 border-t">
                                    <Badge className="bg-green-500">
                                      <CheckCircle className="w-3 h-3 mr-1" />
                                      Đã xử lý lúc {format(new Date(selectedLog.resolved_at), "dd/MM/yyyy HH:mm")}
                                    </Badge>
                                    {selectedLog.admin_notes && (
                                      <p className="text-sm text-muted-foreground mt-2">{selectedLog.admin_notes}</p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
