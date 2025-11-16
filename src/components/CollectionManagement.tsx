import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Pencil, Trash2, FolderOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";

interface Collection {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  _count?: number;
}

export function CollectionManagement() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    display_order: 0,
    is_active: true,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchCollections();
  }, []);

  const fetchCollections = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('collections')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;

      // Fetch counts
      const collectionsWithCounts = await Promise.all(
        (data || []).map(async (collection) => {
          const { count } = await supabase
            .from('collection_items')
            .select('*', { count: 'exact', head: true })
            .eq('collection_id', collection.id);
          
          return { ...collection, _count: count || 0 };
        })
      );

      setCollections(collectionsWithCounts);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (editingCollection) {
        const { error } = await supabase
          .from('collections')
          .update(formData)
          .eq('id', editingCollection.id);

        if (error) throw error;

        toast({
          title: language === "vi" ? "Thành công" : "Success",
          description: language === "vi" ? "Đã cập nhật bộ sưu tập" : "Collection updated",
        });
      } else {
        const { error } = await supabase
          .from('collections')
          .insert([formData]);

        if (error) throw error;

        toast({
          title: language === "vi" ? "Thành công" : "Success",
          description: language === "vi" ? "Đã tạo bộ sưu tập mới" : "Collection created",
        });
      }

      setDialogOpen(false);
      resetForm();
      fetchCollections();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (collection: Collection) => {
    setEditingCollection(collection);
    setFormData({
      name: collection.name,
      description: collection.description || "",
      display_order: collection.display_order,
      is_active: collection.is_active,
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(language === "vi" ? "Xác nhận xóa bộ sưu tập này?" : "Confirm delete this collection?")) {
      return;
    }

    try {
      const { error } = await supabase
        .from('collections')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: language === "vi" ? "Thành công" : "Success",
        description: language === "vi" ? "Đã xóa bộ sưu tập" : "Collection deleted",
      });

      fetchCollections();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: error.message,
      });
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      display_order: 0,
      is_active: true,
    });
    setEditingCollection(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            {language === "vi" ? "Quản lý Bộ sưu tập" : "Manage Collections"}
          </h2>
          <p className="text-muted-foreground">
            {language === "vi" 
              ? "Tạo và quản lý các bộ sưu tập như Halloween, Giáng sinh, Tết..." 
              : "Create and manage collections like Halloween, Christmas, New Year..."}
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              {language === "vi" ? "Tạo Bộ sưu tập" : "Create Collection"}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingCollection
                  ? (language === "vi" ? "Chỉnh sửa Bộ sưu tập" : "Edit Collection")
                  : (language === "vi" ? "Tạo Bộ sưu tập mới" : "Create New Collection")}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>{language === "vi" ? "Tên" : "Name"}</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={language === "vi" ? "Ví dụ: Halloween 2024" : "E.g. Halloween 2024"}
                  required
                />
              </div>
              <div>
                <Label>{language === "vi" ? "Mô tả" : "Description"}</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={language === "vi" ? "Mô tả ngắn về bộ sưu tập" : "Short description"}
                  rows={3}
                />
              </div>
              <div>
                <Label>{language === "vi" ? "Thứ tự hiển thị" : "Display Order"}</Label>
                <Input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) })}
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4"
                />
                <Label htmlFor="is_active">
                  {language === "vi" ? "Kích hoạt" : "Active"}
                </Label>
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}
                >
                  {language === "vi" ? "Hủy" : "Cancel"}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editingCollection
                    ? (language === "vi" ? "Cập nhật" : "Update")
                    : (language === "vi" ? "Tạo" : "Create")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {collections.map((collection) => (
          <Card key={collection.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg">{collection.name}</CardTitle>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleEdit(collection)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(collection.id)}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">
                {collection.description || (language === "vi" ? "Không có mô tả" : "No description")}
              </p>
              <div className="flex items-center gap-2">
                <Badge variant={collection.is_active ? "default" : "secondary"}>
                  {collection.is_active 
                    ? (language === "vi" ? "Đang hoạt động" : "Active")
                    : (language === "vi" ? "Tạm ngưng" : "Inactive")}
                </Badge>
                <Badge variant="outline">
                  {collection._count} {language === "vi" ? "phong cách" : "styles"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {collections.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <FolderOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">
              {language === "vi" 
                ? "Chưa có bộ sưu tập nào. Tạo bộ sưu tập đầu tiên!" 
                : "No collections yet. Create your first collection!"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
