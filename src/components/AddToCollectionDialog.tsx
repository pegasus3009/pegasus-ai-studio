import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Check, FolderPlus } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";

interface Collection {
  id: string;
  name: string;
  description: string | null;
}

interface AddToCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  styleId: string;
  styleName: string;
}

export function AddToCollectionDialog({ 
  open, 
  onOpenChange, 
  styleId,
  styleName 
}: AddToCollectionDialogProps) {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [addedCollections, setAddedCollections] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      fetchCollections();
    }
  }, [open, styleId]);

  const fetchCollections = async () => {
    setLoading(true);
    try {
      // Fetch all active collections
      const { data: collectionsData, error: collectionsError } = await supabase
        .from('collections')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (collectionsError) throw collectionsError;

      // Fetch which collections this style is already in
      const { data: itemsData, error: itemsError } = await supabase
        .from('collection_items')
        .select('collection_id')
        .eq('style_id', styleId);

      if (itemsError) throw itemsError;

      setCollections(collectionsData || []);
      setAddedCollections(new Set(itemsData?.map(item => item.collection_id) || []));
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (collectionId: string) => {
    setSubmitting(collectionId);
    try {
      const isAdded = addedCollections.has(collectionId);

      if (isAdded) {
        // Remove from collection
        const { error } = await supabase
          .from('collection_items')
          .delete()
          .eq('collection_id', collectionId)
          .eq('style_id', styleId);

        if (error) throw error;

        setAddedCollections(prev => {
          const newSet = new Set(prev);
          newSet.delete(collectionId);
          return newSet;
        });

        toast({
          title: language === "vi" ? "Đã xóa" : "Removed",
          description: language === "vi" 
            ? "Đã xóa khỏi bộ sưu tập" 
            : "Removed from collection",
        });
      } else {
        // Add to collection
        const { data: { user } } = await supabase.auth.getUser();
        
        const { error } = await supabase
          .from('collection_items')
          .insert([{
            collection_id: collectionId,
            style_id: styleId,
            added_by: user?.id
          }]);

        if (error) throw error;

        setAddedCollections(prev => new Set([...prev, collectionId]));

        toast({
          title: language === "vi" ? "Thành công" : "Success",
          description: language === "vi" 
            ? "Đã thêm vào bộ sưu tập" 
            : "Added to collection",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: error.message,
      });
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {language === "vi" ? "Thêm vào Bộ sưu tập" : "Add to Collection"}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {styleName}
          </p>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : collections.length === 0 ? (
          <div className="py-8 text-center">
            <FolderPlus className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">
              {language === "vi" 
                ? "Chưa có bộ sưu tập nào" 
                : "No collections available"}
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {collections.map((collection) => {
              const isAdded = addedCollections.has(collection.id);
              const isProcessing = submitting === collection.id;

              return (
                <Button
                  key={collection.id}
                  variant={isAdded ? "default" : "outline"}
                  className="w-full justify-between"
                  onClick={() => handleToggle(collection.id)}
                  disabled={isProcessing}
                >
                  <div className="flex items-center gap-2">
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isAdded ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <FolderPlus className="w-4 h-4" />
                    )}
                    <div className="text-left">
                      <div className="font-medium">{collection.name}</div>
                      {collection.description && (
                        <div className="text-xs opacity-70">{collection.description}</div>
                      )}
                    </div>
                  </div>
                  {isAdded && (
                    <Badge variant="secondary" className="ml-2">
                      {language === "vi" ? "Đã thêm" : "Added"}
                    </Badge>
                  )}
                </Button>
              );
            })}
          </div>
        )}

        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {language === "vi" ? "Đóng" : "Close"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
