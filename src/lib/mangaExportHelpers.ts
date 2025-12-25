import jsPDF from 'jspdf';
import JSZip from 'jszip';

export type BubbleType = "speech" | "thought" | "scream" | "whisper" | "narration";

export interface SpeechBubble {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isDragging?: boolean;
  type: BubbleType;
}

export interface Panel {
  id: string;
  image: string | null;
  prompt: string;
  speechBubbles: SpeechBubble[];
  isGenerating: boolean;
  gridArea?: string;
}

export const drawBubbleOnCanvas = (
  ctx: CanvasRenderingContext2D,
  bubble: SpeechBubble,
  x: number,
  y: number,
  panelWidth: number,
  panelHeight: number
) => {
  const bubbleCenterX = x + (bubble.x / 100) * panelWidth;
  const bubbleCenterY = y + (bubble.y / 100) * panelHeight;
  const bubbleW = bubble.width;
  const bubbleH = bubble.height;

  ctx.save();
  ctx.fillStyle = "white";
  ctx.strokeStyle = "black";
  ctx.lineWidth = 2;

  switch (bubble.type) {
    case 'thought':
      // Cloud-like thought bubble with small circles
      ctx.beginPath();
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 6) {
        const r = angle % (Math.PI / 3) === 0 ? bubbleW / 2.3 : bubbleW / 2.6;
        ctx.arc(bubbleCenterX + r * Math.cos(angle) * 0.4, bubbleCenterY + r * Math.sin(angle) * 0.35, r / 3, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      // Small connecting circles
      const smallCircles = [
        { x: bubbleCenterX - bubbleW / 3, y: bubbleCenterY + bubbleH / 2.5, r: 6 },
        { x: bubbleCenterX - bubbleW / 2.5, y: bubbleCenterY + bubbleH / 2, r: 4 }
      ];
      smallCircles.forEach(circle => {
        ctx.beginPath();
        ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      break;

    case 'scream':
      // Spiky jagged bubble
      ctx.beginPath();
      const spikes = 12;
      const outerRadius = Math.max(bubbleW, bubbleH) / 1.8;
      const innerRadius = Math.max(bubbleW, bubbleH) / 2.5;
      for (let i = 0; i < spikes * 2; i++) {
        const angle = (i * Math.PI) / spikes;
        const radius = i % 2 === 0 ? outerRadius : innerRadius;
        const px = bubbleCenterX + radius * Math.cos(angle);
        const py = bubbleCenterY + radius * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'whisper':
      // Dashed ellipse bubble
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.ellipse(bubbleCenterX, bubbleCenterY, bubbleW / 2, bubbleH / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      break;

    case 'narration':
      // Rectangular box
      ctx.beginPath();
      ctx.rect(bubbleCenterX - bubbleW / 2, bubbleCenterY - bubbleH / 2, bubbleW, bubbleH);
      ctx.fill();
      ctx.stroke();
      break;

    case 'speech':
    default:
      // Standard speech bubble with tail
      ctx.beginPath();
      ctx.ellipse(bubbleCenterX, bubbleCenterY, bubbleW / 2, bubbleH / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tail pointing down-left
      ctx.beginPath();
      ctx.moveTo(bubbleCenterX - bubbleW / 4, bubbleCenterY + bubbleH / 2.5);
      ctx.lineTo(bubbleCenterX - bubbleW / 2.5, bubbleCenterY + bubbleH / 1.5);
      ctx.lineTo(bubbleCenterX - bubbleW / 6, bubbleCenterY + bubbleH / 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  // Text rendering
  ctx.fillStyle = "black";
  ctx.font = bubble.type === 'scream' ? "bold 16px Arial" : bubble.type === 'whisper' ? "italic 12px Arial" : "bold 14px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  
  const words = bubble.text.split(" ");
  let line = "";
  let lineY = bubbleCenterY - 10;
  const lineHeight = bubble.type === 'scream' ? 22 : 20;
  
  words.forEach((word, idx) => {
    const testLine = line + word + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > bubbleW - 20 && idx > 0) {
      ctx.fillText(line, bubbleCenterX, lineY);
      line = word + " ";
      lineY += lineHeight;
    } else {
      line = testLine;
    }
  });
  ctx.fillText(line, bubbleCenterX, lineY);
  ctx.restore();
};

export const renderMangaPageToCanvas = async (
  panels: Panel[],
  layout: { cols?: number; rows?: number },
  showSignature: boolean,
  authorSignature: string
): Promise<HTMLCanvasElement> => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  const cols = layout.cols || 1;
  const rows = layout.rows || 1;
  
  // Use A4-like dimensions at 150 DPI: 1240x1754 pixels
  const pageWidth = 1240;
  const pageHeight = 1754;
  const margin = 40;
  const gap = 20;
  
  const availableWidth = pageWidth - (margin * 2) - (gap * (cols - 1));
  const availableHeight = pageHeight - (margin * 2) - (gap * (rows - 1));
  
  const panelWidth = availableWidth / cols;
  const panelHeight = availableHeight / rows;

  canvas.width = pageWidth;
  canvas.height = pageHeight;

  // White background
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Pre-load all images first to ensure they're ready
  const loadedImages: (HTMLImageElement | null)[] = await Promise.all(
    panels.map((panel) => {
      if (!panel.image) return Promise.resolve(null);
      return new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => {
          console.error('Failed to load image for panel:', panel.id);
          resolve(null);
        };
        // Handle both data URLs and remote URLs
        if (panel.image.startsWith('data:')) {
          img.src = panel.image;
        } else {
          // For remote URLs, try to load directly
          img.src = panel.image;
        }
      });
    })
  );

  // Draw panels with loaded images
  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    const loadedImg = loadedImages[i];
    
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = margin + col * (panelWidth + gap);
    const y = margin + row * (panelHeight + gap);

    // Panel border
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, panelWidth, panelHeight);

    // Draw image if loaded
    if (loadedImg) {
      ctx.drawImage(loadedImg, x, y, panelWidth, panelHeight);
    }

    // Draw speech bubbles with proper types
    panel.speechBubbles.forEach(bubble => {
      drawBubbleOnCanvas(ctx, bubble, x, y, panelWidth, panelHeight);
    });
  }

  // Add signature if enabled
  if (showSignature && authorSignature) {
    ctx.font = "italic 20px Brush Script MT, cursive";
    ctx.fillStyle = "#333";
    ctx.textAlign = "right";
    ctx.fillText(`© ${authorSignature}`, pageWidth - margin, pageHeight - margin / 2);
  }

  return canvas;
};

export const exportMultiPagePDF = async (
  storyPages: Array<{ panels: Panel[]; wholePageImage?: string | null }>,
  layout: { cols?: number; rows?: number },
  showSignature: boolean,
  authorSignature: string
): Promise<void> => {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'px',
    format: [1240, 1754]
  });

  let pagesAdded = 0;

  for (let pageIndex = 0; pageIndex < storyPages.length; pageIndex++) {
    const page = storyPages[pageIndex];
    if (!page) continue;

    let imgData: string | null = null;

    // Priority 1: Use wholePageImage if available
    if (page.wholePageImage) {
      try {
        // Load and draw wholePageImage to canvas with speech bubbles
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Failed to load whole page image'));
            img.src = page.wholePageImage!;
          });

          // Scale to PDF page size
          canvas.width = 1240;
          canvas.height = 1754;
          
          // Draw image scaled to fit
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Draw speech bubbles on top if panels exist
          if (page.panels && page.panels.length > 0) {
            const cols = layout.cols || 1;
            const rows = layout.rows || 1;
            const panelWidth = canvas.width / cols;
            const panelHeight = canvas.height / rows;

            page.panels.forEach((panel, panelIdx) => {
              const colIdx = panelIdx % cols;
              const rowIdx = Math.floor(panelIdx / cols);
              const panelX = colIdx * panelWidth;
              const panelY = rowIdx * panelHeight;

              panel.speechBubbles.forEach(bubble => {
                drawBubbleOnCanvas(ctx, bubble, panelX, panelY, panelWidth, panelHeight);
              });
            });
          }

          // Add page number
          ctx.font = "14px Arial";
          ctx.fillStyle = "#666";
          ctx.textAlign = "center";
          ctx.fillText(`${pageIndex + 1}`, canvas.width / 2, canvas.height - 20);

          // Add signature
          if (showSignature && authorSignature) {
            ctx.font = "italic 20px Brush Script MT, cursive";
            ctx.fillStyle = "#333";
            ctx.textAlign = "right";
            ctx.fillText(`© ${authorSignature}`, canvas.width - 40, canvas.height - 40);
          }

          imgData = canvas.toDataURL('image/jpeg', 0.95);
        }
      } catch (error) {
        console.error('Error loading whole page image:', error);
      }
    }

    // Priority 2: Render from individual panels
    if (!imgData && page.panels && page.panels.some((p: Panel) => p.image)) {
      try {
        const canvas = await renderMangaPageToCanvas(page.panels, layout, showSignature, authorSignature);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Add page number
          ctx.font = "14px Arial";
          ctx.fillStyle = "#666";
          ctx.textAlign = "center";
          ctx.fillText(`${pageIndex + 1}`, canvas.width / 2, canvas.height - 20);
        }
        imgData = canvas.toDataURL('image/jpeg', 0.95);
      } catch (error) {
        console.error('Error rendering panels to canvas:', error);
      }
    }

    // Add page to PDF if we have image data
    if (imgData) {
      if (pagesAdded > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, 1240, 1754);
      pagesAdded++;
    }
  }

  if (pagesAdded === 0) {
    throw new Error('No pages with content to export');
  }

  pdf.save(`manga-${Date.now()}.pdf`);
};

