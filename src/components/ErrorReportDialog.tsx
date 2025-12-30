import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface ErrorReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  errorInfo: {
    type: string;
    message: string;
    featureName: string;
    errorCode?: string;
  };
  language: string;
}

export function ErrorReportDialog({
  open,
  onOpenChange,
  errorInfo,
  language,
}: ErrorReportDialogProps) {
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleSendReport = async () => {
    setIsSending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { error } = await supabase.functions.invoke("report-error", {
        body: {
          errorType: errorInfo.type,
          errorMessage: errorInfo.message,
          errorCode: errorInfo.errorCode,
          featureName: errorInfo.featureName,
          additionalDetails,
          language,
          userAgent: navigator.userAgent,
          pageUrl: window.location.href,
        },
        headers: session?.access_token ? {
          Authorization: `Bearer ${session.access_token}`,
        } : undefined,
      });

      if (error) throw error;

      toast.success(
        language === "vi"
          ? "Đã gửi báo cáo lỗi cho Admin. Chúng tôi sẽ xử lý sớm nhất!"
          : "Error report sent to Admin. We will handle it as soon as possible!"
      );
      
      setAdditionalDetails("");
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error sending report:", error);
      toast.error(
        language === "vi"
          ? "Không thể gửi báo cáo. Vui lòng thử lại sau."
          : "Failed to send report. Please try again later."
      );
    } finally {
      setIsSending(false);
    }
  };

  const getErrorTypeLabel = (type: string) => {
    const labels: Record<string, { vi: string; en: string }> = {
      insufficient_credits: { vi: "Hết Credits", en: "Out of Credits" },
      quota_exhausted: { vi: "Hết Quota", en: "Quota Exhausted" },
      rate_limit: { vi: "Quá Tải", en: "Rate Limited" },
      ai_quota: { vi: "Quota AI", en: "AI Quota" },
      daily_limit: { vi: "Giới Hạn Ngày", en: "Daily Limit" },
      unknown: { vi: "Lỗi Không Xác Định", en: "Unknown Error" },
    };
    return labels[type]?.[language as "vi" | "en"] || type;
  };

  const getErrorTypeBadgeVariant = (type: string): "destructive" | "secondary" | "outline" => {
    switch (type) {
      case "insufficient_credits":
      case "quota_exhausted":
        return "destructive";
      case "rate_limit":
      case "ai_quota":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            {language === "vi" ? "Báo cáo lỗi cho Admin" : "Report Error to Admin"}
          </DialogTitle>
          <DialogDescription>
            {language === "vi"
              ? "Gửi thông tin lỗi để chúng tôi xử lý kịp thời"
              : "Send error information so we can handle it promptly"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Error Info */}
          <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {language === "vi" ? "Loại lỗi:" : "Error Type:"}
              </span>
              <Badge variant={getErrorTypeBadgeVariant(errorInfo.type)}>
                {getErrorTypeLabel(errorInfo.type)}
              </Badge>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {language === "vi" ? "Tính năng:" : "Feature:"}
              </span>
              <span className="text-sm">{errorInfo.featureName}</span>
            </div>

            {errorInfo.errorCode && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">
                  {language === "vi" ? "Mã lỗi:" : "Error Code:"}
                </span>
                <code className="text-xs bg-background px-2 py-1 rounded">
                  {errorInfo.errorCode}
                </code>
              </div>
            )}

            <div className="pt-2 border-t border-border">
              <span className="text-sm font-medium text-muted-foreground block mb-1">
                {language === "vi" ? "Thông báo:" : "Message:"}
              </span>
              <p className="text-sm">{errorInfo.message}</p>
            </div>
          </div>

          {/* Additional Details */}
          <div className="space-y-2">
            <Label htmlFor="additional-details">
              {language === "vi"
                ? "Mô tả thêm (tùy chọn)"
                : "Additional Details (optional)"}
            </Label>
            <Textarea
              id="additional-details"
              value={additionalDetails}
              onChange={(e) => setAdditionalDetails(e.target.value)}
              placeholder={
                language === "vi"
                  ? "Bạn đang làm gì khi gặp lỗi? Có thông tin gì thêm muốn chia sẻ?"
                  : "What were you doing when the error occurred? Any additional information?"
              }
              rows={4}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSending}
          >
            {language === "vi" ? "Đóng" : "Close"}
          </Button>
          <Button onClick={handleSendReport} disabled={isSending}>
            {isSending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {language === "vi" ? "Đang gửi..." : "Sending..."}
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-2" />
                {language === "vi" ? "Gửi cho Admin" : "Send to Admin"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
