import { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { pipeline, env } from '@huggingface/transformers';

// Configure transformers.js
env.allowLocalModels = false;
env.useBrowserCache = true;

interface DetectedFace {
  id: string;
  box: { x: number; y: number; width: number; height: number };
  score: number;
  preserved: boolean;
}

interface FaceDetectionPreviewProps {
  imageUrl: string;
  onConfirm: (faces: DetectedFace[]) => void;
  onCancel: () => void;
  preserveFace: boolean;
}

export const FaceDetectionPreview = ({ 
  imageUrl, 
  onConfirm, 
  onCancel,
  preserveFace 
}: FaceDetectionPreviewProps) => {
  const [isDetecting, setIsDetecting] = useState(false);
  const [faces, setFaces] = useState<DetectedFace[]>([]);
  const [imageLoaded, setImageLoaded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imageUrl && imageLoaded) {
      detectFaces();
    }
  }, [imageUrl, imageLoaded]);

  useEffect(() => {
    if (faces.length > 0) {
      drawFaces();
    }
  }, [faces]);

  const detectFaces = async () => {
    setIsDetecting(true);
    try {
      // Load the image
      const img = imageRef.current;
      if (!img) return;

      // Use object detection model for face detection
      const detector = await pipeline(
        'object-detection',
        'Xenova/detr-resnet-50',
        { device: 'webgpu' }
      );

      const results = await detector(imageUrl, {
        threshold: 0.5,
        percentage: true,
      });

      // Filter for person detections (approximation for faces)
      const personDetections = results.filter((r: any) => 
        r.label === 'person' && r.score > 0.6
      );

      const detectedFaces: DetectedFace[] = personDetections.map((detection: any, index: number) => ({
        id: `face-${index}`,
        box: {
          x: detection.box.xmin * img.naturalWidth,
          y: detection.box.ymin * img.naturalHeight,
          width: (detection.box.xmax - detection.box.xmin) * img.naturalWidth,
          height: (detection.box.ymax - detection.box.ymin) * img.naturalHeight,
        },
        score: detection.score,
        preserved: preserveFace, // Default based on preserveFace toggle
      }));

      setFaces(detectedFaces);
      
      if (detectedFaces.length === 0) {
        toast.info("Không phát hiện người trong ảnh. Bạn có thể tiếp tục mà không cần chọn.");
      } else {
        toast.success(`Phát hiện ${detectedFaces.length} người trong ảnh`);
      }
    } catch (error) {
      console.error('Face detection error:', error);
      toast.error("Không thể phát hiện khuôn mặt. Vui lòng thử lại hoặc bỏ qua bước này.");
    } finally {
      setIsDetecting(false);
    }
  };

  const drawFaces = () => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size to match image
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    // Draw image
    ctx.drawImage(img, 0, 0);

    // Draw face boxes
    faces.forEach((face) => {
      const { x, y, width, height } = face.box;
      
      // Draw box
      ctx.strokeStyle = face.preserved ? '#22c55e' : '#ef4444';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, width, height);

      // Draw label background
      ctx.fillStyle = face.preserved ? '#22c55e' : '#ef4444';
      const labelText = face.preserved ? '🔒 Giữ nguyên' : '✏️ Có thể chỉnh';
      ctx.font = '16px sans-serif';
      const textWidth = ctx.measureText(labelText).width;
      ctx.fillRect(x, y - 30, textWidth + 20, 30);

      // Draw label text
      ctx.fillStyle = 'white';
      ctx.fillText(labelText, x + 10, y - 10);
    });
  };

  const toggleFacePreservation = (faceId: string) => {
    setFaces(prev => 
      prev.map(face => 
        face.id === faceId 
          ? { ...face, preserved: !face.preserved }
          : face
      )
    );
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Find clicked face
    const clickedFace = faces.find(face => {
      const { x: fx, y: fy, width, height } = face.box;
      return x >= fx && x <= fx + width && y >= fy && y <= fy + height;
    });

    if (clickedFace) {
      toggleFacePreservation(clickedFace.id);
    }
  };

  const handleImageLoad = () => {
    setImageLoaded(true);
  };

  const handleConfirm = () => {
    onConfirm(faces);
  };

  const handleSkip = () => {
    onConfirm([]);
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">Phát hiện và chọn người cần giữ nguyên</h3>
            <p className="text-sm text-muted-foreground">
              Nhấp vào khung màu để chọn/bỏ chọn người cần giữ nguyên
            </p>
          </div>
          {isDetecting && (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Đang phát hiện...</span>
            </div>
          )}
        </div>

        {/* Hidden image for loading */}
        <img
          ref={imageRef}
          src={imageUrl}
          alt="Source"
          className="hidden"
          onLoad={handleImageLoad}
          crossOrigin="anonymous"
        />

        {/* Canvas for drawing */}
        <div className="relative border border-border rounded-lg overflow-hidden">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="w-full cursor-pointer"
            style={{ maxHeight: '600px', objectFit: 'contain' }}
          />
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-green-500 rounded"></div>
            <span className="text-sm">🔒 Giữ nguyên</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-red-500 rounded"></div>
            <span className="text-sm">✏️ Có thể chỉnh sửa</span>
          </div>
        </div>

        {/* Face list */}
        {faces.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Người được phát hiện ({faces.length}):</h4>
            <div className="flex flex-wrap gap-2">
              {faces.map((face, index) => (
                <Badge
                  key={face.id}
                  variant={face.preserved ? "default" : "secondary"}
                  className="cursor-pointer"
                  onClick={() => toggleFacePreservation(face.id)}
                >
                  {face.preserved ? (
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                  ) : (
                    <XCircle className="w-3 h-3 mr-1" />
                  )}
                  Người {index + 1}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            onClick={handleConfirm}
            disabled={isDetecting}
            className="flex-1"
          >
            Xác nhận và tiếp tục
          </Button>
          <Button
            onClick={handleSkip}
            variant="outline"
            disabled={isDetecting}
          >
            Bỏ qua
          </Button>
          <Button
            onClick={onCancel}
            variant="ghost"
            disabled={isDetecting}
          >
            Hủy
          </Button>
        </div>
      </div>
    </Card>
  );
};
