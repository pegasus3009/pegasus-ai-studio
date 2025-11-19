import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check, X, Star, Trash2, Edit, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditCreativeStyleDialog } from "@/components/EditCreativeStyleDialog";
import { CreateCreativeStyleDialog } from "@/components/CreateCreativeStyleDialog";
import { Checkbox } from "@/components/ui/checkbox";
import { TestStyleDialog } from "@/components/TestStyleDialog";
import { saveBilingualTranslations } from "@/lib/translationUtils";
import { Languages } from "lucide-react";
import { resolveImageUrl } from "@/lib/imageUtils";

interface CreativeStyle {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  prompt: string;
  image_url: string;
  is_approved: boolean;
  is_featured: boolean;
  usage_count: number;
  created_at: string;
  category: string | null;
  tags: string[];
  example_images: any[];
  profiles?: {
    full_name: string | null;
  } | null;
}

export default function AdminCreativeStyles() {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [styles, setStyles] = useState<CreativeStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [editingStyle, setEditingStyle] = useState<CreativeStyle | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [testingStyle, setTestingStyle] = useState<CreativeStyle | null>(null);
  const [testDialogOpen, setTestDialogOpen] = useState(false);
  const [batchTranslating, setBatchTranslating] = useState(false);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate("/");
    }
  }, [isAdmin, adminLoading, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchStyles();
    }
  }, [isAdmin]);

  const fetchStyles = async () => {
    try {
      const { data, error } = await supabase
        .from('creative_styles')
        .select('*')
        .order('created_at', { ascending: false });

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
          example_images: (style.example_images || []) as any[],
          profiles: profilesMap.get(style.user_id) || null
        }));
        setStyles(stylesWithProfiles as any);
      } else {
        setStyles((data || []) as any);
      }
    } catch (error: any) {
      console.error('Error fetching styles:', error);
      toast.error("Không thể tải danh sách phong cách");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    setActionLoading(id);
    try {
      const style = styles.find(s => s.id === id);
      
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_approved: true })
        .eq('id', id);

      if (error) throw error;
      
      // TODO: Send notification to user about approval
      // You can implement a notifications table or use email service
      
      toast.success("Đã phê duyệt phong cách");
      fetchStyles();
    } catch (error: any) {
      console.error('Error approving style:', error);
      toast.error("Không thể phê duyệt");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionLoading(id);
    try {
      const style = styles.find(s => s.id === id);
      
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_approved: false })
        .eq('id', id);

      if (error) throw error;
      
      // TODO: Send notification to user about rejection
      // You can implement a notifications table or use email service
      
      toast.success("Đã từ chối phong cách");
      fetchStyles();
    } catch (error: any) {
      console.error('Error rejecting style:', error);
      toast.error("Không thể từ chối");
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleFeatured = async (id: string, currentValue: boolean) => {
    setActionLoading(id);
    try {
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_featured: !currentValue })
        .eq('id', id);

      if (error) throw error;
      toast.success(currentValue ? "Đã bỏ nổi bật" : "Đã đánh dấu nổi bật");
      fetchStyles();
    } catch (error: any) {
      console.error('Error toggling featured:', error);
      toast.error("Không thể cập nhật");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa phong cách này?")) return;

    setActionLoading(id);
    try {
      const { error } = await supabase
        .from('creative_styles')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success("Đã xóa phong cách");
      fetchStyles();
    } catch (error: any) {
      console.error('Error deleting style:', error);
      toast.error("Không thể xóa");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(styles.map(s => s.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkApprove = async () => {
    if (selectedIds.size === 0) {
      toast.error("Vui lòng chọn ít nhất 1 phong cách");
      return;
    }

    setBulkActionLoading(true);
    try {
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_approved: true })
        .in('id', Array.from(selectedIds));

      if (error) throw error;
      toast.success(`Đã phê duyệt ${selectedIds.size} phong cách`);
      setSelectedIds(new Set());
      fetchStyles();
    } catch (error: any) {
      console.error('Error bulk approving:', error);
      toast.error("Không thể phê duyệt hàng loạt");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkReject = async () => {
    if (selectedIds.size === 0) {
      toast.error("Vui lòng chọn ít nhất 1 phong cách");
      return;
    }

    setBulkActionLoading(true);
    try {
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_approved: false })
        .in('id', Array.from(selectedIds));

      if (error) throw error;
      toast.success(`Đã từ chối ${selectedIds.size} phong cách`);
      setSelectedIds(new Set());
      fetchStyles();
    } catch (error: any) {
      console.error('Error bulk rejecting:', error);
      toast.error("Không thể từ chối hàng loạt");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBatchTranslate = async () => {
    setBatchTranslating(true);
    let successCount = 0;
    let errorCount = 0;

    try {
      toast.info("Bắt đầu dịch hàng loạt...");

      for (const style of styles) {
        try {
          // Check if translations already exist
          const { data: existingTranslations } = await supabase
            .from('dynamic_content_translations')
            .select('field_name')
            .eq('content_type', 'creative_style')
            .eq('content_id', style.id);

          const existingFields = new Set(existingTranslations?.map(t => t.field_name) || []);
          
          // Prepare fields to translate
          const fieldsToTranslate: Record<string, string> = {};
          
          if (!existingFields.has('name') && style.name) {
            fieldsToTranslate.name = style.name;
          }
          if (!existingFields.has('description') && style.description) {
            fieldsToTranslate.description = style.description;
          }
          if (!existingFields.has('prompt') && style.prompt) {
            fieldsToTranslate.prompt = style.prompt;
          }
          if (!existingFields.has('tags') && style.tags && style.tags.length > 0) {
            fieldsToTranslate.tags = style.tags.join(', ');
          }

          // Only translate if there are missing fields
          if (Object.keys(fieldsToTranslate).length > 0) {
            await saveBilingualTranslations('creative_style', style.id, fieldsToTranslate);
            successCount++;
            toast.success(`✓ ${style.name}`, { duration: 1000 });
          }
        } catch (error) {
          console.error(`Error translating style ${style.id}:`, error);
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

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) {
      toast.error("Vui lòng chọn ít nhất 1 phong cách");
      return;
    }

    if (!confirm(`Bạn có chắc muốn xóa ${selectedIds.size} phong cách đã chọn?`)) return;

    setBulkActionLoading(true);
    try {
      const { error } = await supabase
        .from('creative_styles')
        .delete()
        .in('id', Array.from(selectedIds));

      if (error) throw error;
      toast.success(`Đã xóa ${selectedIds.size} phong cách`);
      setSelectedIds(new Set());
      fetchStyles();
    } catch (error: any) {
      console.error('Error bulk deleting:', error);
      toast.error("Không thể xóa hàng loạt");
    } finally {
      setBulkActionLoading(false);
    }
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Card>
        <CardHeader>
          <CardTitle>Quản lý phong cách sáng tạo</CardTitle>
          <CardDescription>
            Phê duyệt và quản lý các phong cách do người dùng tạo
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Action Buttons */}
          <div className="mb-4 flex justify-between items-center">
            <CreateCreativeStyleDialog onStyleCreated={fetchStyles} />
            <Button
              variant="outline"
              onClick={handleBatchTranslate}
              disabled={batchTranslating || styles.length === 0}
            >
              {batchTranslating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Đang dịch...
                </>
              ) : (
                <>
                  <Languages className="w-4 h-4 mr-2" />
                  Dịch hàng loạt song ngữ
                </>
              )}
            </Button>
          </div>

          {/* Bulk Actions */}
          {selectedIds.size > 0 && (
            <div className="mb-4 flex items-center gap-2 p-4 bg-muted rounded-lg">
              <span className="text-sm font-medium">
                Đã chọn {selectedIds.size} phong cách
              </span>
              <div className="flex gap-2 ml-auto">
                <Button
                  size="sm"
                  variant="default"
                  onClick={handleBulkApprove}
                  disabled={bulkActionLoading}
                >
                  {bulkActionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Check className="w-4 h-4 mr-2" />
                  )}
                  Phê duyệt
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleBulkReject}
                  disabled={bulkActionLoading}
                >
                  <X className="w-4 h-4 mr-2" />
                  Từ chối
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleBulkDelete}
                  disabled={bulkActionLoading}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Xóa
                </Button>
              </div>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <Checkbox
                    checked={selectedIds.size === styles.length && styles.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                </TableHead>
                <TableHead>Ảnh</TableHead>
                <TableHead>Tên</TableHead>
                <TableHead>Người tạo</TableHead>
                <TableHead>Lượt dùng</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {styles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    Chưa có phong cách nào
                  </TableCell>
                </TableRow>
              ) : (
                styles.map((style) => (
                  <TableRow key={style.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(style.id)}
                        onCheckedChange={(checked) => handleSelectOne(style.id, checked as boolean)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="relative w-32 h-32">
                        {/* Loading skeleton */}
                        <div className="absolute inset-0 bg-muted/50 rounded animate-pulse" />
                        
                        <img 
                          src={resolveImageUrl(style.image_url)} 
                          alt={style.name}
                          loading="lazy"
                          decoding="async"
                          className="relative w-full h-full object-cover rounded cursor-pointer hover:scale-105 transition-transform will-change-transform"
                          onClick={() => window.open(resolveImageUrl(style.image_url), '_blank')}
                          onLoad={(e) => {
                            const target = e.currentTarget;
                            const skeleton = target.previousElementSibling;
                            if (skeleton) {
                              skeleton.classList.add('hidden');
                            }
                          }}
                          onError={(e) => {
                            const target = e.currentTarget;
                            target.onerror = null;
                            target.style.display = 'none';
                            const skeleton = target.previousElementSibling;
                            if (skeleton) {
                              skeleton.classList.add('hidden');
                            }
                            const fallback = target.parentElement?.querySelector('.image-fallback');
                            if (fallback) {
                              fallback.classList.remove('hidden');
                            }
                          }}
                          title="Nhấn để xem ảnh gốc"
                        />
                        
                        <div className="image-fallback hidden absolute inset-0 bg-gradient-to-br from-purple-100 to-pink-100 rounded flex items-center justify-center">
                          <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{style.name}</div>
                        {style.description && (
                          <div className="text-xs text-muted-foreground line-clamp-1">
                            {style.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {style.profiles?.full_name || "Unknown"}
                    </TableCell>
                    <TableCell>{style.usage_count}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {style.is_approved ? (
                          <Badge variant="default">Đã duyệt</Badge>
                        ) : (
                          <Badge variant="secondary">Chờ duyệt</Badge>
                        )}
                        {style.is_featured && (
                          <Badge variant="outline" className="gap-1">
                            <Star className="w-3 h-3 fill-current" />
                            Nổi bật
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTestingStyle(style);
                            setTestDialogOpen(true);
                          }}
                          disabled={actionLoading === style.id}
                          title="Chạy thử phong cách"
                        >
                          <PlayCircle className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingStyle(style);
                            setEditDialogOpen(true);
                          }}
                          disabled={actionLoading === style.id}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        {!style.is_approved ? (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handleApprove(style.id)}
                            disabled={actionLoading === style.id}
                          >
                            {actionLoading === style.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReject(style.id)}
                            disabled={actionLoading === style.id}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleFeatured(style.id, style.is_featured)}
                          disabled={actionLoading === style.id}
                        >
                          <Star className={`w-4 h-4 ${style.is_featured ? 'fill-current' : ''}`} />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(style.id)}
                          disabled={actionLoading === style.id}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {editingStyle && (
        <EditCreativeStyleDialog
          style={editingStyle}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          onStyleUpdated={fetchStyles}
        />
      )}

      {testingStyle && (
        <TestStyleDialog
          open={testDialogOpen}
          onOpenChange={setTestDialogOpen}
          stylePrompt={testingStyle.prompt}
          styleName={testingStyle.name}
          styleImageUrl={resolveImageUrl(testingStyle.image_url)}
        />
      )}
    </AdminLayout>
  );
}
