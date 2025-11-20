import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Upload, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface AddCustomStyleDialogProps {
  onStyleAdded: () => void;
}

export function AddCustomStyleDialog({ onStyleAdded }: AddCustomStyleDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG hoặc WEBP.");
        return;
      }
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 5MB.");
        return;
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng đặt tên cho phong cách!");
      return;
    }
    if (!imageFile) {
      toast.error("Vui lòng chọn ảnh mẫu!");
      return;
    }

    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Vui lòng đăng nhập!");
        return;
      }

      // Upload image to Supabase storage
      const fileName = `${user.id}/${Date.now()}-${imageFile.name}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, imageFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      // Save to database
      const { error: dbError } = await supabase
        .from('custom_style_presets')
        .insert({
          user_id: user.id,
          name: name.trim(),
          description: description.trim() || null,
          image_url: publicUrl
        });

      if (dbError) throw dbError;

      toast.success("Đã thêm phong cách mới!");
      setOpen(false);
      setName("");
      setDescription("");
      setImageFile(null);
      setImagePreview(null);
      onStyleAdded();
    } catch (error: any) {
      console.error('Error adding custom style:', error);
      toast.error(error.message || "Không thể thêm phong cách. Vui lòng thử lại.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Plus className="w-4 h-4" />
          Thêm phong cách
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Thêm phong cách tùy chỉnh</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="style-name">Tên phong cách *</Label>
            <Input
              id="style-name"
              placeholder="VD: Phong cách cổ điển"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="style-description">Mô tả</Label>
            <Textarea
              id="style-description"
              placeholder="VD: Phong cách nghệ thuật cổ điển châu Âu thế kỷ 18..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={200}
            />
          </div>

          <div className="space-y-2">
            <Label>Ảnh mẫu phong cách *</Label>
            <input
              id="style-image"
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="sr-only"
            />
            <label htmlFor="style-image">
              <Button variant="outline" className="w-full" asChild>
                <span className="cursor-pointer">
                  <Upload className="w-4 h-4 mr-2" />
                  {imageFile ? "✓ Đã chọn ảnh" : "Chọn ảnh mẫu"}
                </span>
              </Button>
            </label>
            {imagePreview && (
              <div className="mt-2 border rounded-lg overflow-hidden relative">
                <img src={imagePreview} alt="Preview" className="w-full h-32 object-cover" />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-6 w-6 rounded-full opacity-80 hover:opacity-100"
                  onClick={() => {
                    setImagePreview(null);
                    setImageFile(null);
                  }}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Định dạng: JPG, PNG, WEBP. Tối đa 5MB.
            </p>
          </div>

          <Button 
            onClick={handleSubmit} 
            disabled={isUploading || !name.trim() || !imageFile}
            className="w-full"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Đang tải lên...
              </>
            ) : (
              "Thêm phong cách"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
