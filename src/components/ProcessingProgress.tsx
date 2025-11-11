import { Progress } from "@/components/ui/progress";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

interface ProcessingProgressProps {
  isProcessing: boolean;
  onProgressUpdate?: (progress: number) => void;
  estimatedTime?: string;
}

export function ProcessingProgress({ isProcessing, onProgressUpdate, estimatedTime = "30-60 giây" }: ProcessingProgressProps) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");

  useEffect(() => {
    if (!isProcessing) {
      setProgress(0);
      setStage("");
      return;
    }

    // Simulate realistic processing stages
    const stages = [
      { progress: 10, stage: "Đang nén và tải ảnh lên...", duration: 800 },
      { progress: 25, stage: "Đang phân tích ảnh...", duration: 1200 },
      { progress: 40, stage: "Đang xử lý với AI...", duration: 2000 },
      { progress: 60, stage: "Đang tối ưu hóa...", duration: 1500 },
      { progress: 80, stage: "Đang hoàn thiện...", duration: 1000 },
      { progress: 95, stage: "Gần xong rồi...", duration: 800 },
    ];

    let currentIndex = 0;
    let interval: NodeJS.Timeout;

    const updateStage = () => {
      if (currentIndex < stages.length) {
        const current = stages[currentIndex];
        setProgress(current.progress);
        setStage(current.stage);
        onProgressUpdate?.(current.progress);
        
        currentIndex++;
        interval = setTimeout(updateStage, current.duration);
      }
    };

    updateStage();

    return () => {
      if (interval) clearTimeout(interval);
    };
  }, [isProcessing, onProgressUpdate]);

  if (!isProcessing) return null;

  return (
    <div className="w-full animate-fade-in">
      <div className="text-center mb-4">
        <div className="relative w-20 h-20 mx-auto mb-3">
          <img 
            src="/pegasus-logo.jpg" 
            alt="Processing" 
            className="w-full h-full object-contain animate-spin-slow"
          />
          <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full animate-pulse" />
        </div>
        <p className="text-sm font-medium text-foreground mb-2">{stage}</p>
        <p className="text-xs text-muted-foreground mb-3">Ước tính: {estimatedTime}</p>
        <Progress value={progress} className="mb-2" />
        <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
      </div>
    </div>
  );
}
