import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Loader2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import JSZip from "jszip";
import { jsPDF } from "jspdf";

interface PromptItem {
  id: string;
  prompt: string;
  imageUrl: string | null;
}

interface BatchExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prompts: PromptItem[];
  collectionName: string;
}

export function BatchExportDialog({ open, onOpenChange, prompts, collectionName }: BatchExportDialogProps) {
  const { language } = useLanguage();
  const [exportFormat, setExportFormat] = useState<"zip" | "pdf">("zip");
  const [pdfLayout, setPdfLayout] = useState<"grid" | "slideshow" | "catalog">("grid");
  const [addWatermark, setAddWatermark] = useState(false);
  const [watermarkText, setWatermarkText] = useState("");
  const [addMetadata, setAddMetadata] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const exportAsZip = async () => {
    const zip = new JSZip();
    const folder = zip.folder(collectionName || "collection");

    if (!folder) return;

    // Add metadata file
    if (addMetadata) {
      const metadata = {
        collectionName,
        exportDate: new Date().toISOString(),
        totalImages: prompts.filter(p => p.imageUrl).length,
        prompts: prompts.map((p, idx) => ({
          index: idx + 1,
          prompt: p.prompt,
          filename: `image-${idx + 1}.png`,
        })),
      };
      folder.file("metadata.json", JSON.stringify(metadata, null, 2));
    }

    // Download and add images
    for (let i = 0; i < prompts.length; i++) {
      const p = prompts[i];
      if (!p.imageUrl) continue;

      try {
        const response = await fetch(p.imageUrl);
        const blob = await response.blob();
        
        let finalBlob = blob;
        
        // Add watermark if enabled
        if (addWatermark && watermarkText) {
          finalBlob = await addWatermarkToImage(blob, watermarkText);
        }
        
        folder.file(`image-${i + 1}.png`, finalBlob);
      } catch (error) {
        console.error(`Failed to download image ${i + 1}:`, error);
      }
    }

    const content = await zip.generateAsync({ type: "blob" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(content);
    link.download = `${collectionName || "collection"}-${Date.now()}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getImageDimensions = (imageData: string): Promise<{ width: number; height: number }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
      };
      img.src = imageData;
    });
  };

  const calculateFitDimensions = (
    imgWidth: number,
    imgHeight: number,
    maxWidth: number,
    maxHeight: number
  ): { width: number; height: number } => {
    const imgRatio = imgWidth / imgHeight;
    const maxRatio = maxWidth / maxHeight;

    if (imgRatio > maxRatio) {
      // Image is wider than container
      return {
        width: maxWidth,
        height: maxWidth / imgRatio,
      };
    } else {
      // Image is taller than container
      return {
        width: maxHeight * imgRatio,
        height: maxHeight,
      };
    }
  };

  const exportAsPDF = async () => {
    const pdf = new jsPDF({
      orientation: pdfLayout === "slideshow" ? "landscape" : "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;

    // Add title page
    pdf.setFontSize(24);
    pdf.text(collectionName || "Image Collection", pageWidth / 2, 30, { align: "center" });
    pdf.setFontSize(12);
    pdf.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, 40, { align: "center" });
    pdf.text(`Total Images: ${prompts.filter(p => p.imageUrl).length}`, pageWidth / 2, 50, { align: "center" });

    for (let i = 0; i < prompts.length; i++) {
      const p = prompts[i];
      if (!p.imageUrl) continue;

      try {
        const response = await fetch(p.imageUrl);
        const blob = await response.blob();
        
        let finalBlob = blob;
        if (addWatermark && watermarkText) {
          finalBlob = await addWatermarkToImage(blob, watermarkText);
        }

        const imageData = await blobToBase64(finalBlob);
        const imgDimensions = await getImageDimensions(imageData);
        
        pdf.addPage();

        if (pdfLayout === "slideshow") {
          // Full page image with aspect ratio
          const maxWidth = pageWidth - 2 * margin;
          const maxHeight = pageHeight - 2 * margin - 20;
          const fitted = calculateFitDimensions(imgDimensions.width, imgDimensions.height, maxWidth, maxHeight);
          
          const x = margin + (maxWidth - fitted.width) / 2;
          const y = margin + (maxHeight - fitted.height) / 2;
          
          pdf.addImage(imageData, "PNG", x, y, fitted.width, fitted.height);
        } else if (pdfLayout === "grid") {
          // 2x2 grid with aspect ratio
          const maxImgSize = (pageWidth - 3 * margin) / 2;
          const col = i % 2;
          const row = Math.floor((i % 4) / 2);
          
          if (i % 4 === 0 && i > 0) pdf.addPage();
          
          const fitted = calculateFitDimensions(imgDimensions.width, imgDimensions.height, maxImgSize, maxImgSize);
          const baseX = margin + col * (maxImgSize + margin);
          const baseY = margin + row * (maxImgSize + margin);
          
          const x = baseX + (maxImgSize - fitted.width) / 2;
          const y = baseY + (maxImgSize - fitted.height) / 2;
          
          pdf.addImage(imageData, "PNG", x, y, fitted.width, fitted.height);
        } else {
          // Catalog layout with prompt and aspect ratio
          const maxWidth = pageWidth - 2 * margin;
          const maxHeight = (pageHeight - 3 * margin - 40) / 2;
          const fitted = calculateFitDimensions(imgDimensions.width, imgDimensions.height, maxWidth, maxHeight);
          
          const x = margin + (maxWidth - fitted.width) / 2;
          
          pdf.addImage(imageData, "PNG", x, margin, fitted.width, fitted.height);
          
          // Add prompt below image
          pdf.setFontSize(10);
          const promptY = margin + fitted.height + 5;
          const splitPrompt = pdf.splitTextToSize(p.prompt, maxWidth);
          pdf.text(splitPrompt, margin, promptY);
        }

        // Add metadata footer
        if (addMetadata) {
          pdf.setFontSize(8);
          pdf.text(`Image ${i + 1} of ${prompts.filter(p => p.imageUrl).length}`, margin, pageHeight - 5);
        }

      } catch (error) {
        console.error(`Failed to add image ${i + 1} to PDF:`, error);
      }
    }

    pdf.save(`${collectionName || "collection"}-${Date.now()}.pdf`);
  };

  const addWatermarkToImage = async (blob: Blob, text: string): Promise<Blob> => {
    return new Promise((resolve) => {
      const img = new Image();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        
        ctx!.drawImage(img, 0, 0);
        
        // Add watermark
        ctx!.font = `${Math.max(20, img.width / 30)}px Arial`;
        ctx!.fillStyle = "rgba(255, 255, 255, 0.5)";
        ctx!.textAlign = "center";
        ctx!.textBaseline = "bottom";
        ctx!.fillText(text, img.width / 2, img.height - 20);
        
        canvas.toBlob((watermarkedBlob) => {
          resolve(watermarkedBlob!);
        }, "image/png");
      };

      img.src = URL.createObjectURL(blob);
    });
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const handleExport = async () => {
    const imagesWithUrl = prompts.filter(p => p.imageUrl);
    
    if (imagesWithUrl.length === 0) {
      toast.error(language === "vi" ? "Không có ảnh nào để export" : "No images to export");
      return;
    }

    setIsExporting(true);
    try {
      if (exportFormat === "zip") {
        await exportAsZip();
      } else {
        await exportAsPDF();
      }
      
      toast.success(
        language === "vi" 
          ? `Đã export ${imagesWithUrl.length} ảnh thành công!` 
          : `Successfully exported ${imagesWithUrl.length} images!`
      );
      onOpenChange(false);
    } catch (error: any) {
      console.error("Export error:", error);
      toast.error(language === "vi" ? "Không thể export" : "Failed to export");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {language === "vi" ? "Export Collection" : "Export Collection"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Export Format */}
          <div className="space-y-2">
            <Label>{language === "vi" ? "Định dạng" : "Format"}</Label>
            <RadioGroup value={exportFormat} onValueChange={(v: any) => setExportFormat(v)}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="zip" id="zip" />
                <Label htmlFor="zip">ZIP (Individual images)</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="pdf" id="pdf" />
                <Label htmlFor="pdf">PDF Presentation</Label>
              </div>
            </RadioGroup>
          </div>

          {/* PDF Layout */}
          {exportFormat === "pdf" && (
            <div className="space-y-2">
              <Label>{language === "vi" ? "Layout PDF" : "PDF Layout"}</Label>
              <Select value={pdfLayout} onValueChange={(v: any) => setPdfLayout(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="grid">Grid (2x2)</SelectItem>
                  <SelectItem value="slideshow">Slideshow (Full page)</SelectItem>
                  <SelectItem value="catalog">Catalog (With prompts)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Watermark */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="watermark"
                checked={addWatermark}
                onCheckedChange={(checked) => setAddWatermark(checked as boolean)}
              />
              <Label htmlFor="watermark">
                {language === "vi" ? "Thêm watermark" : "Add watermark"}
              </Label>
            </div>
            {addWatermark && (
              <Input
                placeholder={language === "vi" ? "Nội dung watermark..." : "Watermark text..."}
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
              />
            )}
          </div>

          {/* Metadata */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="metadata"
              checked={addMetadata}
              onCheckedChange={(checked) => setAddMetadata(checked as boolean)}
            />
            <Label htmlFor="metadata">
              {language === "vi" ? "Bao gồm metadata" : "Include metadata"}
            </Label>
          </div>

          {/* Export Button */}
          <Button onClick={handleExport} disabled={isExporting} className="w-full">
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {language === "vi" ? "Đang export..." : "Exporting..."}
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                {language === "vi" ? "Export" : "Export"}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
