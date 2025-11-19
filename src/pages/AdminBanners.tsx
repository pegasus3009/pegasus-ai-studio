import { useState, useEffect } from 'react';
import { AdminLayout } from '@/components/AdminLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Plus, Pencil, Trash2, Calendar } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';

interface Banner {
  id: string;
  title: string;
  content: string;
  type: string;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  priority: number;
  target_countries: string[] | null;
  link_url: string | null;
  link_text: string | null;
  created_at: string;
}

export default function AdminBanners() {
  const { t } = useLanguage();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    type: 'info',
    start_date: new Date().toISOString().slice(0, 16),
    end_date: '',
    is_active: true,
    priority: 0,
    target_countries: '',
    link_url: '',
    link_text: '',
  });

  useEffect(() => {
    fetchBanners();
  }, []);

  const fetchBanners = async () => {
    try {
      const { data, error } = await supabase
        .from('banners')
        .select('*')
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBanners(data || []);
    } catch (error) {
      console.error('Error fetching banners:', error);
      toast.error(t('admin.banners.error.loadFailed', 'Không thể tải danh sách banner'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const bannerData = {
        title: formData.title,
        content: formData.content,
        type: formData.type,
        start_date: formData.start_date,
        end_date: formData.end_date || null,
        is_active: formData.is_active,
        priority: formData.priority,
        target_countries: formData.target_countries
          ? formData.target_countries.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)
          : null,
        link_url: formData.link_url || null,
        link_text: formData.link_text || null,
      };

      if (editingBanner) {
        const { error } = await supabase
          .from('banners')
          .update(bannerData)
          .eq('id', editingBanner.id);

        if (error) throw error;
        toast.success(t('admin.banners.success.updated', 'Đã cập nhật banner thành công!'));
      } else {
        const { error } = await supabase.from('banners').insert(bannerData);

        if (error) throw error;
        toast.success(t('admin.banners.success.created', 'Đã tạo banner mới thành công!'));
      }

      setShowDialog(false);
      resetForm();
      fetchBanners();
    } catch (error) {
      console.error('Error saving banner:', error);
      toast.error(t('admin.banners.error.saveFailed', 'Lỗi khi lưu banner'));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormData({
      title: banner.title,
      content: banner.content,
      type: banner.type,
      start_date: banner.start_date.slice(0, 16),
      end_date: banner.end_date ? banner.end_date.slice(0, 16) : '',
      is_active: banner.is_active,
      priority: banner.priority,
      target_countries: banner.target_countries ? banner.target_countries.join(', ') : '',
      link_url: banner.link_url || '',
      link_text: banner.link_text || '',
    });
    setShowDialog(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('admin.banners.confirm.delete', 'Bạn có chắc chắn muốn xóa banner này?'))) return;

    try {
      const { error } = await supabase.from('banners').delete().eq('id', id);

      if (error) throw error;
      toast.success(t('admin.banners.success.deleted', 'Đã xóa banner thành công!'));
      fetchBanners();
    } catch (error) {
      console.error('Error deleting banner:', error);
      toast.error(t('admin.banners.error.deleteFailed', 'Lỗi khi xóa banner'));
    }
  };

  const resetForm = () => {
    setEditingBanner(null);
    setFormData({
      title: '',
      content: '',
      type: 'info',
      start_date: new Date().toISOString().slice(0, 16),
      end_date: '',
      is_active: true,
      priority: 0,
      target_countries: '',
      link_url: '',
      link_text: '',
    });
  };

  const getBannerStatus = (banner: Banner) => {
    const now = new Date();
    const start = new Date(banner.start_date);
    const end = banner.end_date ? new Date(banner.end_date) : null;

    if (!banner.is_active) return { label: t('admin.banners.status.inactive', 'Inactive'), variant: 'secondary' as const };
    if (start > now) return { label: t('admin.banners.status.scheduled'), variant: 'default' as const };
    if (end && end < now) return { label: t('admin.banners.status.expired'), variant: 'destructive' as const };
    return { label: t('admin.banners.status.active'), variant: 'default' as const };
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t('admin.banners.title')}</h1>
            <p className="text-muted-foreground mt-2">{t('admin.banners.description')}</p>
          </div>
          <Button
            onClick={() => {
              resetForm();
              setShowDialog(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            {t('admin.banners.createNew')}
          </Button>
        </div>

        <div className="grid gap-4">
          {banners.map((banner) => {
            const status = getBannerStatus(banner);
            return (
              <Card key={banner.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <CardTitle>{banner.title}</CardTitle>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        {banner.target_countries && (
                          <Badge variant="outline">
                            {banner.target_countries.join(', ')}
                          </Badge>
                        )}
                      </div>
                      <CardDescription>{banner.content}</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(banner)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(banner.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {format(new Date(banner.start_date), 'dd/MM/yyyy HH:mm')}
                    </div>
                    {banner.end_date && (
                      <>
                        <span>→</span>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(banner.end_date), 'dd/MM/yyyy HH:mm')}
                        </div>
                      </>
                    )}
                    <span>•</span>
                    <span>{t('admin.banners.form.priorityLabel', 'Priority')}: {banner.priority}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingBanner ? t('admin.banners.editBanner') : t('admin.banners.createNew')}
              </DialogTitle>
              <DialogDescription>{t('admin.banners.description')}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">{t('admin.banners.form.title')}</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="content">{t('admin.banners.form.content')}</Label>
                <Textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  required
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">{t('admin.banners.form.type')}</Label>
                  <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">{t('admin.banners.form.types.info', 'Info')}</SelectItem>
                      <SelectItem value="warning">{t('admin.banners.form.types.warning', 'Warning')}</SelectItem>
                      <SelectItem value="success">{t('admin.banners.form.types.success', 'Success')}</SelectItem>
                      <SelectItem value="error">{t('admin.banners.form.types.error', 'Error')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priority">{t('admin.banners.form.priority')}</Label>
                  <Input
                    id="priority"
                    type="number"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start_date">{t('admin.banners.form.startDate')}</Label>
                  <Input
                    id="start_date"
                    type="datetime-local"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="end_date">{t('admin.banners.form.endDate')}</Label>
                  <Input
                    id="end_date"
                    type="datetime-local"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="target_countries">{t('admin.banners.form.targetCountries')}</Label>
                <Input
                  id="target_countries"
                  value={formData.target_countries}
                  onChange={(e) => setFormData({ ...formData, target_countries: e.target.value })}
                  placeholder={t('admin.banners.form.targetCountriesPlaceholder', 'VN, US, UK')}
                />
                <p className="text-xs text-muted-foreground">{t('admin.banners.form.targetCountriesHelp')}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="link_url">{t('admin.banners.form.linkUrl')}</Label>
                  <Input
                    id="link_url"
                    type="url"
                    value={formData.link_url}
                    onChange={(e) => setFormData({ ...formData, link_url: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="link_text">{t('admin.banners.form.linkText')}</Label>
                  <Input
                    id="link_text"
                    value={formData.link_text}
                    onChange={(e) => setFormData({ ...formData, link_text: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label htmlFor="is_active" className="cursor-pointer">
                  {t('admin.banners.status.active')}
                </Label>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>
                  {t('admin.banners.form.cancel', 'Hủy')}
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingBanner ? t('admin.banners.form.update', 'Cập nhật') : t('admin.banners.form.create', 'Tạo mới')}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
