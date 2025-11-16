import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { ImageIcon, Loader2 } from "lucide-react";

interface ImageCompressionProgressProps {
  progress: number;
  fileName?: string;
}

export function ImageCompressionProgress({ progress, fileName }: ImageCompressionProgressProps) {
  const getStageMessage = (progress: number) => {
    if (progress < 30) return "Đang tải ảnh...";
    if (progress < 60) return "Đang nén ảnh...";
    if (progress < 90) return "Đang tối ưu hóa...";
    return "Hoàn tất!";
  };

  return (
    <Card className="p-4 bg-background/95 backdrop-blur-sm border-primary/20 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <ImageIcon className="w-5 h-5 text-primary" />
          </div>
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full flex items-center justify-center">
            <Loader2 className="w-3 h-3 text-primary-foreground animate-spin" />
          </div>
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">{getStageMessage(progress)}</p>
            <span className="text-xs text-muted-foreground font-mono">{Math.round(progress)}%</span>
          </div>
          {fileName && (
            <p className="text-xs text-muted-foreground truncate">{fileName}</p>
          )}
          <Progress value={progress} className="h-2" />
        </div>
      </div>
    </Card>
  );
}
