import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2, Search, Globe, Sparkles } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TranslationChecker } from "@/components/TranslationChecker";
import { TranslationScanner } from "@/components/TranslationScanner";

interface Translation {
  id: string;
  translation_key: string;
  language: string;
  translation_value: string;
  category: string;
}

interface DynamicTranslation {
  id: string;
  content_type: string;
  content_id: string;
  field_name: string;
  language: string;
  translated_value: string;
}

const AdminTranslations = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [isLoading, setIsLoading] = useState(true);
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [dynamicTranslations, setDynamicTranslations] = useState<DynamicTranslation[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newViValue, setNewViValue] = useState("");
  const [newEnValue, setNewEnValue] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [isBatchTranslating, setIsBatchTranslating] = useState(false);
  const [translationProvider, setTranslationProvider] = useState<'google' | 'deepl'>('google');
  const [missingTranslations, setMissingTranslations] = useState<{key: string, value: string, language: string}[]>([]);
  const [editingValues, setEditingValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!adminLoading && isAdmin && user) {
      Promise.all([fetchTranslations(), fetchDynamicTranslations()]).then(() => {
        setIsLoading(false);
      });
    }
  }, [isAdmin, adminLoading, user]);

  const fetchTranslations = async () => {
    const { data, error } = await supabase
      .from('translations')
      .select('*')
      .order('translation_key');

    if (error) {
      toast.error("Không thể tải translations");
      return;
    }

    setTranslations(data || []);
  };

  const fetchDynamicTranslations = async () => {
    const { data, error } = await supabase
      .from('dynamic_content_translations')
      .select('*')
      .order('content_type, content_id');

    if (error) {
      toast.error("Không thể tải dynamic translations");
      return;
    }

    setDynamicTranslations(data || []);
  };

  const addTranslation = async () => {
    if (!newKey || !newViValue || !newEnValue) {
      toast.error("Vui lòng điền đầy đủ thông tin");
      return;
    }

    // Upsert both languages at once to avoid conflicts when key already exists
    const { error: upsertError } = await supabase
      .from('translations')
      .upsert([
        { translation_key: newKey, language: 'vi', translation_value: newViValue, category: 'ui' },
        { translation_key: newKey, language: 'en', translation_value: newEnValue, category: 'ui' },
      ], { onConflict: 'translation_key,language' });

    if (upsertError) {
      console.error('Add translation error:', upsertError);
      toast.error("Không thể thêm/cập nhật translation");
      return;
    }

    toast.success("Đã lưu translation");
    setNewKey("");
    setNewViValue("");
    setNewEnValue("");
    fetchTranslations();
  };

  const autoTranslate = async () => {
    setIsTranslating(true);
    try {
      const { data, error } = await supabase.functions.invoke('translate-content', {
        body: {
          provider: translationProvider,
          sourceLang: 'vi',
          targetLang: 'en',
          text: newViValue
        }
      });

      if (error) throw error;
      
      setNewEnValue(data.translatedText);
      toast.success("Đã dịch tự động");
    } catch (error) {
      console.error('Translation error:', error);
      toast.error("Không thể dịch tự động");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleTranslationChange = (id: string, value: string) => {
    setEditingValues(prev => ({ ...prev, [id]: value }));
  };

  const updateTranslation = async (id: string, value: string) => {
    const { error } = await supabase
      .from('translations')
      .update({ translation_value: value })
      .eq('id', id);

    if (error) {
      toast.error(language === 'vi' ? "Không thể cập nhật" : "Cannot update");
      return;
    }

    toast.success(language === 'vi' ? "Đã cập nhật" : "Updated successfully");
    await fetchTranslations();
    // Clear editing state for this translation
    setEditingValues(prev => {
      const newState = { ...prev };
      delete newState[id];
      return newState;
    });
  };

  const handleTranslationBlur = async (id: string, originalValue: string) => {
    const newValue = editingValues[id];
    if (newValue !== undefined && newValue !== originalValue) {
      await updateTranslation(id, newValue);
    }
  };

  const deleteTranslation = async (key: string) => {
    const { error } = await supabase
      .from('translations')
      .delete()
      .eq('translation_key', key);

    if (error) {
      toast.error("Không thể xóa");
      return;
    }

    toast.success("Đã xóa");
    fetchTranslations();
  };

  const detectMissingTranslations = () => {
    const missing: {key: string, value: string, language: string}[] = [];
    
    // Get all unique keys from ALL translations, not just filtered ones
    const allKeys = new Set<string>();
    translations.forEach(t => allKeys.add(t.translation_key));
    
    // Check each key for missing translations
    allKeys.forEach(key => {
      const viTranslation = translations.find(t => t.translation_key === key && t.language === 'vi');
      const enTranslation = translations.find(t => t.translation_key === key && t.language === 'en');
      
      if (viTranslation && !enTranslation) {
        missing.push({
          key,
          value: viTranslation.translation_value,
          language: 'en'
        });
      } else if (enTranslation && !viTranslation) {
        missing.push({
          key,
          value: enTranslation.translation_value,
          language: 'vi'
        });
      }
    });

    setMissingTranslations(missing);
    
    if (missing.length === 0) {
      toast.info(language === 'vi' ? "Không có translation nào thiếu" : "No missing translations");
    } else {
      toast.success(language === 'vi' 
        ? `Phát hiện ${missing.length} translation thiếu` 
        : `Found ${missing.length} missing translations`);
    }
  };

  const batchTranslateWithAI = async () => {
    if (missingTranslations.length === 0) {
      toast.error("Không có translation nào cần dịch");
      return;
    }

    setIsBatchTranslating(true);
    try {
      const enToVi = missingTranslations.filter(m => m.language === 'vi');
      const viToEn = missingTranslations.filter(m => m.language === 'en');

      let allTranslations: any[] = [];

      if (viToEn.length > 0) {
        const { data, error } = await supabase.functions.invoke('translate-batch', {
          body: {
            translations: viToEn.map(m => ({ key: m.key, value: m.value })),
            sourceLanguage: 'vi',
            targetLanguage: 'en'
          }
        });

        if (error) throw error;
        allTranslations = [...allTranslations, ...data.translations.map((t: any) => ({
          ...t,
          language: 'en'
        }))];
      }

      if (enToVi.length > 0) {
        const { data, error } = await supabase.functions.invoke('translate-batch', {
          body: {
            translations: enToVi.map(m => ({ key: m.key, value: m.value })),
            sourceLanguage: 'en',
            targetLanguage: 'vi'
          }
        });

        if (error) throw error;
        allTranslations = [...allTranslations, ...data.translations.map((t: any) => ({
          ...t,
          language: 'vi'
        }))];
      }

      // Insert all translations
      const inserts = allTranslations.map(t => ({
        translation_key: t.key,
        language: t.language,
        translation_value: t.translation,
        category: 'ui'
      }));

      const { error: insertError } = await supabase
        .from('translations')
        .insert(inserts);

      if (insertError) throw insertError;

      toast.success(`Đã dịch ${allTranslations.length} translations bằng AI`);
      setMissingTranslations([]);
      await fetchTranslations();
      
    } catch (error) {
      console.error('Batch translation error:', error);
      toast.error("Không thể dịch hàng loạt");
    } finally {
      setIsBatchTranslating(false);
    }
  };

  const filteredTranslations = translations.filter(t =>
    t.translation_key.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.translation_value.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const groupedTranslations = filteredTranslations.reduce((acc, curr) => {
    if (!acc[curr.translation_key]) {
      acc[curr.translation_key] = {};
    }
    acc[curr.translation_key][curr.language] = curr;
    return acc;
  }, {} as Record<string, Record<string, Translation>>);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <Globe className="h-8 w-8 text-primary" />
          <h1 className="text-4xl font-bold">
            {language === 'vi' ? 'Quản lý Ngôn ngữ' : 'Translation Management'}
          </h1>
        </div>
        <p className="text-muted-foreground mt-2">
          {language === 'vi' 
            ? 'Quản lý nội dung đa ngôn ngữ và dịch tự động' 
            : 'Manage multilingual content and automatic translation'}
        </p>
      </div>

        <Tabs defaultValue="ui" className="space-y-6">
          <TabsList>
            <TabsTrigger value="ui">
              {language === 'vi' ? 'Giao diện' : 'UI Translations'}
            </TabsTrigger>
            <TabsTrigger value="dynamic">
              {language === 'vi' ? 'Nội dung động' : 'Dynamic Content'}
            </TabsTrigger>
            <TabsTrigger value="checker">
              {language === 'vi' ? 'Kiểm tra' : 'Checker'}
            </TabsTrigger>
            <TabsTrigger value="scanner">
              {language === 'vi' ? 'Quét Hardcoded' : 'Scanner'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ui" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>
                  {language === 'vi' ? 'Thêm bản dịch mới' : 'Add New Translation'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="Translation Key (e.g., nav.home)"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                />
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Vietnamese</label>
                    <Textarea
                      placeholder="Tiếng Việt"
                      value={newViValue}
                      onChange={(e) => setNewViValue(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">English</label>
                    <div className="flex gap-2">
                      <Select value={translationProvider} onValueChange={(v: any) => setTranslationProvider(v)}>
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="google">Google</SelectItem>
                          <SelectItem value="deepl">DeepL</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        onClick={autoTranslate}
                        disabled={!newViValue || isTranslating}
                        variant="outline"
                        size="icon"
                      >
                        {isTranslating ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    <Textarea
                      placeholder="English"
                      value={newEnValue}
                      onChange={(e) => setNewEnValue(e.target.value)}
                    />
                  </div>
                </div>
                <Button onClick={addTranslation}>
                  {language === 'vi' ? 'Thêm bản dịch' : 'Add Translation'}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between mb-4">
                  <CardTitle>
                    {language === 'vi' ? 'Bản dịch hiện có' : 'Existing Translations'}
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button
                      onClick={detectMissingTranslations}
                      variant="outline"
                      size="sm"
                    >
                      <Sparkles className="h-4 w-4 mr-2" />
                      {language === 'vi' ? 'Phát hiện thiếu' : 'Detect Missing'}
                    </Button>
                    {missingTranslations.length > 0 && (
                      <Button
                        onClick={batchTranslateWithAI}
                        disabled={isBatchTranslating}
                        size="sm"
                      >
                        {isBatchTranslating ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4 mr-2" />
                        )}
                        {language === 'vi' 
                          ? `Dịch ${missingTranslations.length} bản` 
                          : `Translate ${missingTranslations.length}`}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search translations..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {Object.entries(groupedTranslations).map(([key, langs]) => (
                    <Card key={key}>
                      <CardContent className="pt-6">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <code className="text-sm bg-muted px-2 py-1 rounded">{key}</code>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => deleteTranslation(key)}
                            >
                              Delete
                            </Button>
                          </div>
                          <div className="grid md:grid-cols-2 gap-4">
                            {langs.vi && (
                              <div>
                                <label className="text-xs text-muted-foreground">🇻🇳 Vietnamese</label>
                                <Textarea
                                  value={editingValues[langs.vi.id] ?? langs.vi.translation_value}
                                  onChange={(e) => handleTranslationChange(langs.vi.id, e.target.value)}
                                  onBlur={() => handleTranslationBlur(langs.vi.id, langs.vi.translation_value)}
                                  className="mt-1"
                                  placeholder={language === 'vi' ? 'Nhập bản dịch tiếng Việt' : 'Enter Vietnamese translation'}
                                />
                              </div>
                            )}
                            {langs.en && (
                              <div>
                                <label className="text-xs text-muted-foreground">🇬🇧 English</label>
                                <Textarea
                                  value={editingValues[langs.en.id] ?? langs.en.translation_value}
                                  onChange={(e) => handleTranslationChange(langs.en.id, e.target.value)}
                                  onBlur={() => handleTranslationBlur(langs.en.id, langs.en.translation_value)}
                                  className="mt-1"
                                  placeholder={language === 'vi' ? 'Nhập bản dịch tiếng Anh' : 'Enter English translation'}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="dynamic">
            <Card>
              <CardHeader>
                <CardTitle>
                  {language === 'vi' ? 'Bản dịch nội dung động' : 'Dynamic Content Translations'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {language === 'vi'
                    ? `Bản dịch nội dung động được quản lý tự động khi tạo nội dung. Tổng: ${dynamicTranslations.length} bản dịch`
                    : `Dynamic content translations are managed automatically when content is created. Total: ${dynamicTranslations.length} translations`}
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="checker">
            <TranslationChecker />
          </TabsContent>

          <TabsContent value="scanner">
            <TranslationScanner />
          </TabsContent>
        </Tabs>
    </div>
  );
};

export default AdminTranslations;