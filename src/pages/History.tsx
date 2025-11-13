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
import { useLanguage } from "@/contexts/LanguageContext";

interface ProcessedImage {
  id: string;
  original_url: string;
  processed_url: string | null;
  operation_type: string;
  trend_id: string | null;
  status: string;
  created_at: string;
  metadata: any;
}

interface Subscription {
  plan: string;
  status: string;
}

const History = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { tDynamic, language } = useLanguage();
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [credits, setCredits] = useState(0);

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

      // Fetch processed images with limit to prevent timeout
      const { data: imagesData, error: imagesError } = await supabase
        .from("processed_images")
        .select("*")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false })
        .limit(100); // Limit to 100 most recent images

      if (imagesError) throw imagesError;
      setImages(imagesData || []);

      // Fetch subscription info - handle case where user has no subscription
      const { data: subData, error: subError } = await supabase
        .from("subscriptions")
        .select("plan, status")
        .eq("user_id", user?.id)
        .maybeSingle();

      // Only set subscription if we have data, default to free if not found
      if (subData) {
        setSubscription(subData);
      } else {
        setSubscription({ plan: "free", status: "active" });
      }

      // Calculate remaining credits (free plan: 10 images per month)
      const plan = subData?.plan || "free";
      if (plan === "free") {
        const now = new Date();
        const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        
        const { count } = await supabase
          .from("processed_images")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user?.id)
          .gte("created_at", firstDayOfMonth.toISOString());

        setCredits(Math.max(0, 10 - (count || 0)));
      } else {
        setCredits(-1); // Unlimited for premium
      }
    } catch (error: any) {
      console.error("Error fetching data:", error);
      toast({
        title: "Lỗi",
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
        title: "Thành công",
        description: "Đã tải xuống ảnh",
      });
    } catch (error) {
      toast({
        title: "Lỗi",
        description: "Không thể tải xuống ảnh",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa ảnh này?")) return;

    try {
      const { error } = await supabase
        .from("processed_images")
        .delete()
        .eq("id", id);

      if (error) throw error;

      setImages(images.filter((img) => img.id !== id));
      toast({
        title: "Thành công",
        description: "Đã xóa ảnh",
      });
    } catch (error: any) {
      toast({
        title: "Lỗi",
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
      
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4">{tDynamic('history', 'page_title', 'text', 'Lịch sử tạo ảnh')}</h1>
          
          {subscription && (
            <div className="flex items-center gap-4 p-4 bg-card rounded-lg border">
              <ImageIcon className="w-6 h-6 text-primary" />
              <div>
                <p className="font-semibold">
                  {tDynamic('history', 'plan', 'text', 'Plan')}: <span className="text-primary">{subscription.plan === "free" ? tDynamic('history', 'plan_free', 'text', 'Free') : tDynamic('history', 'plan_premium', 'text', 'Premium')}</span>
                </p>
                {subscription.plan === "free" && (
                  <p className="text-sm text-muted-foreground">
                    {tDynamic('history', 'credits_remaining', 'text', 'Credits remaining')}: <span className="font-bold text-foreground">{credits}/10</span> {tDynamic('history', 'images_this_month', 'text', 'images this month')}
                  </p>
                )}
                {subscription.plan !== "free" && (
                  <p className="text-sm text-muted-foreground">
                    {tDynamic('history', 'unlimited_images', 'text', 'Unlimited images')}
                  </p>
                )}
              </div>
              {subscription.plan === "free" && (
                <Button 
                  variant="default" 
                  className="ml-auto"
                  onClick={() => navigate("/premium")}
                >
                  {tDynamic('history', 'upgrade_premium', 'text', 'Upgrade Premium')}
                </Button>
              )}
            </div>
          )}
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
            <h2 className="text-2xl font-semibold mb-2">{tDynamic('history', 'no_images_yet', 'text', 'No images yet')}</h2>
            <p className="text-muted-foreground mb-6">
              {tDynamic('history', 'start_processing', 'text', 'Start processing your first image')}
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
                    src={image.processed_url || image.original_url}
                    alt="Processed"
                    className="w-full h-full object-cover"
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