export const exportMultiPageCBZ = async (
  storyPages: Array<{ panels: Panel[]; wholePageImage?: string | null }>,
  layout: { cols?: number; rows?: number }
): Promise<void> => {
  const zip = new JSZip();

  for (let pageIndex = 0; pageIndex < storyPages.length; pageIndex++) {
    const page = storyPages[pageIndex];
    if (!page) continue;

    let blob: Blob | null = null;

    // Priority 1: Use wholePageImage if available
    if (page.wholePageImage) {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Failed to load whole page image'));
            img.src = page.wholePageImage!;
          });

          canvas.width = 1240;
          canvas.height = 1754;
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Draw speech bubbles on top if panels exist
          if (page.panels && page.panels.length > 0) {
            const cols = layout.cols || 1;
            const rows = layout.rows || 1;
            const panelWidth = canvas.width / cols;
            const panelHeight = canvas.height / rows;

            page.panels.forEach((panel, panelIdx) => {
              const colIdx = panelIdx % cols;
              const rowIdx = Math.floor(panelIdx / cols);
              const panelX = colIdx * panelWidth;
              const panelY = rowIdx * panelHeight;

              panel.speechBubbles.forEach(bubble => {
                drawBubbleOnCanvas(ctx, bubble, panelX, panelY, panelWidth, panelHeight);
              });
            });
          }

          blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
        }
      } catch (error) {
        console.error('Error loading whole page image:', error);
      }
    }

    // Priority 2: Render from individual panels
    if (!blob && page.panels && page.panels.some((p: Panel) => p.image)) {
      try {
        const canvas = await renderMangaPageToCanvas(page.panels, layout, false, '');
        blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      } catch (error) {
        console.error('Error rendering panels to canvas:', error);
      }
    }

    if (blob) {
      zip.file(String(pageIndex + 1).padStart(3, '0') + '.jpg', blob);
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  a.download = `manga-${Date.now()}.cbz`;
  a.click();
  URL.revokeObjectURL(url);
};
