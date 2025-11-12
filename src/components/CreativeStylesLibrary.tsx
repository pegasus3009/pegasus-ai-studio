import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Star, TrendingUp, Clock, Users } from "lucide-react";
import { toast } from "sonner";
import { CreateCreativeStyleDialog } from "./CreateCreativeStyleDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CreativeStyle {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  prompt: string;
  image_url: string;
  is_featured: boolean;
  usage_count: number;
  created_at: string;
  profiles?: {
    full_name: string | null;
  } | null;
}

interface CreativeStylesLibraryProps {
  onStyleSelect: (prompt: string, styleId: string) => void;
}

export function CreativeStylesLibrary({ onStyleSelect }: CreativeStylesLibraryProps) {
  const [styles, setStyles] = useState<CreativeStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'featured' | 'usage' | 'latest' | 'hot'>('featured');

  useEffect(() => {
    fetchStyles();
  }, [sortBy]);

  const fetchStyles = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('creative_styles')
        .select('*')
        .eq('is_approved', true);

      // Apply sorting
      if (sortBy === 'featured') {
        query = query.order('is_featured', { ascending: false })
                    .order('usage_count', { ascending: false });
      } else if (sortBy === 'usage') {
        query = query.order('usage_count', { ascending: false });
      } else if (sortBy === 'latest') {
        query = query.order('created_at', { ascending: false });
      } else if (sortBy === 'hot') {
        // Hot = high usage in recent time (simplified: just by usage for now)
        query = query.order('usage_count', { ascending: false })
                    .order('created_at', { ascending: false });
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Fetch profiles separately
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(s => s.user_id))];
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', userIds);
        
        const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
        const stylesWithProfiles = data.map(style => ({
          ...style,
          profiles: profilesMap.get(style.user_id) || null
        }));
        setStyles(stylesWithProfiles);
      } else {
        setStyles(data || []);
      }
    } catch (error: any) {
      console.error('Error fetching styles:', error);
      toast.error("Không thể tải thư viện phong cách");
    } finally {
      setLoading(false);
    }
  };

  const handleStyleClick = async (style: CreativeStyle) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Vui lòng đăng nhập!");
        return;
      }

      // Record usage
      const { error } = await supabase
        .from('creative_style_usage')
        .insert({
          style_id: style.id,
          user_id: user.id
        });

      if (error) throw error;

      onStyleSelect(style.prompt, style.id);
      toast.success(`Đã chọn phong cách: ${style.name}`);
    } catch (error: any) {
      console.error('Error recording usage:', error);
      // Still allow the style to be used even if recording fails
      onStyleSelect(style.prompt, style.id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Thư viện phong cách sáng tạo</h3>
        <div className="flex gap-2">
          <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4" />
                  Nổi bật
                </div>
              </SelectItem>
              <SelectItem value="hot">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Hot
                </div>
              </SelectItem>
              <SelectItem value="usage">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Nhiều lượt dùng
                </div>
              </SelectItem>
              <SelectItem value="latest">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Mới nhất
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
          <CreateCreativeStyleDialog onStyleCreated={fetchStyles} />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      ) : styles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Chưa có phong cách nào. Hãy là người đầu tiên tạo phong cách!
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {styles.map((style) => (
            <Card 
              key={style.id} 
              className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => handleStyleClick(style)}
            >
              <div className="relative">
                <img 
                  src={style.image_url} 
                  alt={style.name}
                  className="w-full h-48 object-cover"
                />
                {style.is_featured && (
                  <Badge 
                    variant="default" 
                    className="absolute top-2 right-2 gap-1"
                  >
                    <Star className="w-3 h-3 fill-current" />
                    Nổi bật
                  </Badge>
                )}
              </div>
              <CardContent className="p-4 space-y-2">
                <h4 className="font-semibold line-clamp-1">{style.name}</h4>
                {style.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {style.description}
                  </p>
                )}
                <div className="flex justify-between items-center text-xs text-muted-foreground">
                  <span>Bởi: {style.profiles?.full_name || "Anonymous"}</span>
                  <span>{style.usage_count} lượt dùng</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
