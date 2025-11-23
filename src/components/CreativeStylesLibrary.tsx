import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Star, TrendingUp, Clock, Users, FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { CreateCreativeStyleDialog } from "./CreateCreativeStyleDialog";
import { CreativeStyleReferenceDialog } from "./CreativeStyleReferenceDialog";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { resolveImageUrl } from "@/lib/imageUtils";
import { useAuth } from "@/hooks/useAuth";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CATEGORIES = [
  "Portrait",
  "Landscape",
  "Abstract",
  "Anime",
  "Animals",
  "Realistic",
  "Artistic",
  "Fantasy",
  "Sci-Fi",
  "Cyberpunk",
  "Vintage",
  "Modern",
  "Other"
];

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
  category: string | null;
  tags: string[];
  example_images: Array<{ before: string; after: string }>;
  profiles?: {
    full_name: string | null;
  } | null;
}

interface CreativeStylesLibraryProps {
  onStyleSelect?: (prompt: string, styleId: string, referenceImage: string, templateImageUrl: string) => void;
}

export function CreativeStylesLibrary({ onStyleSelect }: CreativeStylesLibraryProps) {
  const { t, tDynamic } = useLanguage();
  const { user } = useAuth();
  const [styles, setStyles] = useState<CreativeStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'featured' | 'usage' | 'latest' | 'hot'>('latest');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [collections, setCollections] = useState<Array<{id: string; name: string}>>([]);
  const [hoveredStyle, setHoveredStyle] = useState<string | null>(null);
  const [referenceDialogOpen, setReferenceDialogOpen] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<CreativeStyle | null>(null);
  const [addToCollectionOpen, setAddToCollectionOpen] = useState(false);
  const [styleToAdd, setStyleToAdd] = useState<{id: string; name: string} | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string>("");
  const [popularTags, setPopularTags] = useState<{ tag: string; count: number }[]>([]);

  useEffect(() => {
    fetchCollections();
    checkAdminStatus();
    fetchPopularTags();
  }, [user]);

  useEffect(() => {
    fetchStyles();
  }, [sortBy, selectedCategory, selectedCollection, selectedTag]);

  const checkAdminStatus = async () => {
    if (!user) {
      setIsAdmin(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .maybeSingle();

      if (error) {
        console.error('Error checking admin status:', error);
        setIsAdmin(false);
        return;
      }

      setIsAdmin(!!data);
    } catch (error) {
      console.error('Error checking admin status:', error);
      setIsAdmin(false);
    }
  };

  const fetchCollections = async () => {
    try {
      const { data, error } = await supabase
        .from('collections')
        .select('id, name')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setCollections(data || []);
    } catch (error) {
      console.error('Error fetching collections:', error);
    }
  };

  const fetchPopularTags = async () => {
    try {
      const { data, error } = await supabase
        .from('creative_styles')
        .select('tags')
        .eq('is_approved', true);

      if (error) throw error;

      // Count tag occurrences
      const tagCount: { [key: string]: number } = {};
      data?.forEach((style) => {
        style.tags?.forEach((tag) => {
          tagCount[tag] = (tagCount[tag] || 0) + 1;
        });
      });

      // Sort by count and get top 10
      const sortedTags = Object.entries(tagCount)
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      setPopularTags(sortedTags);
    } catch (error) {
      console.error('Error fetching popular tags:', error);
    }
  };

  const fetchStyles = async () => {
    setLoading(true);
    try {
      let styleIds: string[] | null = null;

      // If filtering by collection, get style IDs from collection_items first
      if (selectedCollection !== 'all') {
        const { data: collectionItems, error: collectionError } = await supabase
          .from('collection_items')
          .select('style_id')
          .eq('collection_id', selectedCollection);

        if (collectionError) throw collectionError;
        styleIds = collectionItems?.map(item => item.style_id) || [];
        
        // If collection is empty, return empty results
        if (styleIds.length === 0) {
          setStyles([]);
          setLoading(false);
          return;
        }
      }

      let query = supabase
        .from('creative_styles')
        .select('*')
        .eq('is_approved', true);

      // Apply collection filter
      if (styleIds && styleIds.length > 0) {
        query = query.in('id', styleIds);
      }

      // Apply category filter
      if (selectedCategory !== 'all') {
        query = query.eq('category', selectedCategory);
      }

      // Apply tag filter
      if (selectedTag) {
        query = query.contains('tags', [selectedTag]);
      }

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
          example_images: (style.example_images || []) as Array<{ before: string; after: string }>,
          profiles: profilesMap.get(style.user_id) || null
        }));
        setStyles(stylesWithProfiles as any);
      } else {
        setStyles((data || []) as any);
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

      // Check if style has required data
      if (!style.image_url || style.image_url.trim() === '') {
        toast.error("Phong cách này chưa có ảnh mẫu. Vui lòng chọn phong cách khác hoặc liên hệ admin.");
        return;
      }

      if (!style.prompt || style.prompt.trim() === '') {
        toast.error("Phong cách này chưa được cấu hình đầy đủ. Vui lòng chọn phong cách khác hoặc liên hệ admin.");
        return;
      }

      // If onStyleSelect is provided (from parent like Trends page), use it
      if (onStyleSelect) {
        onStyleSelect(style.prompt, style.id, style.image_url, style.name);
        return;
      }

      // Otherwise, open the dialog (default behavior)
      setSelectedStyle(style);
      setReferenceDialogOpen(true);
    } catch (error: any) {
      console.error('Error:', error);
      toast.error("Có lỗi xảy ra");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h3 className="text-lg font-semibold">{t('creative_library.title', 'Creative Style Library')}</h3>
      </div>

      {/* Popular Tags */}
      {popularTags.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-sm font-medium text-muted-foreground">
            {t('creative_library.popular_tags', 'Phổ biến')}:
          </span>
          <Badge
            variant={selectedTag === "" ? "default" : "outline"}
            className="cursor-pointer transition-colors hover:bg-accent"
            onClick={() => setSelectedTag("")}
          >
            {t('creative_library.all_tags', 'Tất cả')}
          </Badge>
          {popularTags.map(({ tag, count }) => (
            <Badge
              key={tag}
              variant={selectedTag === tag ? "default" : "outline"}
              className="cursor-pointer transition-colors hover:bg-accent"
              onClick={() => setSelectedTag(tag)}
            >
              {t(`tags.${tag}`, tag)} <span className="ml-1 text-xs opacity-70">({count})</span>
            </Badge>
          ))}
        </div>
      )}

      <div className="flex gap-2 flex-wrap justify-between items-center">
        <div className="flex gap-2 flex-wrap">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Danh mục" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('creative_library.all', 'All')}</SelectItem>
              {CATEGORIES.map(cat => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select value={selectedCollection} onValueChange={setSelectedCollection}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder={t('creative_library.collection', 'Collection')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('creative_library.all_collections', 'All Collections')}</SelectItem>
              {collections.map(col => (
                <SelectItem key={col.id} value={col.id}>{col.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4" />
                  {t('creative_library.featured', 'Featured')}
                </div>
              </SelectItem>
              <SelectItem value="hot">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  {t('creative_library.hot', 'Hot')}
                </div>
              </SelectItem>
              <SelectItem value="usage">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  {t('creative_library.most_used', 'Most Used')}
                </div>
              </SelectItem>
              <SelectItem value="latest">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  {t('creative_library.latest', 'Latest')}
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <CreateCreativeStyleDialog onStyleCreated={fetchStyles} />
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
          {styles.map((style) => {
            const isIncomplete = !style.image_url || style.image_url.trim() === '' || !style.prompt || style.prompt.trim() === '';
            
            return (
              <Card 
                key={style.id} 
                className={`overflow-hidden transition-all group ${
                  isIncomplete 
                    ? 'opacity-50 cursor-not-allowed' 
                    : 'hover:shadow-lg cursor-pointer'
                }`}
                onClick={() => {
                  if (!isIncomplete) {
                    handleStyleClick(style);
                  }
                }}
                onMouseEnter={() => !isIncomplete && setHoveredStyle(style.id)}
                onMouseLeave={() => setHoveredStyle(null)}
              >
                <div className="relative bg-muted/30 group/image">
                  {isIncomplete && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                      <Badge variant="destructive" className="text-xs">
                        Chưa đầy đủ
                      </Badge>
                    </div>
                  )}
                  <div className="relative">
                    {/* Loading skeleton */}
                    <div className="absolute inset-0 w-full h-48 bg-muted/50 rounded animate-pulse z-0" />
                    
                    {style.image_url && style.image_url.trim() !== '' ? (
                      <img 
                        src={resolveImageUrl(style.image_url)} 
                        alt={style.name}
                        loading="lazy"
                        decoding="async"
                        className="relative w-full h-48 object-contain transition-all will-change-transform z-10"
                        onLoad={(e) => {
                          const target = e.currentTarget;
                          const skeleton = target.previousElementSibling;
                          if (skeleton) {
                            (skeleton as HTMLElement).style.display = 'none';
                          }
                        }}
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.style.display = 'none';
                          const skeleton = target.previousElementSibling;
                          if (skeleton) {
                            (skeleton as HTMLElement).style.display = 'none';
                          }
                          const parent = target.parentElement?.querySelector('.image-fallback');
                          if (parent) {
                            (parent as HTMLElement).style.display = 'flex';
                          }
                        }}
                      />
                    ) : null}
                    <div 
                      className="image-fallback w-full h-48 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center"
                      style={{ display: style.image_url && style.image_url.trim() !== '' ? 'none' : 'flex' }}
                    >
                      <svg className="w-12 h-12 text-primary/40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  </div>
                  {/* Full Image Preview on Hover */}
                  {style.image_url && style.image_url.trim() !== '' && (
                    <div className="absolute inset-0 opacity-0 group-hover/image:opacity-100 transition-opacity duration-300 pointer-events-none z-10">
                      <div className="absolute inset-0 bg-background/98 backdrop-blur-sm flex items-center justify-center p-6">
                        <img 
                          src={resolveImageUrl(style.image_url)} 
                          alt={style.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-contain rounded-lg shadow-2xl transform scale-110 transition-transform duration-300"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                    </div>
                  )}
                {style.is_featured && (
                  <Badge 
                    variant="default" 
                    className="absolute top-2 right-2 gap-1"
                  >
                    <Star className="w-3 h-3 fill-current" />
                    {t('creative_library.featured', 'Featured')}
                  </Badge>
                )}
                {style.category && (
                  <Badge 
                    variant="secondary" 
                    className="absolute top-2 left-2"
                  >
                    {style.category}
                  </Badge>
                )}
                
                {/* Hover Preview Gallery */}
                {hoveredStyle === style.id && style.example_images && style.example_images.length > 0 && (
                  <div className="absolute inset-0 bg-background/95 p-2 animate-in fade-in duration-200">
                    <div className="h-full overflow-y-auto space-y-2">
                      {style.example_images.map((pair, idx) => (
                        <div key={idx} className="grid grid-cols-2 gap-1">
                          <div className="text-center">
                            <img src={pair.before} alt="Before" className="w-full h-20 object-cover rounded" />
                            <span className="text-xs text-muted-foreground">Before</span>
                          </div>
                          <div className="text-center">
                            <img src={pair.after} alt="After" className="w-full h-20 object-cover rounded" />
                            <span className="text-xs text-muted-foreground">After</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <CardContent className="p-4 space-y-2">
                <h4 className="font-semibold line-clamp-1">{tDynamic('creative_style', style.id, 'name', style.name)}</h4>
                {style.description && (
                  <p className="text-xs text-muted-foreground">
                    {tDynamic('creative_style', style.id, 'description', style.description)}
                  </p>
                )}
                {style.tags && style.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {(() => {
                      const translatedTags = tDynamic('creative_style', style.id, 'tags', style.tags.join(', '));
                      const tagArray = translatedTags.split(',').map(t => t.trim()).filter(Boolean);
                      return tagArray.slice(0, 3).map((tag, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ));
                    })()}
                    {style.tags.length > 3 && (
                      <Badge variant="outline" className="text-xs">
                        +{style.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                )}
                <div className="flex justify-between items-center text-xs text-muted-foreground">
                  <span>{t('creative_library.by', 'By')}: {style.profiles?.full_name || "Anonymous"}</span>
                  <span>{style.usage_count} {t('creative_library.uses', 'uses')}</span>
                </div>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full mt-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      setStyleToAdd({ id: style.id, name: style.name });
                      setAddToCollectionOpen(true);
                    }}
                  >
                    <FolderPlus className="w-4 h-4 mr-2" />
                    {t('creative_library.add_to_collection', 'Add to Collection')}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
          })}
        </div>
      )}

      {selectedStyle && (
        <CreativeStyleReferenceDialog
          open={referenceDialogOpen}
          onOpenChange={(open) => {
            setReferenceDialogOpen(open);
            if (!open) {
              // Reset selected style when dialog closes
              setSelectedStyle(null);
            }
          }}
          styleName={selectedStyle.name}
          stylePrompt={selectedStyle.prompt}
          styleImageUrl={selectedStyle.image_url || ''}
          styleId={selectedStyle.id}
        />
      )}

      {styleToAdd && (
        <AddToCollectionDialog
          open={addToCollectionOpen}
          onOpenChange={setAddToCollectionOpen}
          styleId={styleToAdd.id}
          styleName={styleToAdd.name}
        />
      )}
    </div>
  );
}
