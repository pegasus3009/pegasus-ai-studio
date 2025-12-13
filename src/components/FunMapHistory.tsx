import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MapPin, Download, Trash2, Loader2, Clock, Image as ImageIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";

interface GeneratedMap {
  id: string;
  location: string;
  theme: string | null;
  style: string;
  quality: string;
  image_url: string;
  created_at: string;
  credits_used: number;
}

export function FunMapHistory() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [maps, setMaps] = useState<GeneratedMap[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMap, setSelectedMap] = useState<GeneratedMap | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchHistory();
    }
  }, [user]);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('generated_fun_maps')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setMaps(data || []);
    } catch (error: any) {
      console.error('Error fetching map history:', error);
      toast.error(language === "vi" ? "Không thể tải lịch sử" : "Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const { error } = await supabase
        .from('generated_fun_maps')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setMaps(maps.filter(m => m.id !== id));
      if (selectedMap?.id === id) {
        setSelectedMap(null);
      }
      toast.success(language === "vi" ? "Đã xóa" : "Deleted");
    } catch (error: any) {
      console.error('Error deleting map:', error);
      toast.error(language === "vi" ? "Không thể xóa" : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = (map: GeneratedMap) => {
    const link = document.createElement("a");
    link.href = map.image_url;
    link.download = `fun-map-${map.location.replace(/\s+/g, '-')}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(language === "vi" ? "vi-VN" : "en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (maps.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
        <MapPin className="w-16 h-16 mb-4 opacity-50" />
        <p className="text-sm font-medium">
          {language === "vi" ? "Chưa có bản đồ nào" : "No maps yet"}
        </p>
        <p className="text-xs">
          {language === "vi" 
            ? "Tạo bản đồ đầu tiên của bạn ở tab Tạo mới" 
            : "Create your first map in the Create tab"}
        </p>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Left Panel - History List */}
      <Card className="p-4">
        <Label className="text-base font-semibold mb-4 block">
          {language === "vi" ? "Lịch sử bản đồ" : "Map History"} ({maps.length})
        </Label>
        <ScrollArea className="h-[500px] pr-2">
          <div className="space-y-3">
            {maps.map((map) => (
              <Card
                key={map.id}
                className={`p-3 cursor-pointer hover:bg-muted/50 transition-colors ${
                  selectedMap?.id === map.id ? "ring-2 ring-primary" : ""
                }`}
                onClick={() => setSelectedMap(map)}
              >
                <div className="flex gap-3">
                  <div className="w-16 h-16 rounded-md overflow-hidden bg-muted flex-shrink-0">
                    <img 
                      src={map.image_url} 
                      alt={map.location}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/placeholder.svg";
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{map.location}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {map.style}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {map.quality}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(map.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </ScrollArea>
      </Card>

      {/* Right Panel - Preview */}
      <Card className="p-6">
        {selectedMap ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">{selectedMap.location}</Label>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => handleDownload(selectedMap)}
                >
                  <Download className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Tải xuống" : "Download"}
                </Button>
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => handleDelete(selectedMap.id)}
                  disabled={deletingId === selectedMap.id}
                >
                  {deletingId === selectedMap.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="rounded-lg overflow-hidden border border-border">
              <img 
                src={selectedMap.image_url} 
                alt={selectedMap.location}
                className="w-full h-auto object-contain"
              />
            </div>

            <div className="space-y-2 text-sm">
              {selectedMap.theme && (
                <p>
                  <span className="text-muted-foreground">
                    {language === "vi" ? "Chủ đề: " : "Theme: "}
                  </span>
                  {selectedMap.theme}
                </p>
              )}
              <p>
                <span className="text-muted-foreground">
                  {language === "vi" ? "Phong cách: " : "Style: "}
                </span>
                {selectedMap.style}
              </p>
              <p>
                <span className="text-muted-foreground">
                  {language === "vi" ? "Thời gian: " : "Created: "}
                </span>
                {formatDate(selectedMap.created_at)}
              </p>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
            <ImageIcon className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-sm font-medium">
              {language === "vi" ? "Chọn bản đồ để xem" : "Select a map to preview"}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}