import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, Download, Wand2, Sparkles } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AdBanner } from "@/components/AdBanner";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function Editor() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!user) {
      toast.error("Please sign in to use the AI Editor");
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
        setSelectedImage(event.target?.result as string);
        setProcessedImage(null);
        toast.success("Ảnh đã được tải lên thành công!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEnhance = async () => {
    if (!selectedImage) return;
    
    setIsProcessing(true);
    setProgress(0);
    toast.info("AI is enhancing your image...");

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
        toast.error("Please sign in to use AI enhancement");
        navigate("/auth");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: selectedImage, 
          operation: 'enhance'
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) {
        console.error('Enhancement error:', error);
        throw error;
      }

      if (data?.processedImageUrl) {
        setProgress(100);
        setProcessedImage(data.processedImageUrl);
        toast.success("Image enhanced successfully!");
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error('Enhancement error:', error);
      if (error.message?.includes('Rate limit')) {
        toast.error("AI usage limit reached. Please try again later.");
      } else if (error.message?.includes('credits')) {
        toast.error("AI credits depleted. Please add credits to continue.");
      } else {
        toast.error(error.message || "Enhancement failed. Please try again.");
      }
    } finally {
      clearInterval(progressInterval);
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleDownload = () => {
    const imageToDownload = processedImage || selectedImage;
    if (!imageToDownload) return;

    const link = document.createElement('a');
    link.href = imageToDownload;
    link.download = `edited-${Date.now()}.png`;
    link.click();
    toast.success("Image downloaded!");
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        <AdBanner />
        
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            <div className="mb-8 animate-slide-up">
              <h1 className="text-4xl font-bold mb-2">AI Photo Editor</h1>
              <p className="text-muted-foreground">Enhance your images with powerful AI tools (Max 10MB)</p>
            </div>

            <div className="grid lg:grid-cols-[300px_1fr] gap-6">
              <Card className="p-6 h-fit">
                <h2 className="font-semibold mb-4">AI Tools</h2>
              
              <input
                ref={fileInputRef}
                id="editor-file-input"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
              <label htmlFor="editor-file-input" className="w-full block">
                <Button className="w-full pointer-events-none" variant="outline" asChild>
                  <span className="cursor-pointer pointer-events-auto">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Image
                  </span>
                </Button>
              </label>

              <div className="space-y-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-full">
                      <Button 
                        className="w-full justify-start bg-gradient-primary" 
                        onClick={handleEnhance}
                        disabled={!selectedImage || isProcessing}
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {isProcessing ? 'Processing...' : 'AI Enhance'}
                      </Button>
                    </div>
                  </TooltipTrigger>
                  {(!selectedImage || isProcessing) && (
                    <TooltipContent>
                      <p>{!selectedImage ? "Vui lòng tải ảnh lên trước" : "Đang xử lý..."}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </div>

              <div className="mt-6 pt-6 border-t border-border">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-full">
                      <Button 
                        className="w-full" 
                        onClick={handleDownload}
                        disabled={!selectedImage}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </TooltipTrigger>
                  {!selectedImage && (
                    <TooltipContent>
                      <p>Vui lòng tải ảnh lên trước</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </div>
            </Card>

            <div className="space-y-4">
              {selectedImage && (
                <div className="grid md:grid-cols-2 gap-4">
                  <Card className="p-4">
                    <p className="text-sm font-medium text-muted-foreground mb-3">Original</p>
                    <img
                      src={selectedImage}
                      alt="Original"
                      className="w-full rounded-lg"
                    />
                  </Card>
                  
                  <Card className="p-4">
                    <p className="text-sm font-medium text-primary mb-3">AI Enhanced</p>
                    {processedImage ? (
                      <img
                        src={processedImage}
                        alt="Processed"
                        className="w-full rounded-lg animate-fade-in"
                      />
                    ) : (
                      <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                        {isProcessing ? (
                          <div className="w-full h-full p-4 space-y-4 animate-fade-in">
                            <Skeleton className="w-full h-full rounded-lg" />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="text-center px-8 w-full max-w-xs">
                                <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                                <p className="text-sm font-medium text-foreground mb-2">AI đang xử lý...</p>
                                <Progress value={progress} className="mb-2" />
                                <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center text-muted-foreground">
                            <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p className="text-sm">Click "AI Enhance" to process</p>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                </div>
              )}
              
              {!selectedImage && (
                <Card className="p-8 min-h-[500px] flex items-center justify-center bg-gradient-card">
                  <div className="text-center space-y-4">
                    <Upload className="w-16 h-16 mx-auto text-muted-foreground/50" />
                    <div>
                      <p className="text-lg font-medium text-muted-foreground">No image selected</p>
                      <p className="text-sm text-muted-foreground/70">Upload an image to start editing</p>
                    </div>
                  </div>
                </Card>
              )}
            </div>
          </div>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
