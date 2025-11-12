import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, X, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";

interface EditCreativeStyleDialogProps {
  style: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStyleUpdated: () => void;
}

const CATEGORIES = [
  "Portrait",
  "Landscape",
  "Abstract",
  "Anime",
  "Realistic",
  "Artistic",
  "Fantasy",
  "Sci-Fi",
  "Cyberpunk",
  "Vintage",
  "Modern",
  "Other"
];

export function EditCreativeStyleDialog({ style, open, onOpenChange, onStyleUpdated }: EditCreativeStyleDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [exampleImages, setExampleImages] = useState<Array<{ before: string; after: string }>>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (style) {
      setName(style.name || "");
      setDescription(style.description || "");
      setPrompt(style.prompt || "");
      setCategory(style.category || "");
      setTags(style.tags || []);
      setExampleImages(style.example_images || []);
    }
  }, [style]);

  const handleAddTag = () => {
    const trimmedTag = newTag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleAddExamplePair = () => {
    setExampleImages([...exampleImages, { before: "", after: "" }]);
  };

  const handleRemoveExamplePair = (index: number) => {
    setExampleImages(exampleImages.filter((_, i) => i !== index));
  };

  const handleExampleChange = (index: number, field: 'before' | 'after', value: string) => {
    const updated = [...exampleImages];
    updated[index][field] = value;
    setExampleImages(updated);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên phong cách!");
      return;
    }
    if (!prompt.trim()) {
      toast.error("Vui lòng nhập prompt!");
      return;
    }

    setIsSubmitting(true);
    try {
      // Filter out empty example pairs
      const validExamples = exampleImages.filter(ex => ex.before.trim() && ex.after.trim());

      const { error } = await supabase
        .from('creative_styles')
        .update({
          name: name.trim(),
          description: description.trim() || null,
          prompt: prompt.trim(),
          category: category || null,
          tags: tags,
          example_images: validExamples
        })
        .eq('id', style.id);

      if (error) throw error;

      toast.success("Đã cập nhật phong cách!");
      onOpenChange(false);
      onStyleUpdated();
    } catch (error: any) {
      console.error('Error updating style:', error);
      toast.error(error.message || "Không thể cập nhật phong cách. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa phong cách sáng tạo</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-name">Tên phong cách *</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="edit-description">Mô tả</Label>
            <Textarea
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </div>

          {/* Category */}
          <div className="space-y-2">
            <Label htmlFor="edit-category">Danh mục</Label>
            <select
              id="edit-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">-- Chọn danh mục --</option>
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Nhập tag..."
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
              />
              <Button type="button" onClick={handleAddTag} variant="secondary">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <Badge key={tag} variant="secondary" className="gap-1">
                  {tag}
                  <button onClick={() => handleRemoveTag(tag)} className="ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          {/* Prompt */}
          <div className="space-y-2">
            <Label htmlFor="edit-prompt">Prompt *</Label>
            <Textarea
              id="edit-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className="font-mono text-sm"
            />
          </div>

          {/* Example Images */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <Label>Ảnh ví dụ (Before/After)</Label>
              <Button type="button" size="sm" variant="outline" onClick={handleAddExamplePair}>
                <Plus className="w-4 h-4 mr-1" />
                Thêm cặp ảnh
              </Button>
            </div>
            <div className="space-y-3">
              {exampleImages.map((pair, index) => (
                <div key={index} className="border rounded-lg p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Cặp ảnh {index + 1}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveExamplePair(index)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">URL Before</Label>
                      <Input
                        placeholder="https://..."
                        value={pair.before}
                        onChange={(e) => handleExampleChange(index, 'before', e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">URL After</Label>
                      <Input
                        placeholder="https://..."
                        value={pair.after}
                        onChange={(e) => handleExampleChange(index, 'after', e.target.value)}
                        className="text-xs"
                      />
                    </div>
                  </div>
                  {pair.before && pair.after && (
                    <div className="grid grid-cols-2 gap-2">
                      <img src={pair.before} alt="Before" className="w-full h-24 object-cover rounded" />
                      <img src={pair.after} alt="After" className="w-full h-24 object-cover rounded" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting || !name.trim() || !prompt.trim()}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Đang lưu...
              </>
            ) : (
              "Lưu thay đổi"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
