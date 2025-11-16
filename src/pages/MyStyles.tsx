import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Header } from "@/components/Header";
import { useLanguage } from "@/contexts/LanguageContext";

interface CreativeStyle {
  id: string;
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
}

export default function MyStyles() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tDynamic } = useLanguage();
  const [styles, setStyles] = useState<CreativeStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchMyStyles();
  }, [user, navigate]);

  const fetchMyStyles = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('creative_styles')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setStyles((data || []) as CreativeStyle[]);
    } catch (error: any) {
      console.error('Error fetching styles:', error);
      toast.error("Không thể tải danh sách phong cách");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa phong cách này?")) return;

    setDeletingId(id);
    try {
      const { error } = await supabase
        .from('creative_styles')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success("Đã xóa phong cách");
      fetchMyStyles();
    } catch (error: any) {
      console.error('Error deleting style:', error);
      toast.error("Không thể xóa phong cách");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Phong cách của tôi</CardTitle>
                <CardDescription>
                  Quản lý các phong cách sáng tạo bạn đã tạo
                </CardDescription>
              </div>
              <Button variant="outline" onClick={() => navigate(-1)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Quay lại
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {styles.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground mb-4">
                  Bạn chưa tạo phong cách nào
                </p>
                <Button onClick={() => navigate("/")}>
                  Tạo phong cách mới
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ảnh</TableHead>
                    <TableHead>Tên</TableHead>
                    <TableHead>Danh mục</TableHead>
                    <TableHead>Lượt dùng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Ngày tạo</TableHead>
                    <TableHead>Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {styles.map((style) => (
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
                          <div className="font-medium">{tDynamic('creative_style', style.id, 'name', style.name)}</div>
                          {style.description && (
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {tDynamic('creative_style', style.id, 'description', style.description)}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {style.category && (
                          <Badge variant="secondary">{style.category}</Badge>
                        )}
                      </TableCell>
                      <TableCell>{style.usage_count}</TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          {style.is_approved ? (
                            <Badge variant="default">Đã duyệt</Badge>
                          ) : (
                            <Badge variant="secondary">Chờ duyệt</Badge>
                          )}
                          {style.is_featured && (
                            <Badge variant="outline">Nổi bật</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(style.created_at).toLocaleDateString('vi-VN')}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(style.id)}
                          disabled={deletingId === style.id}
                        >
                          {deletingId === style.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
