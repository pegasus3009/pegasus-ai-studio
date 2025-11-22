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

  // Draw panels
  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    if (!panel.image) continue;

    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = margin + col * (panelWidth + gap);
    const y = margin + row * (panelHeight + gap);

    // Panel border
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, panelWidth, panelHeight);

    // Draw image
    const img = new Image();
    img.src = panel.image;
    await new Promise((resolve) => {
      img.onload = resolve;
    });
    ctx.drawImage(img, x, y, panelWidth, panelHeight);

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
  storyPages: Array<{ panels: Panel[] }>,
  layout: { cols?: number; rows?: number },
  showSignature: boolean,
  authorSignature: string
): Promise<void> => {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'px',
    format: [1240, 1754]
  });

  for (let pageIndex = 0; pageIndex < storyPages.length; pageIndex++) {
    const page = storyPages[pageIndex];
    if (!page || !page.panels) continue;

    const pagePanels = page.panels;
    if (!pagePanels.some((p: Panel) => p.image)) continue;

    const canvas = await renderMangaPageToCanvas(pagePanels, layout, false, '');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Add page number
      ctx.font = "14px Arial";
      ctx.fillStyle = "#666";
      ctx.textAlign = "center";
      ctx.fillText(`${pageIndex + 1}`, canvas.width / 2, canvas.height - 20);
    }

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    if (pageIndex > 0) pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, 0, 1240, 1754);
  }

  pdf.save(`manga-${Date.now()}.pdf`);
};

export const exportMultiPageCBZ = async (
  storyPages: Array<{ panels: Panel[] }>,
  layout: { cols?: number; rows?: number }
): Promise<void> => {
  const zip = new JSZip();

  for (let pageIndex = 0; pageIndex < storyPages.length; pageIndex++) {
    const page = storyPages[pageIndex];
    if (!page || !page.panels) continue;

    const pagePanels = page.panels;
    if (!pagePanels.some((p: Panel) => p.image)) continue;

    const canvas = await renderMangaPageToCanvas(pagePanels, layout, false, '');
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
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
