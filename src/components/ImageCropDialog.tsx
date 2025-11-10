import { useState, useRef, useCallback } from "react";
import ReactCrop, { Crop, PixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RotateCw, Check } from "lucide-react";
import { toast } from "sonner";

interface ImageCropDialogProps {
  open: boolean;
  imageUrl: string;
  onClose: () => void;
  onConfirm: (croppedImageUrl: string) => void;
}

export function ImageCropDialog({ open, imageUrl, onClose, onConfirm }: ImageCropDialogProps) {
  const [crop, setCrop] = useState<Crop>();
  const [rotation, setRotation] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const getCroppedImg = useCallback(async () => {
    const image = imgRef.current;
    if (!image || !crop) {
      toast.error("Vui lòng chọn vùng cắt");
      return;
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    // Set canvas size based on rotation
    if (rotation % 180 === 0) {
      canvas.width = crop.width * scaleX;
      canvas.height = crop.height * scaleY;
    } else {
      canvas.width = crop.height * scaleY;
      canvas.height = crop.width * scaleX;
    }

    ctx.save();
    
    // Rotate if needed
    if (rotation !== 0) {
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.translate(-canvas.width / 2, -canvas.height / 2);
    }

    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );

    ctx.restore();

    const croppedImageUrl = canvas.toDataURL("image/jpeg", 0.95);
    onConfirm(croppedImageUrl);
    toast.success("Ảnh đã được cắt và xoay!");
  }, [crop, rotation, onConfirm]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Cắt & Xoay Ảnh</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="flex justify-center gap-2">
            <Button onClick={handleRotate} variant="outline" size="sm">
              <RotateCw className="w-4 h-4 mr-2" />
              Xoay 90°
            </Button>
            <span className="text-sm text-muted-foreground flex items-center">
              Góc xoay: {rotation}°
            </span>
          </div>

          <div className="flex justify-center">
            <ReactCrop 
              crop={crop} 
              onChange={(c) => setCrop(c)}
              aspect={undefined}
            >
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Crop preview"
                style={{
                  maxWidth: "100%",
                  maxHeight: "60vh",
                  transform: `rotate(${rotation}deg)`,
                }}
              />
            </ReactCrop>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={getCroppedImg}>
            <Check className="w-4 h-4 mr-2" />
            Xác nhận
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
