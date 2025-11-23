import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2, Image as ImageIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { useLanguage } from "@/contexts/LanguageContext";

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

  const fetchData = async () => {
    try {
      setLoading(true);

      // Fetch processed images - select only needed fields for faster loading
      const { data: imagesData, error: imagesError } = await supabase
        .from("processed_images")
        .select("id, processed_url, operation_type, status, created_at")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (imagesError) throw imagesError;
      setImages(imagesData || []);
    } catch (error: any) {
      console.error("Error fetching data:", error);
      toast({
        title: t('common.error', 'Error'),
        description: error.message,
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
      const { error } = await supabase
        .from("processed_images")
        .delete()
        .eq("id", id);

      if (error) throw error;

      setImages(images.filter((img) => img.id !== id));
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

  const getOperationLabel = (operation: string) => {
    return tDynamic('operation_type', operation, 'label', operation);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      
      <main className="container mx-auto px-4 pt-24 pb-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold">{t('history.title', 'Processing History')}</h1>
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
            {images.map((image) => (
              <Card key={image.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <div className="relative aspect-square">
                  <img
                    src={image.processed_url || ""}
                    alt="Processed"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {image.status === "processing" && (
                    <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                      <p className="text-sm font-medium">{tDynamic('history', 'processing', 'text', 'Processing...')}</p>
                    </div>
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
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default History;
