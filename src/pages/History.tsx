import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2, Image as ImageIcon, HardDrive } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { useLanguage } from "@/contexts/LanguageContext";
import { imageCache } from "@/lib/imageCache";
import { Badge } from "@/components/ui/badge";
import { AdInContent } from "@/components/ads";

interface ProcessedImage {
  id: string;
  processed_url: string | null;
  operation_type: string;
  status: string;
  created_at: string;
}


const History = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { tDynamic, language, t } = useLanguage();
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [cachedImages, setCachedImages] = useState<Map<string, string>>(new Map());
  const [cacheStats, setCacheStats] = useState({ count: 0, totalSize: 0 });

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    fetchData();

    // Set up realtime listener for new images
    const channel = supabase
      .channel('processed_images_changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'processed_images',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          console.log('New image added:', payload);
          // Add the new image to the top of the list
          setImages(prev => [payload.new as ProcessedImage, ...prev]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'processed_images',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          console.log('Image updated:', payload);
          // Update the image in the list
          setImages(prev => prev.map(img => 
            img.id === payload.new.id ? payload.new as ProcessedImage : img
          ));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, navigate]);

  const fetchData = async (retryCount = 0) => {
    try {
      setLoading(true);

      // Fetch processed images with optimized query - only completed images
      const { data: imagesData, error: imagesError } = await supabase
        .from("processed_images")
        .select("id, processed_url, operation_type, status, created_at")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (imagesError) {
        // Retry on network errors
        if (retryCount < 2 && (imagesError.message.includes('fetch') || imagesError.message.includes('network'))) {
          console.log(`Retrying fetch (attempt ${retryCount + 1})...`);
          await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
          return fetchData(retryCount + 1);
        }
        throw imagesError;
      }
      
      setImages(imagesData || []);

      // Only cache completed images in background
      if (imagesData && imagesData.length > 0) {
        const imageUrls = imagesData
          .filter(img => img.processed_url && img.status === 'completed')
          .map(img => img.processed_url!);
        
        if (imageUrls.length > 0) {
          // Cache images with compression in background
          imageCache.preloadImages(imageUrls).then(() => {
            console.log('✅ Images preloaded and cached');
            
            // Load cached versions
            const cached = new Map<string, string>();
            Promise.all(
              imageUrls.map(async (url) => {
                try {
                  const cachedUrl = await imageCache.getOptimizedImage(url, true);
                  cached.set(url, cachedUrl);
                } catch (error) {
                  console.warn('Failed to get cached image:', error);
                }
              })
            ).then(() => {
              setCachedImages(cached);
            });
          });

          // Update cache stats
          imageCache.getCacheStats().then(setCacheStats);
        }
      }
    } catch (error: any) {
      console.error("Error fetching data:", error);
      toast({
        title: t('common.error', 'Error'),
        description: error.message?.includes('fetch') || error.message?.includes('network')
          ? (language === 'vi' ? 'Lỗi kết nối. Vui lòng kiểm tra internet và thử lại.' : 'Connection error. Please check your internet and try again.')
          : error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (url: string, id: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `processed-${id}.jpg`;
      link.click();
      URL.revokeObjectURL(link.href);

      toast({
        title: t('common.success', 'Success'),
        description: t('history.downloaded', 'Image downloaded'),
      });
    } catch (error) {
      toast({
        title: t('common.error', 'Error'),
        description: t('admin.cannot_upload', 'Unable to download image'),
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('history.delete_confirm', 'Are you sure you want to delete this image?'))) return;

    try {
      const imageToDelete = images.find(img => img.id === id);
      
      const { error } = await supabase
        .from("processed_images")
        .delete()
        .eq("id", id);

      if (error) throw error;

      // Remove from cache
      if (imageToDelete?.processed_url) {
        await imageCache.deleteFromIndexedDB(imageToDelete.processed_url);
      }

      setImages(images.filter((img) => img.id !== id));
      
      // Update cache stats
      imageCache.getCacheStats().then(setCacheStats);
      
      toast({
        title: t('common.success', 'Success'),
        description: t('history.deleted', 'Image deleted'),
      });
    } catch (error: any) {
      toast({
        title: t('common.error', 'Error'),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleClearCache = async () => {
    if (!confirm(language === 'vi' 
      ? 'Xóa toàn bộ cache ảnh? Điều này sẽ giải phóng bộ nhớ.' 
      : 'Clear all image cache? This will free up memory.')) return;

    try {
      await imageCache.clearCache();
      setCachedImages(new Map());
      setCacheStats({ count: 0, totalSize: 0 });
      
      toast({
        title: t('common.success', 'Success'),
        description: language === 'vi' ? 'Đã xóa cache' : 'Cache cleared',
      });
    } catch (error: any) {
      toast({
        title: t('common.error', 'Error'),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getOperationLabel = (operation: string) => {
    return tDynamic('operation_type', operation, 'label', operation);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      
      <main className="container mx-auto px-4 pt-24 pb-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold">{t('history.title', 'Processing History')}</h1>
            <p className="text-sm text-muted-foreground">
              {t('history.retention_note', 'Ảnh được tự động xoá sau 30 ngày — hãy tải về ảnh bạn muốn giữ. / Images are deleted after 30 days.')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => fetchData()}
              disabled={loading}
            >
              {language === 'vi' ? 'Làm mới' : 'Refresh'}
            </Button>
            {cacheStats.count > 0 && (
              <Badge variant="secondary" className="gap-1">
                <HardDrive className="w-3 h-3" />
                {cacheStats.count} {language === 'vi' ? 'ảnh' : 'images'} 
                ({(cacheStats.totalSize / 1024 / 1024).toFixed(1)}MB)
              </Badge>
            )}
            {cacheStats.count > 0 && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleClearCache}
              >
                {language === 'vi' ? 'Xóa cache' : 'Clear cache'}
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="p-4">
                <Skeleton className="w-full h-48 mb-4" />
                <Skeleton className="w-24 h-4 mb-2" />
                <Skeleton className="w-32 h-4" />
              </Card>
            ))}
          </div>
        ) : images.length === 0 ? (
          <div className="text-center py-16">
            <ImageIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-2xl font-semibold mb-2">{t('history.no_images', 'No images yet')}</h2>
            <p className="text-muted-foreground mb-6">
              {t('history.start_processing', 'Start processing your first image!')}
            </p>
            <div className="flex gap-4 justify-center">
              <Button onClick={() => navigate("/restoration")}>
                {tDynamic('history', 'restore_photo', 'text', 'Restore Photo')}
              </Button>
              <Button variant="outline" onClick={() => navigate("/studio")}>
                {tDynamic('history', 'ai_enhance', 'text', 'AI Enhance')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {images.map((image, index) => (
              <React.Fragment key={image.id}>
                <Card className="overflow-hidden hover:shadow-lg transition-shadow">
                <div className="relative aspect-square bg-muted">
                  <img
                    src={cachedImages.get(image.processed_url!) || image.processed_url || ""}
                    alt="Processed"
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  {image.status === "processing" && (
                    <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                      <p className="text-sm font-medium">{tDynamic('history', 'processing', 'text', 'Processing...')}</p>
                    </div>
                  )}
                  {cachedImages.has(image.processed_url!) && (
                    <Badge 
                      variant="secondary" 
                      className="absolute top-2 right-2 text-xs gap-1"
                    >
                      <HardDrive className="w-3 h-3" />
                      {language === 'vi' ? 'Cached' : 'Cached'}
                    </Badge>
                  )}
                </div>
                
                <div className="p-4">
                  <div className="mb-3">
                    <span className="inline-block px-2 py-1 bg-primary/10 text-primary text-xs rounded-full mb-2">
                      {getOperationLabel(image.operation_type)}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      {new Date(image.created_at).toLocaleDateString(language === 'vi' ? "vi-VN" : "en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {image.processed_url && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => handleDownload(image.processed_url!, image.id)}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        {tDynamic('history', 'download', 'text', 'Download')}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(image.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
              {/* Show ad after every 6th item */}
              {(index + 1) % 6 === 0 && index !== images.length - 1 && (
                <div className="col-span-1 md:col-span-2 lg:col-span-3">
                  <AdInContent />
                </div>
              )}
              </React.Fragment>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default History;
