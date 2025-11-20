import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Undo, Redo, AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter, Grid3x3 } from "lucide-react";
import { toast } from "sonner";

interface Position {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface HistoryState {
  photoPosition: Position;
  qrPosition: Position;
  textPositions: TextPositions;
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

type ResizingElement = {
  type: 'photo' | 'qr';
  corner: 'tl' | 'tr' | 'bl' | 'br'; // top-left, top-right, bottom-left, bottom-right
  initialX: number;
  initialY: number;
  initialWidth: number;
  initialHeight: number;
  initialPosX: number;
  initialPosY: number;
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
  const [resizing, setResizing] = useState<ResizingElement | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [gridSize] = useState(20); // Grid snap size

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

      // Initialize history with current state
      if (history.length === 0) {
        saveToHistory();
      }
    };
    img.src = templateImageUrl;
  }, [templateImageUrl]);

  const saveToHistory = () => {
    const newState: HistoryState = {
      photoPosition: { ...photoPosition },
      qrPosition: { ...qrPosition },
      textPositions: JSON.parse(JSON.stringify(textPositions)),
    };
    
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newState);
    
    // Keep only last 50 states
    if (newHistory.length > 50) {
      newHistory.shift();
    } else {
      setHistoryIndex(historyIndex + 1);
    }
    
    setHistory(newHistory);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      const prevState = history[prevIndex];
      
      onPositionChange('photo', prevState.photoPosition);
      onPositionChange('qr', prevState.qrPosition);
      
      Object.keys(prevState.textPositions).forEach((field) => {
        onPositionChange(`text_${field}`, prevState.textPositions[field as keyof TextPositions]!);
      });
      
      setHistoryIndex(prevIndex);
      toast.success("Undo successful");
    } else {
      toast.info("No more undo steps");
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      const nextState = history[nextIndex];
      
      onPositionChange('photo', nextState.photoPosition);
      onPositionChange('qr', nextState.qrPosition);
      
      Object.keys(nextState.textPositions).forEach((field) => {
        onPositionChange(`text_${field}`, nextState.textPositions[field as keyof TextPositions]!);
      });
      
      setHistoryIndex(nextIndex);
      toast.success("Redo successful");
    } else {
      toast.info("No more redo steps");
    }
  };

  const snapToGrid = (value: number) => {
    return Math.round(value / gridSize) * gridSize;
  };

  const centerHorizontally = (type: 'photo' | 'qr') => {
    if (type === 'photo' && photoPosition.width) {
      const centeredX = (imageSize.width - photoPosition.width) / 2;
      onPositionChange('photo', { ...photoPosition, x: centeredX });
      saveToHistory();
      toast.success("Photo centered horizontally");
    } else if (type === 'qr') {
      const centeredX = (imageSize.width - 150) / 2;
      onPositionChange('qr', { ...qrPosition, x: centeredX });
      saveToHistory();
      toast.success("QR centered horizontally");
    }
  };

  const centerVertically = (type: 'photo' | 'qr') => {
    if (type === 'photo' && photoPosition.height) {
      const centeredY = (imageSize.height - photoPosition.height) / 2;
      onPositionChange('photo', { ...photoPosition, y: centeredY });
      saveToHistory();
      toast.success("Photo centered vertically");
    } else if (type === 'qr') {
      const centeredY = (imageSize.height - 150) / 2;
      onPositionChange('qr', { ...qrPosition, y: centeredY });
      saveToHistory();
      toast.success("QR centered vertically");
    }
  };

  const alignToGrid = (type: 'photo' | 'qr') => {
    if (type === 'photo') {
      onPositionChange('photo', {
        ...photoPosition,
        x: snapToGrid(photoPosition.x),
        y: snapToGrid(photoPosition.y),
      });
      saveToHistory();
      toast.success("Photo aligned to grid");
    } else if (type === 'qr') {
      onPositionChange('qr', {
        x: snapToGrid(qrPosition.x),
        y: snapToGrid(qrPosition.y),
      });
      saveToHistory();
      toast.success("QR aligned to grid");
    }
  };

  const handleMouseDown = (
    e: React.MouseEvent,
    type: 'photo' | 'qr' | 'text',
    field?: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setDragging({
      type,
      field,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    });
  };

  const handleResizeStart = (
    e: React.MouseEvent,
    type: 'photo' | 'qr',
    corner: 'tl' | 'tr' | 'bl' | 'br'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (type === 'photo' && photoPosition.width && photoPosition.height) {
      setResizing({
        type,
        corner,
        initialX: e.clientX,
        initialY: e.clientY,
        initialWidth: photoPosition.width,
        initialHeight: photoPosition.height,
        initialPosX: photoPosition.x,
        initialPosY: photoPosition.y,
      });
    } else if (type === 'qr') {
      setResizing({
        type,
        corner,
        initialX: e.clientX,
        initialY: e.clientY,
        initialWidth: 150,
        initialHeight: 150,
        initialPosX: qrPosition.x,
        initialPosY: qrPosition.y,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;

    if (resizing) {
      const deltaX = (e.clientX - resizing.initialX) / scale;
      const deltaY = (e.clientY - resizing.initialY) / scale;

      if (resizing.type === 'photo') {
        let newWidth = resizing.initialWidth;
        let newHeight = resizing.initialHeight;
        let newX = resizing.initialPosX;
        let newY = resizing.initialPosY;

        // Maintain aspect ratio
        const aspectRatio = resizing.initialWidth / resizing.initialHeight;

        switch (resizing.corner) {
          case 'br': // bottom-right
            newWidth = Math.max(50, resizing.initialWidth + deltaX);
            newHeight = newWidth / aspectRatio;
            break;
          case 'bl': // bottom-left
            newWidth = Math.max(50, resizing.initialWidth - deltaX);
            newHeight = newWidth / aspectRatio;
            newX = resizing.initialPosX + (resizing.initialWidth - newWidth);
            break;
          case 'tr': // top-right
            newWidth = Math.max(50, resizing.initialWidth + deltaX);
            newHeight = newWidth / aspectRatio;
            newY = resizing.initialPosY + (resizing.initialHeight - newHeight);
            break;
          case 'tl': // top-left
            newWidth = Math.max(50, resizing.initialWidth - deltaX);
            newHeight = newWidth / aspectRatio;
            newX = resizing.initialPosX + (resizing.initialWidth - newWidth);
            newY = resizing.initialPosY + (resizing.initialHeight - newHeight);
            break;
        }

        onPositionChange('photo', {
          x: Math.max(0, Math.min(newX, imageSize.width - newWidth)),
          y: Math.max(0, Math.min(newY, imageSize.height - newHeight)),
          width: newWidth,
          height: newHeight,
        });
      } else if (resizing.type === 'qr') {
        let newSize = resizing.initialWidth;
        let newX = resizing.initialPosX;
        let newY = resizing.initialPosY;

        switch (resizing.corner) {
          case 'br':
            newSize = Math.max(50, Math.max(resizing.initialWidth + deltaX, resizing.initialHeight + deltaY));
            break;
          case 'bl':
            newSize = Math.max(50, Math.max(resizing.initialWidth - deltaX, resizing.initialHeight + deltaY));
            newX = resizing.initialPosX + (resizing.initialWidth - newSize);
            break;
          case 'tr':
            newSize = Math.max(50, Math.max(resizing.initialWidth + deltaX, resizing.initialHeight - deltaY));
            newY = resizing.initialPosY + (resizing.initialHeight - newSize);
            break;
          case 'tl':
            newSize = Math.max(50, Math.max(resizing.initialWidth - deltaX, resizing.initialHeight - deltaY));
            newX = resizing.initialPosX + (resizing.initialWidth - newSize);
            newY = resizing.initialPosY + (resizing.initialHeight - newSize);
            break;
        }

        onPositionChange('qr', {
          x: Math.max(0, Math.min(newX, imageSize.width - newSize)),
          y: Math.max(0, Math.min(newY, imageSize.height - newSize)),
        });
      }
      return;
    }

    if (!dragging) return;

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
    if (dragging || resizing) {
      saveToHistory();
    }
    setDragging(null);
    setResizing(null);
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

  const ResizeHandle = ({ corner, type }: { corner: 'tl' | 'tr' | 'bl' | 'br'; type: 'photo' | 'qr' }) => {
    const positions = {
      tl: { top: -4, left: -4 },
      tr: { top: -4, right: -4 },
      bl: { bottom: -4, left: -4 },
      br: { bottom: -4, right: -4 },
    };

    return (
      <div
        className="absolute w-3 h-3 bg-white border-2 border-blue-600 rounded-full cursor-nwse-resize hover:scale-150 transition-transform z-10"
        style={positions[corner]}
        onMouseDown={(e) => handleResizeStart(e, type, corner)}
      />
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>Drag & Drop Preview - Adjust Component Positions</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={undo}
            disabled={historyIndex <= 0}
            title="Undo (Ctrl+Z)"
          >
            <Undo className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            title="Redo (Ctrl+Y)"
          >
            <Redo className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-2">
          <Label className="text-xs">Photo Alignment</Label>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => centerHorizontally('photo')}
              title="Center Horizontally"
              disabled={!photoPosition.width}
            >
              <AlignHorizontalDistributeCenter className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => centerVertically('photo')}
              title="Center Vertically"
              disabled={!photoPosition.height}
            >
              <AlignVerticalDistributeCenter className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => alignToGrid('photo')}
              title="Snap to Grid"
            >
              <Grid3x3 className="h-3 w-3" />
            </Button>
          </div>
        </div>
        
        <div className="space-y-2">
          <Label className="text-xs">QR Alignment</Label>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => centerHorizontally('qr')}
              title="Center Horizontally"
            >
              <AlignHorizontalDistributeCenter className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => centerVertically('qr')}
              title="Center Vertically"
            >
              <AlignVerticalDistributeCenter className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => alignToGrid('qr')}
              title="Snap to Grid"
            >
              <Grid3x3 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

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

          {/* Photo Position with Resize Handles */}
          {photoPosition.width && photoPosition.height && (
            <div
              className="absolute border-2 border-blue-500 bg-blue-500/20 rounded-full cursor-move hover:bg-blue-500/30 transition-colors group"
              style={{
                left: photoPosition.x * scale,
                top: photoPosition.y * scale,
                width: photoPosition.width * scale,
                height: photoPosition.height * scale,
              }}
              onMouseDown={(e) => handleMouseDown(e, 'photo')}
            >
              <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white bg-black/50 rounded-full pointer-events-none">
                Photo
              </div>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                <ResizeHandle corner="tl" type="photo" />
                <ResizeHandle corner="tr" type="photo" />
                <ResizeHandle corner="bl" type="photo" />
                <ResizeHandle corner="br" type="photo" />
              </div>
            </div>
          )}

          {/* QR Position with Resize Handles */}
          <div
            className="absolute border-2 border-green-500 bg-green-500/20 cursor-move hover:bg-green-500/30 transition-colors group"
            style={{
              left: qrPosition.x * scale,
              top: qrPosition.y * scale,
              width: 150 * scale,
              height: 150 * scale,
            }}
            onMouseDown={(e) => handleMouseDown(e, 'qr')}
          >
            <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white bg-black/50 pointer-events-none">
              QR Code
            </div>
            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
              <ResizeHandle corner="tl" type="qr" />
              <ResizeHandle corner="tr" type="qr" />
              <ResizeHandle corner="bl" type="qr" />
              <ResizeHandle corner="br" type="qr" />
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
