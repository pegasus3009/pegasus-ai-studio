import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Pencil, Trash2, Search, Plus } from 'lucide-react';

interface Translation {
  id: string;
  translation_key: string;
  language: string;
  translation_value: string;
  category: string;
  created_at: string;
  updated_at: string;
}

interface TranslationManagementTableProps {
  translations: Translation[];
  onRefresh: () => void;
}

export const TranslationManagementTable = ({ translations, onRefresh }: TranslationManagementTableProps) => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLanguage, setFilterLanguage] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [editDialog, setEditDialog] = useState<{ open: boolean; translation: Translation | null }>({
    open: false,
    translation: null,
  });
  const [addDialog, setAddDialog] = useState(false);
  const [formData, setFormData] = useState({
    translation_key: '',
    language: 'vi',
    translation_value: '',
    category: 'ui',
  });

  // Get unique categories and languages
  const categories = Array.from(new Set(translations.map(t => t.category)));
  const languages = Array.from(new Set(translations.map(t => t.language)));

  // Filter translations
  const filteredTranslations = translations.filter(translation => {
    const matchesSearch = 
      translation.translation_key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      translation.translation_value.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLanguage = filterLanguage === 'all' || translation.language === filterLanguage;
    const matchesCategory = filterCategory === 'all' || translation.category === filterCategory;
    return matchesSearch && matchesLanguage && matchesCategory;
  });

  const handleEdit = (translation: Translation) => {
    setFormData({
      translation_key: translation.translation_key,
      language: translation.language,
      translation_value: translation.translation_value,
      category: translation.category,
    });
    setEditDialog({ open: true, translation });
  };

  const handleDelete = async (id: string, key: string) => {
    if (!confirm(t('admin_translations.confirm_delete', `Xóa bản dịch "${key}"?`))) return;

    const { error } = await supabase
      .from('translations')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error(t('admin_translations.delete_error', 'Lỗi khi xóa bản dịch'));
      console.error(error);
    } else {
      toast.success(t('admin_translations.delete_success', 'Đã xóa bản dịch'));
      onRefresh();
    }
  };

  const handleSaveEdit = async () => {
    if (!editDialog.translation) return;

    const { error } = await supabase
      .from('translations')
      .update({
        translation_value: formData.translation_value,
        category: formData.category,
        updated_at: new Date().toISOString(),
      })
      .eq('id', editDialog.translation.id);

    if (error) {
      toast.error(t('admin_translations.update_error', 'Lỗi khi cập nhật'));
      console.error(error);
    } else {
      toast.success(t('admin_translations.update_success', 'Đã cập nhật bản dịch'));
      setEditDialog({ open: false, translation: null });
      onRefresh();
    }
  };

  const handleAdd = async () => {
    if (!formData.translation_key || !formData.translation_value) {
      toast.error(t('admin_translations.fill_required', 'Vui lòng điền đầy đủ thông tin'));
      return;
    }

    const { error } = await supabase
      .from('translations')
      .insert({
        translation_key: formData.translation_key,
        language: formData.language,
        translation_value: formData.translation_value,
        category: formData.category,
      });

    if (error) {
      toast.error(t('admin_translations.add_error', 'Lỗi khi thêm bản dịch'));
      console.error(error);
    } else {
      toast.success(t('admin_translations.add_success', 'Đã thêm bản dịch mới'));
      setAddDialog(false);
      setFormData({
        translation_key: '',
        language: 'vi',
        translation_value: '',
        category: 'ui',
      });
      onRefresh();
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('admin_translations.search_placeholder', 'Tìm kiếm theo key hoặc value...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={filterLanguage} onValueChange={setFilterLanguage}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder={t('admin_translations.filter_language', 'Lọc ngôn ngữ')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('admin_translations.all_languages', 'Tất cả ngôn ngữ')}</SelectItem>
            {languages.map(lang => (
              <SelectItem key={lang} value={lang}>{lang.toUpperCase()}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder={t('admin_translations.filter_category', 'Lọc danh mục')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('admin_translations.all_categories', 'Tất cả danh mục')}</SelectItem>
            {categories.map(cat => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => setAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          {t('admin_translations.add_new', 'Thêm mới')}
        </Button>
      </div>

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        {t('admin_translations.showing_results', 'Hiển thị')}: {filteredTranslations.length} / {translations.length}
      </div>

      {/* Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[250px]">{t('admin_translations.key', 'Key')}</TableHead>
              <TableHead className="w-[80px]">{t('admin_translations.language', 'Ngôn ngữ')}</TableHead>
              <TableHead className="w-[150px]">{t('admin_translations.category', 'Danh mục')}</TableHead>
              <TableHead>{t('admin_translations.value', 'Giá trị')}</TableHead>
              <TableHead className="w-[100px] text-right">{t('admin_translations.actions', 'Hành động')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTranslations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  {t('admin_translations.no_results', 'Không tìm thấy bản dịch nào')}
                </TableCell>
              </TableRow>
            ) : (
              filteredTranslations.map((translation) => (
                <TableRow key={translation.id}>
                  <TableCell className="font-mono text-sm">{translation.translation_key}</TableCell>
                  <TableCell>
                    <span className="px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium">
                      {translation.language.toUpperCase()}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="px-2 py-1 rounded-md bg-secondary text-secondary-foreground text-xs">
                      {translation.category}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[400px] truncate">{translation.translation_value}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(translation)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(translation.id, translation.translation_key)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editDialog.open} onOpenChange={(open) => setEditDialog({ open, translation: null })}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('admin_translations.edit_title', 'Chỉnh sửa bản dịch')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t('admin_translations.key', 'Key')}</Label>
              <Input value={formData.translation_key} disabled />
            </div>
            <div>
              <Label>{t('admin_translations.language', 'Ngôn ngữ')}</Label>
              <Input value={formData.language.toUpperCase()} disabled />
            </div>
            <div>
              <Label>{t('admin_translations.category', 'Danh mục')}</Label>
              <Input
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('admin_translations.value', 'Giá trị')}</Label>
              <Input
                value={formData.translation_value}
                onChange={(e) => setFormData({ ...formData, translation_value: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog({ open: false, translation: null })}>
              {t('admin_translations.cancel', 'Hủy')}
            </Button>
            <Button onClick={handleSaveEdit}>
              {t('admin_translations.save', 'Lưu')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('admin_translations.add_title', 'Thêm bản dịch mới')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t('admin_translations.key', 'Key')}</Label>
              <Input
                placeholder="e.g., admin.dashboard.title"
                value={formData.translation_key}
                onChange={(e) => setFormData({ ...formData, translation_key: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('admin_translations.language', 'Ngôn ngữ')}</Label>
              <Select value={formData.language} onValueChange={(val) => setFormData({ ...formData, language: val })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vi">VI</SelectItem>
                  <SelectItem value="en">EN</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('admin_translations.category', 'Danh mục')}</Label>
              <Input
                placeholder="e.g., admin"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('admin_translations.value', 'Giá trị')}</Label>
              <Input
                placeholder={t('admin_translations.value_placeholder', 'Nhập giá trị bản dịch')}
                value={formData.translation_value}
                onChange={(e) => setFormData({ ...formData, translation_value: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>
              {t('admin_translations.cancel', 'Hủy')}
            </Button>
            <Button onClick={handleAdd}>
              {t('admin_translations.add', 'Thêm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
