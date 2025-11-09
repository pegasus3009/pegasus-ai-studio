import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Upload, Wand2, Download, ImageIcon, Sparkles } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AdBanner } from "@/components/AdBanner";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function Restoration() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [originalImage, setOriginalImage] = useState<string | null>(() => {
    return sessionStorage.getItem('restoration_original') || null;
  });
  const [restoredImage, setRestoredImage] = useState<string | null>(() => {
    return sessionStorage.getItem('restoration_restored') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [restoreOptions, setRestoreOptions] = useState(() => {
    const saved = sessionStorage.getItem('restoration_options');
    return saved ? JSON.parse(saved) : {
      colorize: true,
      smooth: true,
      contrast: true,
      sharpen: true,
      fixDefects: true,
      fixBackground: true,
      enhanceContext: true
    };
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persist state to sessionStorage
  useEffect(() => {
    if (originalImage) {
      sessionStorage.setItem('restoration_original', originalImage);
    } else {
      sessionStorage.removeItem('restoration_original');
    }
  }, [originalImage]);

  useEffect(() => {
    if (restoredImage) {
      sessionStorage.setItem('restoration_restored', restoredImage);
    } else {
      sessionStorage.removeItem('restoration_restored');
    }
  }, [restoredImage]);

  useEffect(() => {
    sessionStorage.setItem('restoration_options', JSON.stringify(restoreOptions));
  }, [restoreOptions]);

  useEffect(() => {
    if (!user) {
      toast.error("Please sign in to use Photo Restoration");
      navigate("/auth");
    }
  }, [user, navigate]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024; // 10MB in bytes
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        setOriginalImage(event.target?.result as string);
        setRestoredImage(null);
        toast.success("Ảnh đã được tải lên thành công!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRestore = async () => {
    if (!originalImage) return;
    
    setIsProcessing(true);
    setProgress(0);
    toast.info("AI restoration in progress...");
    
    // Simulate progress animation
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 500);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to use photo restoration");
        navigate("/auth");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: originalImage, 
          operation: 'restore',
          options: restoreOptions
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) {
        console.error('Restoration error:', error);
        throw error;
      }

      if (data?.processedImageUrl) {
        setProgress(100);
        setRestoredImage(data.processedImageUrl);
        
        // Show success message with remaining quota for free users
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Khôi phục thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success("Khôi phục thành công! (Premium - Không giới hạn)");
        } else {
          toast.success("Khôi phục thành công!");
        }
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error('Restoration error:', error);
      const errorMsg = error?.message || String(error);
      if (errorMsg.includes('giới hạn') && errorMsg.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (errorMsg.includes('Rate limit')) {
        toast.error("AI usage limit reached. Please try again later.");
      } else if (errorMsg.includes('credits')) {
        toast.error("AI credits depleted. Please add credits to continue.");
      } else {
        toast.error(errorMsg || "Restoration failed. Please try again.");
      }
    } finally {
      clearInterval(progressInterval);
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        <AdBanner />
        
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            {/* Page Header */}
            <div className="mb-8 text-center animate-slide-up">
              <h1 className="text-4xl font-bold mb-2">Photo Restoration</h1>
              <p className="text-muted-foreground text-lg">
                Restore and enhance old or damaged photos using advanced AI (Max 10MB)
              </p>
            </div>

          {/* Upload Section */}
          <input
            ref={fileInputRef}
            id="restoration-file-input"
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="sr-only"
          />
          {!originalImage ? (
            <Card className="p-12 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
              <Upload className="w-16 h-16 mx-auto mb-6 text-primary" />
              <h2 className="text-2xl font-bold mb-3">Upload Old Photo</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Choose a photo that needs restoration. We'll automatically fix scratches, color fading, and other damage.
              </p>
              
              <label htmlFor="restoration-file-input" className="inline-block">
                <Button size="lg" className="bg-gradient-primary pointer-events-none" asChild>
                  <span className="cursor-pointer pointer-events-auto">
                    <Upload className="w-5 h-5 mr-2" />
                    Select Photo
                  </span>
                </Button>
              </label>
            </Card>
          ) : (
            <div className="space-y-6 animate-fade-in">
              {/* Restore Options */}
              <Card className="p-6">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-primary" />
                  Tùy chọn khôi phục
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="colorize" 
                      checked={restoreOptions.colorize}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, colorize: checked as boolean }))
                      }
                    />
                    <Label htmlFor="colorize" className="cursor-pointer">
                      Tô màu ảnh trắng đen (tự nhiên)
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="smooth" 
                      checked={restoreOptions.smooth}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, smooth: checked as boolean }))
                      }
                    />
                    <Label htmlFor="smooth" className="cursor-pointer">
                      Làm mịn & giảm nhiễu
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="contrast" 
                      checked={restoreOptions.contrast}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, contrast: checked as boolean }))
                      }
                    />
                    <Label htmlFor="contrast" className="cursor-pointer">
                      Tăng tương phản
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="sharpen" 
                      checked={restoreOptions.sharpen}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, sharpen: checked as boolean }))
                      }
                    />
                    <Label htmlFor="sharpen" className="cursor-pointer">
                      Tăng độ sắc nét
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2 sm:col-span-2">
                    <Checkbox 
                      id="fixDefects" 
                      checked={restoreOptions.fixDefects}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, fixDefects: checked as boolean }))
                      }
                    />
                    <Label htmlFor="fixDefects" className="cursor-pointer">
                      Tự động sửa vết xước, rách, phai màu
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="fixBackground" 
                      checked={restoreOptions.fixBackground}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, fixBackground: checked as boolean }))
                      }
                    />
                    <Label htmlFor="fixBackground" className="cursor-pointer">
                      Khôi phục & làm sạch nền
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="enhanceContext" 
                      checked={restoreOptions.enhanceContext}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, enhanceContext: checked as boolean }))
                      }
                    />
                    <Label htmlFor="enhanceContext" className="cursor-pointer">
                      Cải thiện bối cảnh & ánh sáng
                    </Label>
                  </div>
                </div>
              </Card>

              {/* Before/After Comparison */}
              <div className="grid md:grid-cols-2 gap-6">
                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <ImageIcon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">Original</span>
                  </div>
                  <div className="aspect-square bg-muted rounded-lg overflow-hidden">
                    <img
                      src={originalImage}
                      alt="Original"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Wand2 className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-primary">Restored</span>
                  </div>
                  <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border overflow-hidden relative">
                    {isProcessing ? (
                      <div className="w-full h-full animate-fade-in">
                        <Skeleton className="w-full h-full rounded-lg" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="text-center px-8 w-full max-w-xs">
                            <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                            <p className="text-sm font-medium text-foreground mb-2">Đang khôi phục ảnh...</p>
                            <Progress value={progress} className="mb-2" />
                            <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
                          </div>
                        </div>
                      </div>
                    ) : restoredImage ? (
                      <img
                        src={restoredImage}
                        alt="Restored"
                        className="w-full h-full object-cover animate-fade-in"
                      />
                    ) : (
                      <div className="text-center text-muted-foreground">
                        <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p className="text-sm">Click "Restore Photo" to begin</p>
                      </div>
                    )}
                  </div>
                </Card>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-4">
                <label htmlFor="restoration-file-input" className="cursor-pointer">
                  <Button variant="outline" className="pointer-events-none" asChild>
                    <span className="cursor-pointer pointer-events-auto">
                      <Upload className="w-4 h-4 mr-2" />
                      Upload Different Photo
                    </span>
                  </Button>
                </label>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="lg"
                      className="bg-cta hover:bg-cta/90"
                      onClick={handleRestore}
                      disabled={isProcessing}
                    >
                      <Wand2 className="w-4 h-4 mr-2" />
                      {isProcessing ? "Restoring..." : "Restore Photo"}
                    </Button>
                  </TooltipTrigger>
                  {isProcessing && (
                    <TooltipContent>
                      <p>Đang xử lý ảnh...</p>
                    </TooltipContent>
                  )}
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="outline"
                      disabled={!restoredImage}
                      onClick={() => {
                        if (restoredImage) {
                          const link = document.createElement('a');
                          link.href = restoredImage;
                          link.download = `restored-${Date.now()}.png`;
                          link.click();
                          toast.success("Image downloaded!");
                        }
                      }}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                  </TooltipTrigger>
                  {!restoredImage && (
                    <TooltipContent>
                      <p>Vui lòng khôi phục ảnh trước</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </div>
            </div>
          )}

          {/* Features */}
          <div className="grid sm:grid-cols-3 gap-6 mt-12">
            <Card className="p-6 text-center">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Wand2 className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">Auto Enhancement</h3>
              <p className="text-sm text-muted-foreground">
                AI automatically detects and fixes imperfections
              </p>
            </Card>

            <Card className="p-6 text-center">
              <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <ImageIcon className="w-6 h-6 text-accent" />
              </div>
              <h3 className="font-semibold mb-2">Color Restoration</h3>
              <p className="text-sm text-muted-foreground">
                Revive faded colors and restore original vibrancy
              </p>
            </Card>

            <Card className="p-6 text-center">
              <div className="w-12 h-12 rounded-lg bg-cta/10 flex items-center justify-center mx-auto mb-4">
                <Download className="w-6 h-6 text-cta" />
              </div>
              <h3 className="font-semibold mb-2">High Resolution</h3>
              <p className="text-sm text-muted-foreground">
                Export restored photos in high quality formats
              </p>
            </Card>
          </div>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
