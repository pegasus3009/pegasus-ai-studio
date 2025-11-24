import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Save, Trash2, RefreshCw } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface TagTranslation {
  tag: string;
  en: string;
  vi: string;
  count: number;
}

export default function AdminTagTranslations() {
  const { t } = useLanguage();
  const [tags, setTags] = useState<TagTranslation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [newTag, setNewTag] = useState({ tag: "", en: "", vi: "" });

  const fetchTags = async () => {
    setLoading(true);
    try {
      // Get all unique tags from creative_styles
      const { data: stylesData, error: stylesError } = await supabase
        .from('creative_styles')
        .select('tags');

      if (stylesError) throw stylesError;

      // Count occurrences and get unique tags
      const tagCounts = new Map<string, number>();
      stylesData?.forEach(style => {
        style.tags?.forEach(tag => {
          if (tag && tag.trim()) {
            tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
          }
        });
      });

      // Get existing translations
      const { data: translationsData, error: translationsError } = await supabase
        .from('translations')
        .select('translation_key, language, translation_value')
        .like('translation_key', 'tags.%');

      if (translationsError) throw translationsError;

      // Organize translations by tag
      const translationMap = new Map<string, { en: string; vi: string }>();
      translationsData?.forEach(trans => {
        const tag = trans.translation_key.replace('tags.', '');
        if (!translationMap.has(tag)) {
          translationMap.set(tag, { en: '', vi: '' });
        }
        const current = translationMap.get(tag)!;
        if (trans.language === 'en') current.en = trans.translation_value;
        if (trans.language === 'vi') current.vi = trans.translation_value;
      });

      // Combine data
      const combinedTags: TagTranslation[] = Array.from(tagCounts.entries())
        .map(([tag, count]) => ({
          tag,
          en: translationMap.get(tag)?.en || '',
          vi: translationMap.get(tag)?.vi || '',
          count
        }))
        .sort((a, b) => b.count - a.count);

      setTags(combinedTags);
    } catch (error) {
      console.error('Error fetching tags:', error);
      toast.error('Failed to load tags');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTags();
  }, []);

  const saveTranslation = async (tag: string, en: string, vi: string) => {
    setSaving(tag);
    try {
      // Insert or update English translation
      const { error: enError } = await supabase
        .from('translations')
        .upsert({
          translation_key: `tags.${tag}`,
          language: 'en',
          translation_value: en,
          category: 'tags'
        }, { onConflict: 'translation_key,language' });

      if (enError) throw enError;

      // Insert or update Vietnamese translation
      const { error: viError } = await supabase
        .from('translations')
        .upsert({
          translation_key: `tags.${tag}`,
          language: 'vi',
          translation_value: vi,
          category: 'tags'
        }, { onConflict: 'translation_key,language' });

      if (viError) throw viError;

      toast.success('Translation saved successfully');
      await fetchTags();
    } catch (error) {
      console.error('Error saving translation:', error);
      toast.error('Failed to save translation');
    } finally {
      setSaving(null);
    }
  };

  const deleteTranslation = async (tag: string) => {
    if (!confirm(`Delete translations for "${tag}"?`)) return;

    try {
      const { error } = await supabase
        .from('translations')
        .delete()
        .eq('translation_key', `tags.${tag}`);

      if (error) throw error;

      toast.success('Translation deleted');
      await fetchTags();
    } catch (error) {
      console.error('Error deleting translation:', error);
      toast.error('Failed to delete translation');
    }
  };

  const addNewTranslation = async () => {
    if (!newTag.tag || !newTag.en || !newTag.vi) {
      toast.error('Please fill all fields');
      return;
    }

    await saveTranslation(newTag.tag, newTag.en, newTag.vi);
    setNewTag({ tag: "", en: "", vi: "" });
  };

  const updateTagTranslation = (index: number, field: 'en' | 'vi', value: string) => {
    const updated = [...tags];
    updated[index][field] = value;
    setTags(updated);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Tag Translations Management</h1>
            <p className="text-muted-foreground">Manage bilingual translations for creative style tags</p>
          </div>
          <Button onClick={fetchTags} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Add New Translation */}
        <Card>
          <CardHeader>
            <CardTitle>Add New Tag Translation</CardTitle>
            <CardDescription>Add a translation for a new tag</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <Input
                placeholder="Tag (e.g., bokeh)"
                value={newTag.tag}
                onChange={(e) => setNewTag({ ...newTag, tag: e.target.value })}
              />
              <Input
                placeholder="English translation"
                value={newTag.en}
                onChange={(e) => setNewTag({ ...newTag, en: e.target.value })}
              />
              <Input
                placeholder="Vietnamese translation"
                value={newTag.vi}
                onChange={(e) => setNewTag({ ...newTag, vi: e.target.value })}
              />
              <Button onClick={addNewTranslation}>
                <Plus className="h-4 w-4 mr-2" />
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Translations Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Tags ({tags.length})</CardTitle>
            <CardDescription>Edit translations for existing tags</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tag</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>English</TableHead>
                    <TableHead>Vietnamese</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tags.map((tag, index) => (
                    <TableRow key={tag.tag}>
                      <TableCell className="font-mono">{tag.tag}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{tag.count}</Badge>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={tag.en}
                          onChange={(e) => updateTagTranslation(index, 'en', e.target.value)}
                          placeholder="English translation"
                          className="max-w-[200px]"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={tag.vi}
                          onChange={(e) => updateTagTranslation(index, 'vi', e.target.value)}
                          placeholder="Vietnamese translation"
                          className="max-w-[200px]"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            onClick={() => saveTranslation(tag.tag, tag.en, tag.vi)}
                            disabled={saving === tag.tag || (!tag.en && !tag.vi)}
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => deleteTranslation(tag.tag)}
                            disabled={!tag.en && !tag.vi}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
