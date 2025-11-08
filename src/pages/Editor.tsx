import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, Download, Wand2, Sparkles, Copy } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  const [customPrompt, setCustomPrompt] = useState("");
  const [enhanceOptions, setEnhanceOptions] = useState({
    preserveFace: false,
    replaceFace: false,
    addPerson: false
  });
  const [faceImage, setFaceImage] = useState<string | null>(null);
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [personPrompt, setPersonPrompt] = useState("");
  
  // Style Mimic states
  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [mimicResult, setMimicResult] = useState<string | null>(null);
  const [selectedStylePreset, setSelectedStylePreset] = useState<string | null>(null);
  const [mimicPrompt, setMimicPrompt] = useState("");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const faceInputRef = useRef<HTMLInputElement>(null);
  const personInputRef = useRef<HTMLInputElement>(null);
  const baseImageRef = useRef<HTMLInputElement>(null);
  const referenceImageRef = useRef<HTMLInputElement>(null);

  // Style presets library
  const stylePresets = [
    {
      id: 'van-gogh',
      name: 'Van Gogh',
      description: 'Starry night impressionist style',
      imageUrl: 'https://images.unsplash.com/photo-1578301978162-7aae4d755744?w=400&h=400&fit=crop'
    },
    {
      id: 'anime',
      name: 'Anime',
      description: 'Japanese anime art style',
      imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400&h=400&fit=crop'
    },
    {
      id: 'watercolor',
      name: 'Watercolor',
      description: 'Soft watercolor painting',
      imageUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&h=400&fit=crop'
    },
    {
      id: 'oil-painting',
      name: 'Oil Painting',
      description: 'Classic oil painting texture',
      imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=400&h=400&fit=crop'
    },
    {
      id: 'sketch',
      name: 'Pencil Sketch',
      description: 'Hand-drawn pencil sketch',
      imageUrl: 'https://images.unsplash.com/photo-1604871000636-074fa5117945?w=400&h=400&fit=crop'
    },
    {
      id: 'pop-art',
      name: 'Pop Art',
      description: 'Bold pop art style',
      imageUrl: 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=400&h=400&fit=crop'
    },
    {
      id: 'cyberpunk',
      name: 'Cyberpunk',
      description: 'Neon cyberpunk aesthetic',
      imageUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&h=400&fit=crop'
    },
    {
      id: 'vintage',
      name: 'Vintage Film',
      description: 'Retro vintage photography',
      imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400&h=400&fit=crop'
    }
  ];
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

  const handleFaceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setFaceImage(event.target?.result as string);
        toast.success("Ảnh khuôn mặt đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePersonImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setPersonImage(event.target?.result as string);
        toast.success("Ảnh nhân vật đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBaseImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setBaseImage(event.target?.result as string);
        setMimicResult(null);
        toast.success("Ảnh gốc đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleReferenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setReferenceImage(event.target?.result as string);
        setSelectedStylePreset(null); // Clear preset when uploading custom image
        toast.success("Ảnh tham chiếu đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectStylePreset = (preset: typeof stylePresets[0]) => {
    setReferenceImage(preset.imageUrl);
    setSelectedStylePreset(preset.id);
    toast.success(`Đã chọn phong cách ${preset.name}!`);
  };

  const handleEnhance = async () => {
    if (!selectedImage) return;

    // Validate options
    if (enhanceOptions.replaceFace && !faceImage) {
      toast.error("Vui lòng tải lên ảnh khuôn mặt để thay thế!");
      return;
    }
    if (enhanceOptions.addPerson && !personImage && !personPrompt) {
      toast.error("Vui lòng tải lên ảnh nhân vật hoặc nhập mô tả để thêm!");
      return;
    }
    
    setIsProcessing(true);
    setProgress(0);
    toast.info("AI đang xử lý ảnh của bạn...");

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
          operation: 'enhance',
          prompt: customPrompt,
          options: {
            ...enhanceOptions,
            faceImage: enhanceOptions.replaceFace ? faceImage : null,
            personImage: enhanceOptions.addPerson ? personImage : null,
            personPrompt: enhanceOptions.addPerson ? personPrompt : null
          }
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

  const handleMimicStyle = async () => {
    if (!baseImage || !referenceImage) {
      toast.error("Vui lòng tải lên cả ảnh gốc và ảnh tham chiếu!");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    toast.info("AI đang bắt chước phong cách...");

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
        toast.error("Vui lòng đăng nhập để sử dụng AI");
        navigate("/auth");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: baseImage,
          referenceImage: referenceImage,
          operation: 'mimic-style',
          prompt: mimicPrompt
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) {
        console.error('Style mimic error:', error);
        throw error;
      }

      if (data?.processedImageUrl) {
        setProgress(100);
        setMimicResult(data.processedImageUrl);
        toast.success("Bắt chước phong cách thành công!");
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error('Style mimic error:', error);
      if (error.message?.includes('Rate limit')) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (error.message?.includes('credits')) {
        toast.error("Hết credit AI. Vui lòng nâng cấp gói Premium.");
      } else {
        toast.error(error.message || "Không thể bắt chước phong cách. Vui lòng thử lại.");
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

  const handleDownloadMimic = () => {
    if (!mimicResult) return;
    const link = document.createElement('a');
    link.href = mimicResult;
    link.download = `mimic-style-${Date.now()}.png`;
    link.click();
    toast.success("Ảnh đã được tải xuống!");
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

            <Tabs defaultValue="enhance" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="enhance">AI Enhance</TabsTrigger>
                <TabsTrigger value="mimic">Bắt chước</TabsTrigger>
              </TabsList>

              <TabsContent value="enhance">
                <div className="grid lg:grid-cols-[380px_1fr] gap-6">
                  <Card className="p-6 h-fit space-y-4">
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

              <div className="space-y-3">
                <Label htmlFor="custom-prompt">Mô tả chỉnh sửa (tùy chọn)</Label>
                <Textarea
                  id="custom-prompt"
                  placeholder="VD: làm sáng hơn, thêm hiệu ứng nắng vàng, chuyển thành phong cảnh mùa thu..."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="min-h-[80px]"
                  disabled={isProcessing}
                />
              </div>

              <div className="space-y-3 pt-3 border-t border-border">
                <Label>Tùy chọn nâng cao</Label>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="preserve-face" 
                    checked={enhanceOptions.preserveFace}
                    onCheckedChange={(checked) => 
                      setEnhanceOptions(prev => ({ ...prev, preserveFace: checked as boolean }))
                    }
                    disabled={isProcessing}
                  />
                  <Label htmlFor="preserve-face" className="text-sm font-normal cursor-pointer">
                    Giữ khuôn mặt gốc
                  </Label>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="replace-face" 
                      checked={enhanceOptions.replaceFace}
                      onCheckedChange={(checked) => 
                        setEnhanceOptions(prev => ({ ...prev, replaceFace: checked as boolean }))
                      }
                      disabled={isProcessing}
                    />
                    <Label htmlFor="replace-face" className="text-sm font-normal cursor-pointer">
                      Thay khuôn mặt
                    </Label>
                  </div>
                  {enhanceOptions.replaceFace && (
                    <>
                      <input
                        ref={faceInputRef}
                        id="face-input"
                        type="file"
                        accept="image/*"
                        onChange={handleFaceImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="face-input" className="w-full block">
                        <Button variant="outline" size="sm" className="w-full pointer-events-none" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-3 h-3 mr-2" />
                            {faceImage ? "✓ Đã tải ảnh khuôn mặt" : "Tải ảnh khuôn mặt"}
                          </span>
                        </Button>
                      </label>
                    </>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="add-person" 
                      checked={enhanceOptions.addPerson}
                      onCheckedChange={(checked) => 
                        setEnhanceOptions(prev => ({ ...prev, addPerson: checked as boolean }))
                      }
                      disabled={isProcessing}
                    />
                    <Label htmlFor="add-person" className="text-sm font-normal cursor-pointer">
                      Thêm nhân vật
                    </Label>
                  </div>
                  {enhanceOptions.addPerson && (
                    <>
                      <input
                        ref={personInputRef}
                        id="person-input"
                        type="file"
                        accept="image/*"
                        onChange={handlePersonImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="person-input" className="w-full block">
                        <Button variant="outline" size="sm" className="w-full pointer-events-none" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-3 h-3 mr-2" />
                            {personImage ? "✓ Đã tải ảnh nhân vật" : "Tải ảnh nhân vật"}
                          </span>
                        </Button>
                      </label>
                      <Textarea
                        placeholder="Hoặc mô tả nhân vật: VD: một cô gái mặc áo dài đỏ đứng bên phải..."
                        value={personPrompt}
                        onChange={(e) => setPersonPrompt(e.target.value)}
                        className="min-h-[60px] text-sm"
                        disabled={isProcessing}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-border">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-full">
                      <Button 
                        className="w-full justify-start bg-gradient-primary" 
                        onClick={handleEnhance}
                        disabled={!selectedImage || isProcessing}
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {isProcessing ? 'Đang xử lý...' : 'AI Enhance'}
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

              <div className="pt-3 border-t border-border">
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
        </TabsContent>

            <TabsContent value="mimic">
              <div className="space-y-6">
                {/* Style Presets Library */}
                <Card className="p-6">
                  <h2 className="font-semibold mb-2">Thư viện phong cách</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Chọn phong cách nghệ thuật có sẵn hoặc tải ảnh tham chiếu riêng
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {stylePresets.map((preset) => (
                      <Card
                        key={preset.id}
                        className={`cursor-pointer overflow-hidden transition-all hover:shadow-lg hover:scale-105 ${
                          selectedStylePreset === preset.id
                            ? 'ring-2 ring-primary shadow-lg'
                            : 'hover:ring-1 hover:ring-border'
                        }`}
                        onClick={() => handleSelectStylePreset(preset)}
                      >
                        <div className="relative aspect-square">
                          <img
                            src={preset.imageUrl}
                            alt={preset.name}
                            className="w-full h-full object-cover"
                          />
                          {selectedStylePreset === preset.id && (
                            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                              <div className="bg-primary text-primary-foreground rounded-full p-2">
                                <Sparkles className="w-4 h-4" />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="p-2">
                          <p className="text-xs font-medium truncate">{preset.name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{preset.description}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                </Card>

                <div className="grid lg:grid-cols-[380px_1fr] gap-6">
                  <Card className="p-6 h-fit space-y-4">
                    <h2 className="font-semibold mb-4">Bắt chước phong cách</h2>
                    <p className="text-sm text-muted-foreground mb-4">
                      Tải lên ảnh gốc. Chọn phong cách từ thư viện hoặc tải ảnh tham chiếu riêng.
                    </p>

                    <div className="space-y-3">
                      <Label>Ảnh gốc (Base)</Label>
                      <input
                        ref={baseImageRef}
                        id="base-image-input"
                        type="file"
                        accept="image/*"
                        onChange={handleBaseImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="base-image-input" className="w-full block">
                        <Button className="w-full pointer-events-none" variant="outline" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-4 h-4 mr-2" />
                            {baseImage ? "✓ Đã tải ảnh gốc" : "Tải ảnh gốc"}
                          </span>
                        </Button>
                      </label>
                      {baseImage && (
                        <div className="mt-2 border rounded-lg overflow-hidden">
                          <img src={baseImage} alt="Base" className="w-full h-32 object-cover" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <Label>Ảnh tham chiếu (tùy chọn)</Label>
                      <p className="text-xs text-muted-foreground">
                        {selectedStylePreset 
                          ? "Đã chọn phong cách từ thư viện" 
                          : "Tải ảnh riêng nếu không dùng phong cách có sẵn"}
                      </p>
                      <input
                        ref={referenceImageRef}
                        id="reference-image-input"
                        type="file"
                        accept="image/*"
                        onChange={handleReferenceImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="reference-image-input" className="w-full block">
                        <Button className="w-full pointer-events-none" variant="outline" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-4 h-4 mr-2" />
                            {referenceImage && !selectedStylePreset ? "✓ Đã tải ảnh tham chiếu" : "Tải ảnh tham chiếu"}
                          </span>
                        </Button>
                      </label>
                      {referenceImage && !selectedStylePreset && (
                        <div className="mt-2 border rounded-lg overflow-hidden">
                          <img src={referenceImage} alt="Reference" className="w-full h-32 object-cover" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-border">
                      <Label htmlFor="mimic-prompt">Mô tả phong cách (tùy chọn)</Label>
                      <Textarea
                        id="mimic-prompt"
                        placeholder="VD: phong cách anime Ghibli, màu pastel nhẹ nhàng, ánh sáng vàng ấm..."
                        value={mimicPrompt}
                        onChange={(e) => setMimicPrompt(e.target.value)}
                        className="min-h-[80px]"
                        disabled={isProcessing}
                      />
                      <p className="text-xs text-muted-foreground">
                        Mô tả chi tiết phong cách, trend, hoặc hiệu ứng bạn muốn áp dụng
                      </p>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-border">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="w-full">
                            <Button 
                              className="w-full justify-start bg-gradient-primary" 
                              onClick={handleMimicStyle}
                              disabled={!baseImage || !referenceImage || isProcessing}
                            >
                              <Copy className="w-4 h-4 mr-2" />
                              {isProcessing ? 'Đang xử lý...' : 'Bắt chước phong cách'}
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {(!baseImage || !referenceImage || isProcessing) && (
                          <TooltipContent>
                            <p>
                              {!baseImage || !referenceImage 
                                ? "Vui lòng tải lên cả 2 ảnh" 
                                : "Đang xử lý..."}
                            </p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </div>

                    <div className="pt-3 border-t border-border">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="w-full">
                            <Button 
                              className="w-full" 
                              onClick={handleDownloadMimic}
                              disabled={!mimicResult}
                            >
                              <Download className="w-4 h-4 mr-2" />
                              Tải xuống
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {!mimicResult && (
                          <TooltipContent>
                            <p>Chưa có ảnh kết quả</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </div>
                  </Card>

                <div className="space-y-4">
                  {(baseImage || referenceImage) && (
                    <div className="grid md:grid-cols-3 gap-4">
                      <Card className="p-4">
                        <p className="text-sm font-medium text-muted-foreground mb-3">Ảnh gốc</p>
                        {baseImage ? (
                          <img src={baseImage} alt="Base" className="w-full rounded-lg" />
                        ) : (
                          <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                            <p className="text-xs text-muted-foreground">Chưa có</p>
                          </div>
                        )}
                      </Card>

                      <Card className="p-4">
                        <p className="text-sm font-medium text-muted-foreground mb-3">Ảnh tham chiếu</p>
                        {referenceImage ? (
                          <img src={referenceImage} alt="Reference" className="w-full rounded-lg" />
                        ) : (
                          <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                            <p className="text-xs text-muted-foreground">Chưa có</p>
                          </div>
                        )}
                      </Card>
                      
                      <Card className="p-4">
                        <p className="text-sm font-medium text-primary mb-3">Kết quả</p>
                        {mimicResult ? (
                          <img src={mimicResult} alt="Result" className="w-full rounded-lg animate-fade-in" />
                        ) : (
                          <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                            {isProcessing ? (
                              <div className="w-full h-full p-4 space-y-4 animate-fade-in">
                                <Skeleton className="w-full h-full rounded-lg" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <div className="text-center px-8 w-full max-w-xs">
                                    <Copy className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                                    <p className="text-sm font-medium text-foreground mb-2">Đang bắt chước...</p>
                                    <Progress value={progress} className="mb-2" />
                                    <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="text-center text-muted-foreground">
                                <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p className="text-sm">Chờ xử lý</p>
                              </div>
                            )}
                          </div>
                        )}
                      </Card>
                    </div>
                  )}
                  
                  {!baseImage && !referenceImage && (
                    <Card className="p-8 min-h-[500px] flex items-center justify-center bg-gradient-card">
                      <div className="text-center space-y-4">
                        <Copy className="w-16 h-16 mx-auto text-muted-foreground/50" />
                        <div>
                          <p className="text-lg font-medium text-muted-foreground">Chưa có ảnh</p>
                          <p className="text-sm text-muted-foreground/70">Tải lên 2 ảnh để bắt đầu</p>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
          </Tabs>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
