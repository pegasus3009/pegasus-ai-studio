import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Download, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResultImageViewer } from "@/components/ResultImageViewer";

interface ProcessedImage {
  id: string;
  user_id: string;
  original_url: string;
  processed_url: string | null;
  operation_type: string;
  status: string;
  created_at: string;
  user_email?: string;
}

interface User {
  user_id: string;
  email: string;
}

const ITEMS_PER_PAGE = 10;

export default function AdminImageHistory() {
  const { t } = useLanguage();
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedImage, setSelectedImage] = useState<ProcessedImage | null>(null);
  const [showImageDialog, setShowImageDialog] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    loadImages();
  }, [selectedUserId, currentPage]);

  const loadUsers = async () => {
    try {
      const { data, error } = await supabase.rpc("get_user_emails");
      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error("Error loading users:", error);
      toast.error("Không thể tải danh sách người dùng");
    }
  };

  const loadImages = async () => {
    try {
      setLoading(true);
      
      // Build query
      let query = supabase
        .from("processed_images")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });

      // Filter by user if not "all"
      if (selectedUserId !== "all") {
        query = query.eq("user_id", selectedUserId);
      }

      // Apply pagination
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) throw error;

      // Get user emails for the images
      if (data) {
        const userIds = [...new Set(data.map(img => img.user_id))];
        const { data: userEmails } = await supabase.rpc("get_user_emails");
        
        const emailMap = new Map(
          userEmails?.map((u: User) => [u.user_id, u.email]) || []
        );

        const imagesWithEmails = data.map(img => ({
          ...img,
          user_email: emailMap.get(img.user_id) || "Unknown"
        }));

        setImages(imagesWithEmails);
        setTotalCount(count || 0);
      }
    } catch (error) {
      console.error("Error loading images:", error);
      toast.error("Không thể tải lịch sử ảnh");
    } finally {
      setLoading(false);
    }
  };

  const handleUserChange = (value: string) => {
    setSelectedUserId(value);
    setCurrentPage(1); // Reset to first page when changing filter
  };

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  const getOperationLabel = (operation: string) => {
    const labels: Record<string, string> = {
      "face-swap": "Face Swap",
      "style-transfer": "Style Transfer",
      "restoration": "Restoration",
      "trend": "Trend",
      "create-studio-images": "Studio",
    };
    return labels[operation] || operation;
  };

  const handleDownload = async (url: string, id: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `image-${id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error("Error downloading image:", error);
      toast.error("Không thể tải ảnh");
    }
  };

  const handleImageClick = (image: ProcessedImage) => {
    setSelectedImage(image);
    setShowImageDialog(true);
  };

  if (loading && images.length === 0) {
    return (
      <div className="container mx-auto py-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">{t('admin_image_history.title', 'Lịch sử tạo ảnh')}</h1>
          <p className="text-muted-foreground mt-1">
            {t('admin_image_history.subtitle', 'Xem lịch sử tạo ảnh của tất cả người dùng')}
          </p>
        </div>

        <Select value={selectedUserId} onValueChange={handleUserChange}>
          <SelectTrigger className="w-[300px]">
            <SelectValue placeholder={t('admin_image_history.select_user', 'Chọn người dùng')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('admin_image_history.all_users', 'Tất cả người dùng')}</SelectItem>
            {users.map((user) => (
              <SelectItem key={user.user_id} value={user.user_id}>
                {user.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {selectedUserId === "all" 
              ? t('admin_image_history.all_images', 'Tất cả ảnh')
              : t('admin_image_history.images_of', `Ảnh của ${users.find(u => u.user_id === selectedUserId)?.email || ""}`)}
          </CardTitle>
          <CardDescription>
            {t('admin_image_history.total', 'Tổng số')}: {totalCount} {t('admin_image_history.images', 'ảnh')} | {t('admin_image_history.page', 'Trang')} {currentPage} / {totalPages}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : images.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Chưa có ảnh nào
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Ảnh gốc</TableHead>
                    <TableHead className="w-[100px]">Ảnh đã xử lý</TableHead>
                    <TableHead>Người dùng</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Ngày tạo</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {images.map((image) => (
                    <TableRow key={image.id}>
                      <TableCell>
                        <img
                          src={image.original_url}
                          alt="Original"
                          className="w-16 h-16 object-cover rounded cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => handleImageClick(image)}
                        />
                      </TableCell>
                      <TableCell>
                        {image.processed_url ? (
                          <img
                            src={image.processed_url}
                            alt="Processed"
                            className="w-16 h-16 object-cover rounded cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => handleImageClick(image)}
                          />
                        ) : (
                          <div className="w-16 h-16 bg-muted rounded flex items-center justify-center text-xs">
                            N/A
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {image.user_email}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-primary/10 text-primary">
                          {getOperationLabel(image.operation_type)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            image.status === "completed"
                              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                              : image.status === "processing"
                              ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                              : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                          }`}
                        >
                          {image.status}
                        </span>
                      </TableCell>
                      <TableCell>
                        {format(new Date(image.created_at), "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {image.processed_url && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDownload(image.processed_url!, image.id)}
                              >
                                <Download className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => window.open(image.processed_url!, "_blank")}
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="mt-6">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                        >
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Trước
                        </Button>
                      </PaginationItem>
                      
                      <PaginationItem>
                        <span className="px-4 py-2 text-sm">
                          Trang {currentPage} / {totalPages}
                        </span>
                      </PaginationItem>

                      <PaginationItem>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                        >
                          Sau
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={showImageDialog} onOpenChange={setShowImageDialog}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Chi tiết ảnh</DialogTitle>
          </DialogHeader>
          {selectedImage && selectedImage.processed_url && (
            <ResultImageViewer
              originalImage={selectedImage.original_url}
              resultImage={selectedImage.processed_url}
              beforeLabel="Ảnh gốc"
              afterLabel="Ảnh đã xử lý"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
