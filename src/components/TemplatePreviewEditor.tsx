import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

interface Position {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface TextPositions {
  full_name?: Position;
  username?: Position;
  title?: Position;
  email?: Position;
  phone?: Position;
  website?: Position;
  bio?: Position;
}

interface TemplatePreviewEditorProps {
  templateImageUrl: string;
  photoPosition: Position;
  qrPosition: Position;
  textPositions: TextPositions;
  onPositionChange: (field: string, position: Position) => void;
}

type DraggingElement = {
  type: 'photo' | 'qr' | 'text';
  field?: string;
  offsetX: number;
  offsetY: number;
};

export function TemplatePreviewEditor({
  templateImageUrl,
  photoPosition,
  qrPosition,
  textPositions,
  onPositionChange,
}: TemplatePreviewEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<DraggingElement | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!templateImageUrl) return;

    const img = new Image();
    img.onload = () => {
      setImageSize({ width: img.width, height: img.height });
      
      // Calculate scale to fit container (max 800px wide)
      const maxWidth = 800;
      if (img.width > maxWidth) {
        setScale(maxWidth / img.width);
      } else {
        setScale(1);
      }
    };
    img.src = templateImageUrl;
  }, [templateImageUrl]);

  const handleMouseDown = (
    e: React.MouseEvent,
    type: 'photo' | 'qr' | 'text',
    field?: string
  ) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    setDragging({
      type,
      field,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !containerRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - containerRect.left - dragging.offsetX) / scale;
    const y = (e.clientY - containerRect.top - dragging.offsetY) / scale;

    if (dragging.type === 'photo') {
      onPositionChange('photo', {
        x: Math.max(0, Math.min(x, imageSize.width - (photoPosition.width || 0))),
        y: Math.max(0, Math.min(y, imageSize.height - (photoPosition.height || 0))),
        width: photoPosition.width,
        height: photoPosition.height,
      });
    } else if (dragging.type === 'qr') {
      onPositionChange('qr', {
        x: Math.max(0, Math.min(x, imageSize.width - 150)),
        y: Math.max(0, Math.min(y, imageSize.height - 150)),
      });
    } else if (dragging.type === 'text' && dragging.field) {
      const currentPos = textPositions[dragging.field as keyof TextPositions] || { x: 0, y: 0 };
      onPositionChange(`text_${dragging.field}`, {
        x: Math.max(0, Math.min(x, imageSize.width - 200)),
        y: Math.max(0, Math.min(y, imageSize.height - 30)),
        width: currentPos.width || 200,
        height: currentPos.height || 30,
      });
    }
  };

  const handleMouseUp = () => {
    setDragging(null);
  };

  const textFields = [
    { key: 'full_name', label: 'Full Name', color: 'bg-blue-500/50' },
    { key: 'username', label: 'Username', color: 'bg-green-500/50' },
    { key: 'title', label: 'Title', color: 'bg-purple-500/50' },
    { key: 'email', label: 'Email', color: 'bg-yellow-500/50' },
    { key: 'phone', label: 'Phone', color: 'bg-pink-500/50' },
    { key: 'website', label: 'Website', color: 'bg-orange-500/50' },
    { key: 'bio', label: 'Bio', color: 'bg-red-500/50' },
  ];

  if (!templateImageUrl) {
    return (
      <Card className="p-6">
        <p className="text-muted-foreground text-center">
          Upload template image to preview positions
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Label>Drag & Drop Preview - Adjust Component Positions</Label>
      <Card className="p-4 overflow-auto">
        <div
          ref={containerRef}
          className="relative inline-block cursor-move"
          style={{
            width: imageSize.width * scale,
            height: imageSize.height * scale,
          }}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <img
            src={templateImageUrl}
            alt="Template"
            className="block pointer-events-none"
            style={{
              width: imageSize.width * scale,
              height: imageSize.height * scale,
            }}
          />

          {/* Photo Position */}
          {photoPosition.width && photoPosition.height && (
            <div
              className="absolute border-2 border-blue-500 bg-blue-500/20 rounded-full cursor-move hover:bg-blue-500/30 transition-colors"
              style={{
                left: photoPosition.x * scale,
                top: photoPosition.y * scale,
                width: photoPosition.width * scale,
                height: photoPosition.height * scale,
              }}
              onMouseDown={(e) => handleMouseDown(e, 'photo')}
            >
              <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white bg-black/50 rounded-full">
                Photo
              </div>
            </div>
          )}

          {/* QR Position */}
          <div
            className="absolute border-2 border-green-500 bg-green-500/20 cursor-move hover:bg-green-500/30 transition-colors"
            style={{
              left: qrPosition.x * scale,
              top: qrPosition.y * scale,
              width: 150 * scale,
              height: 150 * scale,
            }}
            onMouseDown={(e) => handleMouseDown(e, 'qr')}
          >
            <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white bg-black/50">
              QR Code
            </div>
          </div>

          {/* Text Positions */}
          {textFields.map(({ key, label, color }) => {
            const pos = textPositions[key as keyof TextPositions];
            if (!pos || pos.x === undefined || pos.y === undefined) return null;

            return (
              <div
                key={key}
                className={`absolute border-2 border-opacity-80 ${color} cursor-move hover:opacity-80 transition-opacity`}
                style={{
                  left: pos.x * scale,
                  top: pos.y * scale,
                  width: (pos.width || 200) * scale,
                  height: (pos.height || 30) * scale,
                  borderColor: color.replace('bg-', '').replace('/50', ''),
                }}
                onMouseDown={(e) => handleMouseDown(e, 'text', key)}
              >
                <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white bg-black/50">
                  {label}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-500/50 border-2 border-blue-500 rounded-full" />
          <span>Photo Position</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-500/50 border-2 border-green-500" />
          <span>QR Code Position</span>
        </div>
        {textFields.map(({ key, label, color }) => (
          <div key={key} className="flex items-center gap-2">
            <div className={`w-4 h-4 ${color} border-2`} />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
