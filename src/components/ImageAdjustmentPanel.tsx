import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";

interface ImageAdjustmentPanelProps {
  originalImage: string;
  onAdjust: (adjustments: AdjustmentParams) => void;
}

export interface AdjustmentParams {
  brightness: number;
  contrast: number;
  saturation: number;
}

export function ImageAdjustmentPanel({ originalImage, onAdjust }: ImageAdjustmentPanelProps) {
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);

  const handleApply = () => {
    onAdjust({ brightness, contrast, saturation });
  };

  const handleReset = () => {
    setBrightness(0);
    setContrast(0);
    setSaturation(0);
    onAdjust({ brightness: 0, contrast: 0, saturation: 0 });
  };

  return (
    <Card className="p-6 space-y-6">
      <h3 className="font-semibold text-lg">Tinh chỉnh ảnh</h3>
      
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between">
            <Label>Độ sáng</Label>
            <span className="text-sm text-muted-foreground">{brightness}</span>
          </div>
          <Slider
            value={[brightness]}
            onValueChange={([v]) => setBrightness(v)}
            min={-100}
            max={100}
            step={1}
            className="w-full"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between">
            <Label>Độ tương phản</Label>
            <span className="text-sm text-muted-foreground">{contrast}</span>
          </div>
          <Slider
            value={[contrast]}
            onValueChange={([v]) => setContrast(v)}
            min={-100}
            max={100}
            step={1}
            className="w-full"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between">
            <Label>Độ bão hòa</Label>
            <span className="text-sm text-muted-foreground">{saturation}</span>
          </div>
          <Slider
            value={[saturation]}
            onValueChange={([v]) => setSaturation(v)}
            min={-100}
            max={100}
            step={1}
            className="w-full"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <Button onClick={handleApply} className="flex-1">
          Áp dụng
        </Button>
        <Button onClick={handleReset} variant="outline" className="flex-1">
          Đặt lại
        </Button>
      </div>
    </Card>
  );
}
