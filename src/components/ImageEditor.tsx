import { useEffect, useRef, useState } from "react";
import { Canvas as FabricCanvas, Image as FabricImage, filters } from "fabric";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Crop, RotateCw, Download, Check, X, Sun, Contrast } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

interface ImageEditorProps {
  imageUrl: string;
  onSave: (editedImageDataUrl: string) => void;
  onCancel: () => void;
}

export function ImageEditor({ imageUrl, onSave, onCancel }: ImageEditorProps) {
  const { language } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fabricCanvas, setFabricCanvas] = useState<FabricCanvas | null>(null);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [fabricImage, setFabricImage] = useState<FabricImage | null>(null);
  const [isCropMode, setIsCropMode] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = new FabricCanvas(canvasRef.current, {
      width: 800,
      height: 600,
      backgroundColor: "#f0f0f0",
    });

    setFabricCanvas(canvas);

    // Load image
    FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' }).then((img) => {
      if (!img) return;
      
      // Scale image to fit canvas
      const scale = Math.min(
        canvas.width! / (img.width || 1),
        canvas.height! / (img.height || 1)
      ) * 0.9;
      
      img.scale(scale);
      img.set({
        left: (canvas.width! - (img.width || 0) * scale) / 2,
        top: (canvas.height! - (img.height || 0) * scale) / 2,
      });

      canvas.add(img);
      canvas.renderAll();
      setFabricImage(img);
    });

    return () => {
      canvas.dispose();
    };
  }, [imageUrl]);

  const applyBrightness = (value: number) => {
    if (!fabricImage) return;
    setBrightness(value);
    
    const brightnessFilter = new filters.Brightness({ brightness: value / 100 });
    const contrastFilter = new filters.Contrast({ contrast: contrast / 100 });
    
    fabricImage.filters = [brightnessFilter, contrastFilter];
    fabricImage.applyFilters();
    fabricCanvas?.renderAll();
  };

  const applyContrast = (value: number) => {
    if (!fabricImage) return;
    setContrast(value);
    
    const brightnessFilter = new filters.Brightness({ brightness: brightness / 100 });
    const contrastFilter = new filters.Contrast({ contrast: value / 100 });
    
    fabricImage.filters = [brightnessFilter, contrastFilter];
    fabricImage.applyFilters();
    fabricCanvas?.renderAll();
  };

  const rotate = () => {
    if (!fabricImage) return;
    fabricImage.rotate((fabricImage.angle || 0) + 90);
    fabricCanvas?.renderAll();
  };

  const toggleCropMode = () => {
    if (!fabricImage) return;
    setIsCropMode(!isCropMode);
    fabricImage.set({ selectable: !isCropMode });
    fabricCanvas?.renderAll();
  };

  const handleSave = () => {
    if (!fabricCanvas) return;
    
    const dataUrl = fabricCanvas.toDataURL({
      format: 'png',
      quality: 1,
      multiplier: 1,
    });
    
    onSave(dataUrl);
    toast.success(language === "vi" ? "Đã lưu ảnh!" : "Image saved!");
  };

  const handleDownload = () => {
    if (!fabricCanvas) return;
    
    const dataUrl = fabricCanvas.toDataURL({
      format: 'png',
      quality: 1,
      multiplier: 1,
    });
    
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `edited-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success(language === "vi" ? "Đã tải ảnh!" : "Image downloaded!");
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        {/* Canvas */}
        <div className="flex justify-center border rounded-lg overflow-hidden bg-muted">
          <canvas ref={canvasRef} />
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Brightness */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4" />
              <Label>{language === "vi" ? "Độ sáng" : "Brightness"}</Label>
            </div>
            <Slider
              value={[brightness]}
              onValueChange={([value]) => applyBrightness(value)}
              min={-100}
              max={100}
              step={1}
              className="flex-1"
            />
            <span className="text-xs text-muted-foreground">{brightness}</span>
          </div>

          {/* Contrast */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Contrast className="w-4 h-4" />
              <Label>{language === "vi" ? "Độ tương phản" : "Contrast"}</Label>
            </div>
            <Slider
              value={[contrast]}
              onValueChange={([value]) => applyContrast(value)}
              min={-100}
              max={100}
              step={1}
              className="flex-1"
            />
            <span className="text-xs text-muted-foreground">{contrast}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={toggleCropMode}>
            <Crop className="w-4 h-4 mr-1" />
            {isCropMode ? (language === "vi" ? "Thoát Crop" : "Exit Crop") : (language === "vi" ? "Crop" : "Crop")}
          </Button>
          
          <Button variant="outline" size="sm" onClick={rotate}>
            <RotateCw className="w-4 h-4 mr-1" />
            {language === "vi" ? "Xoay 90°" : "Rotate 90°"}
          </Button>

          <Button variant="outline" size="sm" onClick={handleDownload}>
            <Download className="w-4 h-4 mr-1" />
            {language === "vi" ? "Tải xuống" : "Download"}
          </Button>

          <div className="flex-1" />

          <Button variant="outline" size="sm" onClick={onCancel}>
            <X className="w-4 h-4 mr-1" />
            {language === "vi" ? "Hủy" : "Cancel"}
          </Button>

          <Button size="sm" onClick={handleSave}>
            <Check className="w-4 h-4 mr-1" />
            {language === "vi" ? "Lưu" : "Save"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
