import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { Plus, Edit, Trash2, TrendingUp, Languages, Loader2, Download, Check, X, ExternalLink, Clock, RefreshCw, CheckCheck, XCircle, Eye, ImageIcon, Upload, User } from "lucide-react";
import { uploadBase64ToStorage } from "@/lib/uploadBase64Image";
import { optimizeImage, formatBytes } from "@/lib/imageOptimization";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { saveBilingualTranslations } from "@/lib/translationUtils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface CustomPromptOption {
  prompt: string;
  transformMode?: 1 | 2 | 3;
  intensity?: number;
  operation?: 'apply-style' | 'mimic-style';
  options?: any;
}

interface TrendTemplate {
  id: string;
  title: string;
  description: string;
  tag: string;
  preview_image_url: string | null;
  base_prompt: string;
  custom_prompts: CustomPromptOption[];
  is_active: boolean;
  display_order: number;
  source?: string;
  source_url?: string;
  status?: string;
  original_prompt?: string;
  fetched_at?: string;
}

export default function AdminTrends() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { tDynamic, language, t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [trends, setTrends] = useState<TrendTemplate[]>([]);
  const [pendingTrends, setPendingTrends] = useState<TrendTemplate[]>([]);
  const [editingTrend, setEditingTrend] = useState<TrendTemplate | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("active");
  const [fetchingTrends, setFetchingTrends] = useState(false);
  const [selectedSource, setSelectedSource] = useState<string>("civitai");
  const [selectedPendingIds, setSelectedPendingIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [previewTrend, setPreviewTrend] = useState<TrendTemplate | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [testFaceImage, setTestFaceImage] = useState<string | null>(null);
  const [faceSwapResult, setFaceSwapResult] = useState<string | null>(null);
  const [processingFaceSwap, setProcessingFaceSwap] = useState(false);
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    tag: string;
    base_prompt: string;
    preview_image_url: string;
    custom_prompts: CustomPromptOption[];
    is_active: boolean;
    display_order: number;
  }>({
    title: "",
    description: "",
    tag: "New",
    base_prompt: "",
    preview_image_url: "",
    custom_prompts: [
      { prompt: "", transformMode: 1, intensity: 70, operation: 'apply-style' },
      { prompt: "", transformMode: 2, intensity: 70, operation: 'apply-style' },
      { prompt: "", transformMode: 3, intensity: 70, operation: 'apply-style' }
    ],
    is_active: true,
    display_order: 0
  });
  const [uploadingPreview, setUploadingPreview] = useState(false);
  const [batchTranslating, setBatchTranslating] = useState(false);

  useEffect(() => {
    if (!adminLoading && isAdmin && user) {
      fetchTrends().then(() => {
        setLoading(false);
      });
    }
  }, [isAdmin, adminLoading, user]);

  const fetchTrends = async () => {
    const { data, error } = await supabase
      .from("trend_templates")
      .select("*")
      .order("display_order", { ascending: true });

    if (error) {
      toast.error("Không thể tải danh sách trends");
      return;
    }

    const formattedData = (data || []).map(trend => {
      let customPrompts: CustomPromptOption[] = [];
      if (Array.isArray(trend.custom_prompts)) {
        customPrompts = (trend.custom_prompts as any[]).map(p => {
          if (typeof p === 'string') {
            return { prompt: p, transformMode: 1 as 1, intensity: 70, operation: 'apply-style' as const };
          }
          return p as CustomPromptOption;
        });
      }
      return {
        ...trend,
        custom_prompts: customPrompts
      };
    });

    // Split into active and pending
    const active = formattedData.filter(t => t.status !== 'pending' && t.status !== 'rejected');
    const pending = formattedData.filter(t => t.status === 'pending');
    
    setTrends(active);
    setPendingTrends(pending);
  };

  const handleFetchTrending = async () => {
    setFetchingTrends(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập lại");
        return;
      }

      const sources = selectedSource === "all" 
        ? ["civitai", "openart", "tensorart", "lexica", "curated"] 
        : [selectedSource];

      const sourceNames = sources.join(" & ");
      toast.info(`Đang fetch trending prompts từ ${sourceNames}...`, { duration: 5000 });

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fetch-trending-prompts`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "fetch", limit: 5, sources }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch trends");
      }

      toast.success(`✅ Đã fetch ${result.fetched} trending prompts mới!`);
      
      if (result.errors && result.errors.length > 0) {
        console.warn("Some errors occurred:", result.errors);
        toast.warning(`${result.errors.length} lỗi xảy ra trong quá trình fetch`);
      }

      await fetchTrends();
      setActiveTab("pending");
    } catch (error) {
      console.error("Error fetching trends:", error);
      toast.error("Không thể fetch trending prompts");
    } finally {
      setFetchingTrends(false);
    }
  };

  const handleApproveTrend = async (trendId: string) => {
    const { error } = await supabase
      .from("trend_templates")
      .update({ status: "active", is_active: true })
      .eq("id", trendId);

    if (error) {
      toast.error("Không thể phê duyệt trend");
      return;
    }

    toast.success("✅ Đã phê duyệt trend");
    await fetchTrends();
  };

  const handleRejectTrend = async (trendId: string) => {
    const { error } = await supabase
      .from("trend_templates")
      .update({ status: "rejected", is_active: false })
      .eq("id", trendId);

    if (error) {
      toast.error("Không thể từ chối trend");
      return;
    }

    toast.success("❌ Đã từ chối trend");
    await fetchTrends();
  };

  const handleSelectPending = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedPendingIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedPendingIds(newSelected);
  };

  const handleSelectAllPending = (checked: boolean) => {
    if (checked) {
      setSelectedPendingIds(new Set(pendingTrends.map(t => t.id)));
    } else {
      setSelectedPendingIds(new Set());
    }
  };

  const handleBulkApprove = async () => {
    if (selectedPendingIds.size === 0) {
      toast.error("Vui lòng chọn ít nhất một trend");
      return;
    }

    setBulkProcessing(true);
    try {
      const { error } = await supabase
        .from("trend_templates")
        .update({ status: "active", is_active: true })
        .in("id", Array.from(selectedPendingIds));

      if (error) throw error;

      toast.success(`✅ Đã phê duyệt ${selectedPendingIds.size} trends`);
      setSelectedPendingIds(new Set());
      await fetchTrends();
    } catch (error) {
      console.error("Bulk approve error:", error);
      toast.error("Không thể phê duyệt trends");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleBulkReject = async () => {
    if (selectedPendingIds.size === 0) {
      toast.error("Vui lòng chọn ít nhất một trend");
      return;
    }

    if (!confirm(`Bạn có chắc muốn từ chối ${selectedPendingIds.size} trends?`)) return;

    setBulkProcessing(true);
    try {
      const { error } = await supabase
        .from("trend_templates")
        .update({ status: "rejected", is_active: false })
        .in("id", Array.from(selectedPendingIds));

      if (error) throw error;

      toast.success(`❌ Đã từ chối ${selectedPendingIds.size} trends`);
      setSelectedPendingIds(new Set());
      await fetchTrends();
    } catch (error) {
      console.error("Bulk reject error:", error);
      toast.error("Không thể từ chối trends");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handlePreviewTrend = async (trend: TrendTemplate) => {
    setPreviewTrend(trend);
    setPreviewImage(trend.preview_image_url);
    setGeneratingPreview(false);
    setTestFaceImage(null);
    setFaceSwapResult(null);
    setProcessingFaceSwap(false);
  };

  const handleTestFaceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFaceSwapResult(null);
    
    try {
      // Compress image first
      toast.info("Đang nén ảnh...");
      const optimized = await optimizeImage(file, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.85,
        maxSizeMB: 2
      });
      
      if (optimized.wasOptimized) {
        toast.success(`Đã nén: ${formatBytes(optimized.originalSize)} → ${formatBytes(optimized.optimizedSize)}`);
      }
      
      // Upload compressed image to storage
      toast.info("Đang upload...");
      const uploadedUrl = await uploadBase64ToStorage(optimized.dataUrl, 'generated-images', 'test-faces');
      
      if (uploadedUrl && !uploadedUrl.startsWith('data:')) {
        setTestFaceImage(uploadedUrl);
        toast.success("Upload thành công!");
      } else {
        setTestFaceImage(optimized.dataUrl);
        toast.warning("Dùng base64 (có thể lỗi với ảnh lớn)");
      }
    } catch (error) {
      console.error('Error processing image:', error);
      toast.error("Lỗi xử lý ảnh");
    }
  };

  const handleTestFaceSwap = async () => {
    if (!previewTrend || !testFaceImage) {
      toast.error("Vui lòng upload ảnh khuôn mặt test");
      return;
    }

    setProcessingFaceSwap(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập lại");
        return;
      }

      // Use the first custom prompt or base_prompt for face swap test
      const testPrompt = previewTrend.custom_prompts[0]?.prompt || previewTrend.base_prompt;
      const transformMode = previewTrend.custom_prompts[0]?.transformMode || 1;
      const intensity = previewTrend.custom_prompts[0]?.intensity || 70;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-image`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            operation: "apply-style",
            imageUrl: testFaceImage,
            prompt: testPrompt,
            transformMode: transformMode,
            intensity: intensity,
            skipCreditCheck: true, // Admin bypass for testing
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to process face swap");
      }

      if (result.imageUrl) {
        setFaceSwapResult(result.imageUrl);
        toast.success("✅ Face swap test thành công!");
      }
    } catch (error) {
      console.error("Error testing face swap:", error);
      toast.error("Lỗi khi test face swap. Thử lại sau.");
    } finally {
      setProcessingFaceSwap(false);
    }
  };

  const handleGenerateTestImage = async () => {
    if (!previewTrend) return;
    
    setGeneratingPreview(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập lại");
        return;
      }

      // Use the base_prompt to generate a test image
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-image`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            operation: "text-to-image",
            prompt: previewTrend.base_prompt,
            skipCreditCheck: true, // Admin bypass for testing
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to generate test image");
      }

      if (result.imageUrl) {
        setPreviewImage(result.imageUrl);
        toast.success("✅ Đã tạo ảnh test!");
      }
    } catch (error) {
      console.error("Error generating test image:", error);
      toast.error("Không thể tạo ảnh test. Thử lại sau.");
    } finally {
      setGeneratingPreview(false);
    }
  };

  const handlePreviewImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPreview(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `trend-preview-${Date.now()}.${fileExt}`;
      
      const { error: uploadError, data } = await supabase.storage
        .from('style-images')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      setFormData({ ...formData, preview_image_url: publicUrl });
      toast.success("Preview image uploaded!");
    } catch (error) {
      console.error('Upload error:', error);
      toast.error("Failed to upload preview image");
    } finally {
      setUploadingPreview(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.title || !formData.base_prompt) {
      toast.error("Vui lòng điền đầy đủ thông tin");
      return;
    }

    const filteredPrompts = formData.custom_prompts.filter(p => p.prompt.trim() !== "");
    
    const trendData = {
      title: formData.title,
      description: formData.description,
      tag: formData.tag,
      base_prompt: formData.base_prompt,
      preview_image_url: formData.preview_image_url || null,
      custom_prompts: filteredPrompts as any,
      is_active: formData.is_active,
      display_order: formData.display_order,
      source: 'manual',
      status: 'active'
    };

    let trendId: string;

    if (editingTrend) {
      const { error } = await supabase
        .from("trend_templates")
        .update(trendData)
        .eq("id", editingTrend.id);

      if (error) {
        toast.error("Không thể cập nhật trend");
        return;
      }
      trendId = editingTrend.id;
      toast.success("Đã cập nhật trend");
    } else {
      const { data, error } = await supabase
        .from("trend_templates")
        .insert(trendData)
        .select('id')
        .single();

      if (error) {
        toast.error("Không thể tạo trend");
        return;
      }
      trendId = data.id;
      toast.success("Đã tạo trend mới");
    }

    // Auto-translate and save bilingual versions
    try {
      const translationFields: Record<string, string> = {
        title: formData.title,
        description: formData.description,
        tag: formData.tag,
        base_prompt: formData.base_prompt
      };
      
      filteredPrompts.forEach((customPrompt, index) => {
        translationFields[`custom_prompt_${index}`] = customPrompt.prompt;
      });
      
      await saveBilingualTranslations('trend_template', trendId, translationFields);
      toast.success("✓ Đã tạo phiên bản song ngữ", { duration: 2000 });
    } catch (error) {
      console.error('Translation error:', error);
      toast.error("Lưu trend thành công nhưng không thể tạo bản dịch tự động");
    }

    setDialogOpen(false);
    resetForm();
    fetchTrends();
  };

  const handleEdit = (trend: TrendTemplate) => {
    setEditingTrend(trend);
    const paddedPrompts: CustomPromptOption[] = [
      ...trend.custom_prompts,
      { prompt: "", transformMode: 1 as 1 | 2 | 3, intensity: 70, operation: 'apply-style' as 'apply-style' | 'mimic-style' },
      { prompt: "", transformMode: 2 as 1 | 2 | 3, intensity: 70, operation: 'apply-style' as 'apply-style' | 'mimic-style' },
      { prompt: "", transformMode: 3 as 1 | 2 | 3, intensity: 70, operation: 'apply-style' as 'apply-style' | 'mimic-style' }
    ].slice(0, 3);
    
    setFormData({
      title: trend.title,
      description: trend.description,
      tag: trend.tag,
      base_prompt: trend.base_prompt,
      preview_image_url: trend.preview_image_url || "",
      custom_prompts: paddedPrompts,
      is_active: trend.is_active,
      display_order: trend.display_order
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa trend này?")) return;

    const { error } = await supabase
      .from("trend_templates")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error("Không thể xóa trend");
      return;
    }

    toast.success("Đã xóa trend");
    fetchTrends();
  };

  const handleBatchTranslate = async () => {
    setBatchTranslating(true);
    let successCount = 0;
    let errorCount = 0;

    try {
      toast.info("Bắt đầu dịch hàng loạt xu hướng...");

      for (const trend of trends) {
        try {
          const { data: existingTranslations } = await supabase
            .from('dynamic_content_translations')
            .select('field_name')
            .eq('content_type', 'trend_template')
            .eq('content_id', trend.id);

          const existingFields = new Set(existingTranslations?.map(t => t.field_name) || []);
          
          const fieldsToTranslate: Record<string, string> = {};
          
          if (!existingFields.has('title') && trend.title) {
            fieldsToTranslate.title = trend.title;
          }
          if (!existingFields.has('description') && trend.description) {
            fieldsToTranslate.description = trend.description;
          }
          if (!existingFields.has('tag') && trend.tag) {
            fieldsToTranslate.tag = trend.tag;
          }
          if (!existingFields.has('base_prompt') && trend.base_prompt) {
            fieldsToTranslate.base_prompt = trend.base_prompt;
          }

          trend.custom_prompts.forEach((customPrompt, index) => {
            const fieldName = `custom_prompt_${index}`;
            if (!existingFields.has(fieldName) && customPrompt.prompt && customPrompt.prompt.trim()) {
              fieldsToTranslate[fieldName] = customPrompt.prompt;
            }
          });

          if (Object.keys(fieldsToTranslate).length > 0) {
            await saveBilingualTranslations('trend_template', trend.id, fieldsToTranslate);
            successCount++;
            toast.success(`✓ ${trend.title}`, { duration: 1000 });
          }
        } catch (error) {
          console.error(`Error translating trend ${trend.id}:`, error);
          errorCount++;
        }
      }

      toast.success(`✅ Hoàn thành! Dịch: ${successCount}, Lỗi: ${errorCount}`);
    } catch (error) {
      console.error('Batch translation error:', error);
      toast.error("Có lỗi trong quá trình dịch hàng loạt");
    } finally {
      setBatchTranslating(false);
    }
  };

  const resetForm = () => {
    setEditingTrend(null);
    setFormData({
      title: "",
      description: "",
      tag: "New",
      base_prompt: "",
      preview_image_url: "",
      custom_prompts: [
        { prompt: "", transformMode: 1, intensity: 70, operation: 'apply-style' },
        { prompt: "", transformMode: 2, intensity: 70, operation: 'apply-style' },
        { prompt: "", transformMode: 3, intensity: 70, operation: 'apply-style' }
      ],
      is_active: true,
      display_order: 0
    });
  };

  const getSourceBadge = (source?: string) => {
    switch (source) {
      case 'civitai':
        return <Badge variant="outline" className="bg-purple-500/10 text-purple-500 border-purple-500/30">Civitai</Badge>;
      case 'openart':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/30">OpenArt</Badge>;
      case 'tensorart':
        return <Badge variant="outline" className="bg-cyan-500/10 text-cyan-500 border-cyan-500/30">Tensor.art</Badge>;
      case 'lexica':
        return <Badge variant="outline" className="bg-orange-500/10 text-orange-500 border-orange-500/30">Lexica</Badge>;
      case 'curated':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/30">Curated</Badge>;
      default:
        return <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/30">Manual</Badge>;
    }
  };

  const renderTrendCard = (trend: TrendTemplate, showActions = true, isPending = false) => (
    <Card key={trend.id} className="p-6">
      <div className="flex items-start justify-between">
        {isPending && (
          <div className="mr-4 pt-1">
            <Checkbox
              checked={selectedPendingIds.has(trend.id)}
              onCheckedChange={(checked) => handleSelectPending(trend.id, checked as boolean)}
            />
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h3 className="text-xl font-bold">{tDynamic('trend_template', trend.id, 'title', trend.title)}</h3>
            <Badge className="bg-primary/90">{trend.tag}</Badge>
            {getSourceBadge(trend.source)}
            {!trend.is_active && <Badge variant="secondary">Ẩn</Badge>}
            {isPending && (
              <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                <Clock className="w-3 h-3 mr-1" />
                Chờ duyệt
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mb-3">{tDynamic('trend_template', trend.id, 'description', trend.description)}</p>
          {trend.preview_image_url && (
            <img 
              src={trend.preview_image_url} 
              alt={tDynamic('trend_template', trend.id, 'title', trend.title)}
              className="w-full h-32 object-cover rounded border mb-3"
            />
          )}
          <p className="text-sm text-muted-foreground mb-2">
            <strong>Base Prompt:</strong> {trend.base_prompt.substring(0, 100)}...
          </p>
          {trend.source_url && (
            <a 
              href={trend.source_url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs text-primary hover:underline flex items-center gap-1 mb-2"
            >
              <ExternalLink className="w-3 h-3" />
              Xem nguồn gốc
            </a>
          )}
          {trend.custom_prompts.length > 0 && (
            <div className="space-y-2">
              <span className="text-sm font-medium">Biến thể:</span>
              {trend.custom_prompts.map((option, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <Badge variant="outline">Option {i + 1} (Mode {option.transformMode})</Badge>
                  <span className="text-xs text-muted-foreground truncate max-w-md">
                    {option.prompt || "(chưa có prompt)"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2 ml-4">
          {isPending ? (
            <>
              <Button 
                size="sm" 
                variant="outline"
                onClick={() => handlePreviewTrend(trend)}
              >
                <Eye className="w-4 h-4" />
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                className="text-green-600 hover:bg-green-500/10"
                onClick={() => handleApproveTrend(trend.id)}
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="text-red-600 hover:bg-red-500/10"
                onClick={() => handleRejectTrend(trend.id)}
              >
                <X className="w-4 h-4" />
              </Button>
            </>
          ) : showActions ? (
            <>
              <Button size="sm" variant="outline" onClick={() => handleEdit(trend)}>
                <Edit className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleDelete(trend.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </Card>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            <p className="text-center text-muted-foreground">Đang tải...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-7xl">
          <div className="mb-8 flex items-center justify-between animate-slide-up">
            <div>
              <h1 className="text-4xl font-bold mb-2 flex items-center gap-2">
                <TrendingUp className="w-8 h-8 text-primary" />
                Quản lý Trends
              </h1>
              <p className="text-muted-foreground">Cấu hình các phong cách AI cho người dùng</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Select value={selectedSource} onValueChange={setSelectedSource}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Nguồn" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="civitai">Civitai</SelectItem>
                    <SelectItem value="openart">OpenArt.ai</SelectItem>
                    <SelectItem value="tensorart">Tensor.art</SelectItem>
                    <SelectItem value="lexica">Lexica</SelectItem>
                    <SelectItem value="curated">Curated (Chất lượng cao)</SelectItem>
                    <SelectItem value="all">Tất cả nguồn</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  onClick={handleFetchTrending}
                  disabled={fetchingTrends}
                >
                  {fetchingTrends ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Đang fetch...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Fetch Trends
                    </>
                  )}
                </Button>
              </div>
              <Button
                variant="outline"
                onClick={handleBatchTranslate}
                disabled={batchTranslating || trends.length === 0}
              >
                {batchTranslating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Đang dịch...
                  </>
                ) : (
                  <>
                    <Languages className="w-4 h-4 mr-2" />
                    Dịch hàng loạt
                  </>
                )}
              </Button>
              <Dialog open={dialogOpen} onOpenChange={(open) => {
                setDialogOpen(open);
                if (!open) resetForm();
              }}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-primary">
                    <Plus className="w-4 h-4 mr-2" />
                    Thêm Trend
                  </Button>
                </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingTrend ? "Chỉnh sửa" : "Thêm"} Trend</DialogTitle>
                  <DialogDescription>
                    Tạo hoặc chỉnh sửa trend với 3 mẫu prompt tùy chỉnh
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="title">Tên Trend *</Label>
                     <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder={t('admin_trends.title_placeholder', 'VD: Giáng sinh, Tết, Halloween...')}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="description">Mô tả</Label>
                     <Input
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder={t('admin_trends.description_placeholder', 'Mô tả ngắn gọn về phong cách')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="tag">Tag</Label>
                     <Input
                      id="tag"
                      value={formData.tag}
                      onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                      placeholder={t('admin_trends.tag_placeholder', 'Popular, Trending, New, Hot...')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="base_prompt">Base Prompt *</Label>
                     <Textarea
                      id="base_prompt"
                      value={formData.base_prompt}
                      onChange={(e) => setFormData({ ...formData, base_prompt: e.target.value })}
                      placeholder={t('admin_trends.base_prompt_placeholder', 'Prompt cơ bản để AI xử lý ảnh...')}
                      rows={4}
                      className="font-mono text-sm"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      ⚠️ Không sử dụng "IMAGE 1", "IMAGE 2" trong prompt. Chỉ mô tả phong cách muốn áp dụng.
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="preview_image">Preview Thumbnail</Label>
                    <div className="space-y-2">
                      <input
                        id="preview_image"
                        type="file"
                        accept="image/*"
                        onChange={handlePreviewImageUpload}
                        disabled={uploadingPreview}
                        className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                      />
                      {formData.preview_image_url && (
                        <img 
                          src={formData.preview_image_url} 
                          alt="Preview" 
                          className="w-full max-h-32 object-cover rounded border"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <Label>3 Mẫu Prompt Tùy Chỉnh (Biến thể với chế độ xử lý khác nhau)</Label>
                    <p className="text-xs text-muted-foreground mb-2">
                      ⚠️ Không sử dụng "IMAGE 1", "IMAGE 2" trong prompt. Mỗi option có thuật toán riêng.
                    </p>
                    {formData.custom_prompts.map((promptOption, index) => (
                      <div key={index} className="space-y-2 mt-3 p-3 border rounded">
                        <div className="flex items-center gap-2 mb-2">
                          <Label className="text-sm font-semibold">Option {index + 1}</Label>
                          <Badge variant="secondary">Transform Mode {promptOption.transformMode}</Badge>
                        </div>
                         <Input
                          value={promptOption.prompt}
                          onChange={(e) => {
                            const newPrompts = [...formData.custom_prompts];
                            newPrompts[index] = { ...promptOption, prompt: e.target.value };
                            setFormData({ ...formData, custom_prompts: newPrompts });
                          }}
                          placeholder={t('admin_trends.custom_prompt_placeholder', 'Prompt cho Option {{num}}').replace('{{num}}', (index + 1).toString())}
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label className="text-xs">Transform Mode</Label>
                            <Input
                              type="number"
                              min="1"
                              max="3"
                              value={promptOption.transformMode}
                              onChange={(e) => {
                                const newPrompts = [...formData.custom_prompts];
                                newPrompts[index] = { 
                                  ...promptOption, 
                                  transformMode: parseInt(e.target.value) as 1 | 2 | 3 
                                };
                                setFormData({ ...formData, custom_prompts: newPrompts });
                              }}
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Intensity</Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              value={promptOption.intensity}
                              onChange={(e) => {
                                const newPrompts = [...formData.custom_prompts];
                                newPrompts[index] = { 
                                  ...promptOption, 
                                  intensity: parseInt(e.target.value) 
                                };
                                setFormData({ ...formData, custom_prompts: newPrompts });
                              }}
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Operation</Label>
                            <select
                              value={promptOption.operation}
                              onChange={(e) => {
                                const newPrompts = [...formData.custom_prompts];
                                newPrompts[index] = { 
                                  ...promptOption, 
                                  operation: e.target.value as 'apply-style' | 'mimic-style'
                                };
                                setFormData({ ...formData, custom_prompts: newPrompts });
                              }}
                              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
                            >
                              <option value="apply-style">apply-style</option>
                              <option value="mimic-style">mimic-style</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <Label htmlFor="display_order">Thứ tự hiển thị</Label>
                    <Input
                      id="display_order"
                      type="number"
                      value={formData.display_order}
                      onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      id="is_active"
                      checked={formData.is_active}
                      onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                    />
                    <Label htmlFor="is_active">Kích hoạt trend này</Label>
                  </div>

                  <Button onClick={handleSubmit} className="w-full bg-gradient-primary">
                    {editingTrend ? "Cập nhật" : "Tạo mới"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="active" className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Active ({trends.length})
              </TabsTrigger>
              <TabsTrigger value="pending" className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Pending ({pendingTrends.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="active">
              <div className="grid gap-4">
                {trends.length === 0 ? (
                  <Card className="p-8 text-center">
                    <p className="text-muted-foreground">Chưa có trend nào. Thêm trend mới hoặc fetch từ Civitai!</p>
                  </Card>
                ) : (
                  trends.map((trend) => renderTrendCard(trend, true, false))
                )}
              </div>
            </TabsContent>

            <TabsContent value="pending">
              {pendingTrends.length > 0 && (
                <div className="flex items-center gap-4 mb-4 p-4 bg-muted/50 rounded-lg">
                  <Checkbox
                    checked={selectedPendingIds.size === pendingTrends.length && pendingTrends.length > 0}
                    onCheckedChange={handleSelectAllPending}
                  />
                  <span className="text-sm text-muted-foreground">
                    {selectedPendingIds.size > 0 
                      ? `Đã chọn ${selectedPendingIds.size}/${pendingTrends.length}` 
                      : "Chọn tất cả"}
                  </span>
                  {selectedPendingIds.size > 0 && (
                    <div className="flex gap-2 ml-auto">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-green-600 hover:bg-green-500/10"
                        onClick={handleBulkApprove}
                        disabled={bulkProcessing}
                      >
                        {bulkProcessing ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <CheckCheck className="w-4 h-4 mr-2" />
                        )}
                        Duyệt ({selectedPendingIds.size})
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 hover:bg-red-500/10"
                        onClick={handleBulkReject}
                        disabled={bulkProcessing}
                      >
                        {bulkProcessing ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <XCircle className="w-4 h-4 mr-2" />
                        )}
                        Từ chối ({selectedPendingIds.size})
                      </Button>
                    </div>
                  )}
                </div>
              )}
              <div className="grid gap-4">
                {pendingTrends.length === 0 ? (
                  <Card className="p-8 text-center">
                    <p className="text-muted-foreground">Không có trend nào đang chờ duyệt.</p>
                    <Button 
                      variant="outline" 
                      className="mt-4"
                      onClick={handleFetchTrending}
                      disabled={fetchingTrends}
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Fetch Trends
                    </Button>
                  </Card>
                ) : (
                  pendingTrends.map((trend) => renderTrendCard(trend, true, true))
                )}
              </div>
            </TabsContent>
          </Tabs>

          {/* Preview Dialog */}
          <Dialog open={!!previewTrend} onOpenChange={(open) => !open && setPreviewTrend(null)}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  Preview: {previewTrend?.title}
                </DialogTitle>
                <DialogDescription>
                  Xem trước trend và tạo ảnh test trước khi phê duyệt
                </DialogDescription>
              </DialogHeader>
              
              {previewTrend && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="bg-primary/90">{previewTrend.tag}</Badge>
                    {getSourceBadge(previewTrend.source)}
                  </div>
                  
                  <p className="text-muted-foreground">{previewTrend.description}</p>
                  
                  <div className="border rounded-lg p-4 bg-muted/30">
                    <Label className="text-sm font-medium">Base Prompt:</Label>
                    <p className="text-sm mt-1 font-mono whitespace-pre-wrap">{previewTrend.base_prompt}</p>
                  </div>
                  
                  {previewTrend.original_prompt && (
                    <div className="border rounded-lg p-4 bg-muted/30">
                      <Label className="text-sm font-medium">Original Prompt:</Label>
                      <p className="text-sm mt-1 font-mono whitespace-pre-wrap text-muted-foreground">{previewTrend.original_prompt}</p>
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Custom Prompts:</Label>
                    {previewTrend.custom_prompts.map((option, i) => (
                      <div key={i} className="flex gap-2 items-center border rounded p-2 bg-background">
                        <Badge variant="outline">Option {i + 1}</Badge>
                        <span className="text-sm text-muted-foreground truncate">{option.prompt || "(chưa có prompt)"}</span>
                      </div>
                    ))}
                  </div>
                  
                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <Label className="text-sm font-medium">Preview Image:</Label>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleGenerateTestImage}
                        disabled={generatingPreview}
                      >
                        {generatingPreview ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            Đang tạo...
                          </>
                        ) : (
                          <>
                            <ImageIcon className="w-4 h-4 mr-2" />
                            Tạo ảnh test
                          </>
                        )}
                      </Button>
                    </div>
                    {previewImage ? (
                      <img 
                        src={previewImage} 
                        alt="Preview" 
                        className="w-full max-h-96 object-contain rounded border"
                      />
                    ) : (
                      <div className="h-48 flex items-center justify-center bg-muted rounded border">
                        <p className="text-muted-foreground">Chưa có ảnh preview</p>
                      </div>
                    )}
                  </div>

                  {/* Face Swap Test Section */}
                  <div className="border-2 border-dashed border-primary/50 rounded-lg p-4 bg-primary/5">
                    <div className="flex items-center justify-between mb-3">
                      <Label className="text-sm font-medium flex items-center gap-2">
                        <User className="w-4 h-4" />
                        Test Face Swap
                      </Label>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Upload Test Face */}
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Ảnh khuôn mặt test:</Label>
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleTestFaceUpload}
                            className="hidden"
                            id="test-face-upload"
                          />
                          <label
                            htmlFor="test-face-upload"
                            className="flex flex-col items-center justify-center h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                          >
                            {testFaceImage ? (
                              <img 
                                src={testFaceImage} 
                                alt="Test face" 
                                className="w-full h-full object-cover rounded-lg"
                              />
                            ) : (
                              <>
                                <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                                <span className="text-xs text-muted-foreground">Upload ảnh</span>
                              </>
                            )}
                          </label>
                        </div>
                      </div>

                      {/* Process Button */}
                      <div className="flex flex-col items-center justify-center">
                        <Button
                          onClick={handleTestFaceSwap}
                          disabled={!testFaceImage || processingFaceSwap}
                          className="bg-gradient-primary"
                        >
                          {processingFaceSwap ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin mr-2" />
                              Đang xử lý...
                            </>
                          ) : (
                            <>
                              <ImageIcon className="w-4 h-4 mr-2" />
                              Test Face Swap
                            </>
                          )}
                        </Button>
                        <p className="text-xs text-muted-foreground mt-2 text-center">
                          Sử dụng prompt đầu tiên
                        </p>
                      </div>

                      {/* Result */}
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Kết quả:</Label>
                        <div className="h-32 border-2 border-dashed rounded-lg flex items-center justify-center overflow-hidden">
                          {faceSwapResult ? (
                            <img 
                              src={faceSwapResult} 
                              alt="Face swap result" 
                              className="w-full h-full object-cover rounded-lg"
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {processingFaceSwap ? "Đang xử lý..." : "Chưa có kết quả"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {faceSwapResult && (
                      <div className="mt-3 p-2 bg-green-500/10 border border-green-500/30 rounded text-sm text-green-700 dark:text-green-400">
                        ✅ Face swap hoạt động tốt với trend này!
                      </div>
                    )}
                  </div>
                  
                  <div className="flex gap-2 justify-end pt-4 border-t">
                    <Button
                      variant="outline"
                      className="text-red-600 hover:bg-red-500/10"
                      onClick={() => {
                        handleRejectTrend(previewTrend.id);
                        setPreviewTrend(null);
                      }}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Từ chối
                    </Button>
                    <Button
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => {
                        handleApproveTrend(previewTrend.id);
                        setPreviewTrend(null);
                      }}
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Phê duyệt
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </div>
  );
}
