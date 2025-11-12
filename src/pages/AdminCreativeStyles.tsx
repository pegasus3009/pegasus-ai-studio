import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check, X, Star, Trash2, Edit } from "lucide-react";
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
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_approved: true })
        .eq('id', id);

      if (error) throw error;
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
      const { error } = await supabase
        .from('creative_styles')
        .update({ is_approved: false })
        .eq('id', id);

      if (error) throw error;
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
          <Table>
            <TableHeader>
              <TableRow>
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
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Chưa có phong cách nào
                  </TableCell>
                </TableRow>
              ) : (
                styles.map((style) => (
                  <TableRow key={style.id}>
                    <TableCell>
                      <img 
                        src={style.image_url} 
                        alt={style.name}
                        className="w-16 h-16 object-cover rounded"
                      />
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
    </AdminLayout>
  );
}
