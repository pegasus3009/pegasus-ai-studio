import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, AlertCircle, CheckCircle, XCircle, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function AdminPromptRewriter() {
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<any>(null);

  const handleRewritePrompts = async () => {
    if (!confirm('Bạn có chắc muốn viết lại TẤT CẢ prompt trong Creative Styles?\n\nQuá trình này sẽ:\n1. Phân tích từng prompt\n2. Chuyển từ "mô tả nhân vật" → "mô tả phong cách"\n3. Cập nhật vào database\n\nThời gian: ~1-2 phút')) {
      return;
    }

    setIsProcessing(true);
    setResults(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      toast.info("Bắt đầu xử lý... Vui lòng chờ 1-2 phút");

      const { data, error } = await supabase.functions.invoke('rewrite-style-prompts', {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) {
        throw error;
      }

      setResults(data.results);
      
      toast.success(`✅ Hoàn thành! ${data.results.updated} prompt đã được viết lại`, {
        duration: 5000
      });

    } catch (error: any) {
      console.error('Rewrite error:', error);
      toast.error(`Lỗi: ${error.message || 'Không thể xử lý'}`);
    } finally {
      setIsProcessing(false);
    }
  };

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
        <Card>
          <CardHeader>
            <CardTitle>Viết lại Prompt Creative Styles</CardTitle>
            <CardDescription>
              Tự động chuyển đổi prompt từ "mô tả nhân vật cụ thể" sang "mô tả phong cách chung"
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Tại sao cần viết lại prompt?</AlertTitle>
              <AlertDescription className="space-y-2">
                <p><strong>Vấn đề hiện tại:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm">
                  <li>Prompt mô tả chi tiết nhân vật: "một người đàn ông tóc bạc, mặc áo da đỏ..."</li>
                  <li>AI hiểu: "Tạo ảnh GIỐNG mô tả này" → kết quả giống hệt template</li>
                  <li>AI từ chối nếu mâu thuẫn (ảnh nữ + prompt nam)</li>
                </ul>
                <p className="mt-2"><strong>Sau khi viết lại:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm">
                  <li>Prompt mô tả phong cách: "phong cách gothic, ánh sáng kịch tính, màu đỏ-xanh tương phản..."</li>
                  <li>AI hiểu: "Áp dụng PHONG CÁCH này lên ảnh người dùng"</li>
                  <li>Kết quả: giữ khuôn mặt người dùng + áp dụng đúng phong cách</li>
                </ul>
              </AlertDescription>
            </Alert>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h3 className="font-medium">Xử lý tự động bằng AI</h3>
                <p className="text-sm text-muted-foreground">
                  Sử dụng Lovable AI để phân tích và viết lại tất cả prompt
                </p>
              </div>
              <Button
                onClick={handleRewritePrompts}
                disabled={isProcessing}
                size="lg"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Đang xử lý...
                  </>
                ) : (
                  'Bắt đầu viết lại'
                )}
              </Button>
            </div>

            {results && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Kết quả xử lý</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-4 gap-4">
                    <div className="text-center p-3 border rounded-lg">
                      <div className="text-2xl font-bold">{results.total}</div>
                      <div className="text-xs text-muted-foreground">Tổng số</div>
                    </div>
                    <div className="text-center p-3 border rounded-lg border-green-500/50 bg-green-50 dark:bg-green-950">
                      <div className="text-2xl font-bold text-green-600">{results.updated}</div>
                      <div className="text-xs text-muted-foreground">Đã cập nhật</div>
                    </div>
                    <div className="text-center p-3 border rounded-lg border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950">
                      <div className="text-2xl font-bold text-yellow-600">{results.skipped}</div>
                      <div className="text-xs text-muted-foreground">Bỏ qua</div>
                    </div>
                    <div className="text-center p-3 border rounded-lg border-red-500/50 bg-red-50 dark:bg-red-950">
                      <div className="text-2xl font-bold text-red-600">{results.errors}</div>
                      <div className="text-xs text-muted-foreground">Lỗi</div>
                    </div>
                  </div>

                  <ScrollArea className="h-[400px] border rounded-lg p-4">
                    <div className="space-y-3">
                      {results.details?.map((detail: any, idx: number) => (
                        <div key={idx} className="p-3 border rounded-lg">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <div className="font-medium">{detail.name}</div>
                              <div className="text-xs text-muted-foreground mt-1">
                                ID: {detail.id}
                              </div>
                            </div>
                            {detail.status === 'updated' && (
                              <Badge variant="default" className="gap-1">
                                <CheckCircle className="w-3 h-3" />
                                Đã cập nhật
                              </Badge>
                            )}
                            {detail.status === 'skipped' && (
                              <Badge variant="secondary" className="gap-1">
                                <Info className="w-3 h-3" />
                                Bỏ qua
                              </Badge>
                            )}
                            {detail.status === 'error' && (
                              <Badge variant="destructive" className="gap-1">
                                <XCircle className="w-3 h-3" />
                                Lỗi
                              </Badge>
                            )}
                          </div>
                          
                          {detail.preview && (
                            <div className="text-xs text-muted-foreground mt-2 p-2 bg-muted/50 rounded">
                              <div className="flex justify-between text-[10px] mb-1">
                                <span>Trước: {detail.oldLength} ký tự</span>
                                <span>Sau: {detail.newLength} ký tự</span>
                              </div>
                              <div className="line-clamp-2">{detail.preview}</div>
                            </div>
                          )}
                          
                          {detail.reason && (
                            <div className="text-xs text-muted-foreground mt-2">
                              Lý do: {detail.reason}
                            </div>
                          )}
                          
                          {detail.error && (
                            <div className="text-xs text-red-600 mt-2">
                              Lỗi: {detail.error}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            )}
          </CardContent>
        </Card>

        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Cảnh báo</AlertTitle>
          <AlertDescription>
            Chức năng này sẽ CẬP NHẬT TẤT CẢ prompt trong database. Không thể hoàn tác!
            Hãy chắc chắn bạn đã backup database trước khi thực hiện.
          </AlertDescription>
        </Alert>
      </div>
    </AdminLayout>
  );
}