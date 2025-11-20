import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, Upload, Sparkles, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PLATFORMS = [
  "instagram", "facebook", "linkedin", "twitter", "tiktok", 
  "youtube", "business", "minimal"
];

export default function AdminSocialIDTemplates() {
  const { isAdmin, loading } = useAdminCheck();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const [formData, setFormData] = useState({
    platform: "",
    name: "",
    template_image_url: "",
    background_color: "#ffffff",
    text_color: "#000000",
    accent_color: "#3b82f6",
    qr_position: { x: 0, y: 0 },
    photo_position: { x: 0, y: 0, width: 0, height: 0 },
    text_positions: {},
    is_active: true,
    display_order: 0,
    ai_analysis: {},
    design_patterns: "",
    texture_description: "",
  });

  const { data: templates, isLoading } = useQuery({
    queryKey: ["admin-social-id-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("social_id_templates")
        .select("*")
        .order("display_order", { ascending: true });
      
      if (error) throw error;
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const { error } = await supabase
        .from("social_id_templates")
        .insert([data]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-social-id-templates"] });
      toast.success("Template created successfully");
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: any) => {
      const { error } = await supabase
        .from("social_id_templates")
        .update(data)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-social-id-templates"] });
      toast.success("Template updated successfully");
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("social_id_templates")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-social-id-templates"] });
      toast.success("Template deleted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("social-id-templates")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("social-id-templates")
        .getPublicUrl(filePath);

      setFormData({ ...formData, template_image_url: publicUrl });
      toast.success("Image uploaded successfully");

      // Automatically analyze the uploaded template
      await analyzeTemplate(publicUrl);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setUploading(false);
    }
  };

  const analyzeTemplate = async (imageUrl: string) => {
    if (!imageUrl) {
      toast.error("Please upload a template image first");
      return;
    }

    setAnalyzing(true);
    toast.info("Analyzing template design with AI...");

    try {
      const { data, error } = await supabase.functions.invoke('analyze-template-design', {
        body: {
          templateImageUrl: imageUrl,
          platform: formData.platform
        }
      });

      if (error) throw error;

      if (data?.analysis) {
        // Update form data with AI analysis
        setFormData(prev => ({
          ...prev,
          ai_analysis: data.analysis,
          design_patterns: data.analysis.visualPatterns || data.analysis.patterns || "",
          texture_description: data.analysis.backgroundDesign?.texture || data.analysis.texture || "",
          // Try to extract colors if provided
          background_color: data.analysis.backgroundDesign?.primaryColor || 
                           data.analysis.colors?.primary || 
                           prev.background_color,
          accent_color: data.analysis.backgroundDesign?.accentColor || 
                       data.analysis.colors?.accent || 
                       prev.accent_color,
          // Extract position recommendations if provided
          photo_position: data.analysis.recommendedPositions?.photo || prev.photo_position,
          qr_position: data.analysis.recommendedPositions?.qrCode || prev.qr_position,
        }));

        toast.success("Template analyzed successfully! Review and adjust the extracted information.");
      }
    } catch (error: any) {
      console.error('Analysis error:', error);
      toast.error(error.message || "Failed to analyze template");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (template: any) => {
    setEditingTemplate(template);
    setFormData({
      platform: template.platform,
      name: template.name,
      template_image_url: template.template_image_url,
      background_color: template.background_color || "#ffffff",
      text_color: template.text_color || "#000000",
      accent_color: template.accent_color || "#3b82f6",
      qr_position: template.qr_position || { x: 0, y: 0 },
      photo_position: template.photo_position || { x: 0, y: 0, width: 0, height: 0 },
      text_positions: template.text_positions || {},
      is_active: template.is_active,
      display_order: template.display_order,
      ai_analysis: template.ai_analysis || {},
      design_patterns: template.design_patterns || "",
      texture_description: template.texture_description || "",
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingTemplate(null);
    setFormData({
      platform: "",
      name: "",
      template_image_url: "",
      background_color: "#ffffff",
      text_color: "#000000",
      accent_color: "#3b82f6",
      qr_position: { x: 0, y: 0 },
      photo_position: { x: 0, y: 0, width: 0, height: 0 },
      text_positions: {},
      is_active: true,
      display_order: 0,
      ai_analysis: {},
      design_patterns: "",
      texture_description: "",
    });
  };

  if (loading || !isAdmin) {
    return null;
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Social ID Templates</h1>
            <p className="text-muted-foreground">Manage pre-configured card templates</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Template
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingTemplate ? "Edit Template" : "Create New Template"}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Platform</Label>
                    <Select
                      value={formData.platform}
                      onValueChange={(value) => setFormData({ ...formData, platform: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select platform" />
                      </SelectTrigger>
                      <SelectContent>
                        {PLATFORMS.map((platform) => (
                          <SelectItem key={platform} value={platform}>
                            {platform}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Template Name</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Template Image</Label>
                  <div className="flex gap-2">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploading || analyzing}
                    />
                    {formData.template_image_url && (
                      <Button 
                        type="button" 
                        onClick={() => analyzeTemplate(formData.template_image_url)}
                        disabled={analyzing}
                        variant="secondary"
                      >
                        {analyzing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4 mr-2" />
                            Re-analyze
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                  {uploading && <p className="text-sm text-muted-foreground">Uploading image...</p>}
                  {analyzing && <p className="text-sm text-primary">AI is analyzing the template design...</p>}
                  {formData.template_image_url && (
                    <div className="space-y-2">
                      <img
                        src={formData.template_image_url}
                        alt="Preview"
                        className="w-full max-w-xs h-auto object-cover rounded border"
                      />
                    </div>
                  )}
                </div>

                {/* AI Analysis Results */}
                {formData.design_patterns && (
                  <div className="space-y-2">
                    <Label>Design Patterns (AI Detected)</Label>
                    <Textarea
                      value={formData.design_patterns}
                      onChange={(e) => setFormData({ ...formData, design_patterns: e.target.value })}
                      rows={3}
                      placeholder="Decorative patterns, watermarks, geometric shapes..."
                    />
                  </div>
                )}

                {formData.texture_description && (
                  <div className="space-y-2">
                    <Label>Texture Description (AI Detected)</Label>
                    <Textarea
                      value={formData.texture_description}
                      onChange={(e) => setFormData({ ...formData, texture_description: e.target.value })}
                      rows={2}
                      placeholder="Background texture details..."
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Background Color</Label>
                    <Input
                      type="color"
                      value={formData.background_color}
                      onChange={(e) => setFormData({ ...formData, background_color: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Text Color</Label>
                    <Input
                      type="color"
                      value={formData.text_color}
                      onChange={(e) => setFormData({ ...formData, text_color: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Accent Color</Label>
                    <Input
                      type="color"
                      value={formData.accent_color}
                      onChange={(e) => setFormData({ ...formData, accent_color: e.target.value })}
                    />
                  </div>
                </div>

                {/* Photo Position */}
                <div className="space-y-2">
                  <Label>Photo Position (x, y, width, height)</Label>
                  <div className="grid grid-cols-4 gap-2">
                    <Input
                      type="number"
                      placeholder="X"
                      value={formData.photo_position.x}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        photo_position: { ...formData.photo_position, x: parseInt(e.target.value) || 0 }
                      })}
                    />
                    <Input
                      type="number"
                      placeholder="Y"
                      value={formData.photo_position.y}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        photo_position: { ...formData.photo_position, y: parseInt(e.target.value) || 0 }
                      })}
                    />
                    <Input
                      type="number"
                      placeholder="Width"
                      value={formData.photo_position.width}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        photo_position: { ...formData.photo_position, width: parseInt(e.target.value) || 0 }
                      })}
                    />
                    <Input
                      type="number"
                      placeholder="Height"
                      value={formData.photo_position.height}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        photo_position: { ...formData.photo_position, height: parseInt(e.target.value) || 0 }
                      })}
                    />
                  </div>
                </div>

                {/* QR Position */}
                <div className="space-y-2">
                  <Label>QR Code Position (x, y)</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      placeholder="X"
                      value={formData.qr_position.x}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        qr_position: { ...formData.qr_position, x: parseInt(e.target.value) || 0 }
                      })}
                    />
                    <Input
                      type="number"
                      placeholder="Y"
                      value={formData.qr_position.y}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        qr_position: { ...formData.qr_position, y: parseInt(e.target.value) || 0 }
                      })}
                    />
                  </div>
                </div>

                {/* Text Positions */}
                <div className="space-y-2">
                  <Label>Text Positions</Label>
                  <div className="space-y-3">
                    {['full_name', 'username', 'title', 'email', 'phone', 'website', 'bio'].map((field) => (
                      <div key={field} className="grid grid-cols-5 gap-2 items-center">
                        <Label className="text-sm capitalize">{field.replace('_', ' ')}</Label>
                        <Input
                          type="number"
                          placeholder="X"
                          value={(formData.text_positions as any)[field]?.x || 0}
                          onChange={(e) => setFormData({ 
                            ...formData, 
                            text_positions: { 
                              ...formData.text_positions, 
                              [field]: { 
                                ...((formData.text_positions as any)[field] || {}), 
                                x: parseInt(e.target.value) || 0 
                              }
                            }
                          })}
                        />
                        <Input
                          type="number"
                          placeholder="Y"
                          value={(formData.text_positions as any)[field]?.y || 0}
                          onChange={(e) => setFormData({ 
                            ...formData, 
                            text_positions: { 
                              ...formData.text_positions, 
                              [field]: { 
                                ...((formData.text_positions as any)[field] || {}), 
                                y: parseInt(e.target.value) || 0 
                              }
                            }
                          })}
                        />
                        <Input
                          type="number"
                          placeholder="Font Size"
                          value={(formData.text_positions as any)[field]?.fontSize || 16}
                          onChange={(e) => setFormData({ 
                            ...formData, 
                            text_positions: { 
                              ...formData.text_positions, 
                              [field]: { 
                                ...((formData.text_positions as any)[field] || {}), 
                                fontSize: parseInt(e.target.value) || 16 
                              }
                            }
                          })}
                        />
                        <Input
                          type="number"
                          placeholder="Max Width"
                          value={(formData.text_positions as any)[field]?.maxWidth || 200}
                          onChange={(e) => setFormData({ 
                            ...formData, 
                            text_positions: { 
                              ...formData.text_positions, 
                              [field]: { 
                                ...((formData.text_positions as any)[field] || {}), 
                                maxWidth: parseInt(e.target.value) || 200 
                              }
                            }
                          })}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Display Order</Label>
                    <Input
                      type="number"
                      value={formData.display_order}
                      onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) })}
                    />
                  </div>
                  <div className="flex items-center space-x-2 pt-8">
                    <Switch
                      checked={formData.is_active}
                      onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                    />
                    <Label>Active</Label>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDialogOpen(false);
                      resetForm();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    {editingTemplate ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div>Loading templates...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates?.map((template) => (
              <Card key={template.id} className="p-4">
                <div className="space-y-4">
                  <img
                    src={template.template_image_url}
                    alt={template.name}
                    className="w-full h-48 object-cover rounded"
                  />
                  <div>
                    <h3 className="font-semibold">{template.name}</h3>
                    <p className="text-sm text-muted-foreground capitalize">{template.platform}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-sm ${template.is_active ? 'text-green-600' : 'text-gray-500'}`}>
                      {template.is_active ? 'Active' : 'Inactive'}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(template)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (confirm('Are you sure you want to delete this template?')) {
                            deleteMutation.mutate(template.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
