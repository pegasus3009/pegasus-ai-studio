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
  const [untranslatedTrends, setUntranslatedTrends] = useState<any[]>([]);
  const [isTrendTranslating, setIsTrendTranslating] = useState(false);
  const [trendTranslationProgress, setTrendTranslationProgress] = useState({ current: 0, total: 0 });
  const [untranslatedStyles, setUntranslatedStyles] = useState<any[]>([]);
  const [isStyleTranslating, setIsStyleTranslating] = useState(false);
  const [styleTranslationProgress, setStyleTranslationProgress] = useState({ current: 0, total: 0 });

  useEffect(() => {
    if (!adminLoading && isAdmin && user) {
      Promise.all([fetchTranslations(), fetchDynamicTranslations(), fetchUntranslatedTrends(), fetchUntranslatedCreativeStyles()]).then(() => {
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

  const fetchUntranslatedTrends = async () => {
    try {
      // Fetch all active trends
      const { data: trends, error: trendsError } = await supabase
        .from('trend_templates')
        .select('id, title, description')
        .eq('is_active', true);

      if (trendsError) throw trendsError;

      // Fetch all trend translations
      const { data: translations, error: translationsError } = await supabase
        .from('dynamic_content_translations')
        .select('content_id, field_name, language')
        .eq('content_type', 'trend_template');

      if (translationsError) throw translationsError;

      // Find trends missing translations
      const untranslated = trends?.filter(trend => {
        const trendTranslations = translations?.filter(t => t.content_id === trend.id);
        const hasTitle = trendTranslations?.some(t => t.field_name === 'title');
        const hasDescription = trendTranslations?.some(t => t.field_name === 'description');
        const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
          trend.title + trend.description
        );
        const targetLang = hasVietnamese ? 'en' : 'vi';
        const hasBothFields = trendTranslations?.some(t => 
          t.field_name === 'title' && t.language === targetLang
        ) && trendTranslations?.some(t => 
          t.field_name === 'description' && t.language === targetLang
        );
        
        return !hasBothFields;
      }) || [];

      setUntranslatedTrends(untranslated);
    } catch (error) {
      console.error('Error fetching untranslated trends:', error);
    }
  };

  const fetchUntranslatedCreativeStyles = async () => {
    try {
      // Fetch all approved creative styles
      const { data: styles, error: stylesError } = await supabase
        .from('creative_styles')
        .select('id, name, description, prompt')
        .eq('is_approved', true);

      if (stylesError) throw stylesError;

      // Fetch all creative style translations
      const { data: translations, error: translationsError } = await supabase
        .from('dynamic_content_translations')
        .select('content_id, field_name, language')
        .eq('content_type', 'creative_style');

      if (translationsError) throw translationsError;

      // Find styles missing translations
      const untranslated = styles?.filter(style => {
        const styleTranslations = translations?.filter(t => t.content_id === style.id);
        const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
          (style.name || '') + (style.description || '') + (style.prompt || '')
        );
        const targetLang = hasVietnamese ? 'en' : 'vi';
        
        // Check if all fields (name, description, prompt) have translations
        const hasAllFields = ['name', 'description', 'prompt'].every(field => 
          styleTranslations?.some(t => t.field_name === field && t.language === targetLang)
        );
        
        return !hasAllFields;
      }) || [];

      setUntranslatedStyles(untranslated);
    } catch (error) {
      console.error('Error fetching untranslated creative styles:', error);
    }
  };

  const translateAllCreativeStyles = async () => {
    if (untranslatedStyles.length === 0) {
      toast.info("Tất cả phong cách sáng tạo đã được dịch");
      return;
    }

    setIsStyleTranslating(true);
    setStyleTranslationProgress({ current: 0, total: untranslatedStyles.length });

    try {
      const styleIds = untranslatedStyles.map(s => s.id);
      
      const { data, error } = await supabase.functions.invoke('translate-creative-styles-batch', {
        body: { styleIds }
      });

      if (error) throw error;

      const { summary, results } = data;
      
      toast.success(`Đã dịch ${summary.succeeded}/${summary.total} phong cách thành công`);
      
      if (summary.failed > 0) {
        const failedStyles = results.filter((r: any) => !r.success);
        console.error('Failed translations:', failedStyles);
        toast.warning(`${summary.failed} phong cách không thể dịch`);
      }

      await fetchUntranslatedCreativeStyles();
      await fetchDynamicTranslations();
      
    } catch (error) {
      console.error('Creative style translation error:', error);
      toast.error("Không thể dịch phong cách sáng tạo");
    } finally {
      setIsStyleTranslating(false);
      setStyleTranslationProgress({ current: 0, total: 0 });
    }
  };

  const translateAllTrends = async () => {
    if (untranslatedTrends.length === 0) {
      toast.info("Tất cả trends đã được dịch");
      return;
    }

    setIsTrendTranslating(true);
    setTrendTranslationProgress({ current: 0, total: untranslatedTrends.length });

    try {
      const trendIds = untranslatedTrends.map(t => t.id);
      
      const { data, error } = await supabase.functions.invoke('translate-trend-batch', {
        body: { trendIds }
      });

      if (error) throw error;

      const { summary, results } = data;
      
      toast.success(`Đã dịch ${summary.succeeded}/${summary.total} trends thành công`);
      
      if (summary.failed > 0) {
        const failedTrends = results.filter((r: any) => !r.success);
        console.error('Failed translations:', failedTrends);
        toast.warning(`${summary.failed} trends không thể dịch`);
      }

      await fetchUntranslatedTrends();
      await fetchDynamicTranslations();
      
    } catch (error) {
      console.error('Trend translation error:', error);
      toast.error("Không thể dịch trends");
    } finally {
      setIsTrendTranslating(false);
      setTrendTranslationProgress({ current: 0, total: 0 });
    }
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
            <TabsTrigger value="trends">
              {language === 'vi' ? 'Thư viện Xu hướng' : 'Trend Templates'}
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
                      onClick={fetchTranslations}
                      variant="outline"
                      size="sm"
                    >
                      <Loader2 className="h-4 w-4 mr-2" />
                      {language === 'vi' ? 'Tải lại' : 'Refresh'}
                    </Button>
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

          <TabsContent value="trends" className="space-y-6">
            {/* Creative Styles Translation Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  {language === 'vi' ? 'Dịch Thư viện Phong cách Sáng tạo' : 'Translate Creative Styles Library'}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {language === 'vi'
                    ? 'Tự động dịch hàng loạt các phong cách sáng tạo chưa có bản dịch song ngữ'
                    : 'Automatically translate creative styles missing bilingual translations'}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div>
                    <p className="font-semibold">
                      {language === 'vi' ? 'Trạng thái dịch' : 'Translation Status'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {language === 'vi'
                        ? `${untranslatedStyles.length} phong cách chưa được dịch`
                        : `${untranslatedStyles.length} styles need translation`}
                    </p>
                  </div>
                  <Button
                    onClick={translateAllCreativeStyles}
                    disabled={isStyleTranslating || untranslatedStyles.length === 0}
                    size="lg"
                  >
                    {isStyleTranslating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {language === 'vi' ? 'Đang dịch...' : 'Translating...'}
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {language === 'vi' ? 'Dịch tất cả' : 'Translate All'}
                      </>
                    )}
                  </Button>
                </div>

                {isStyleTranslating && styleTranslationProgress.total > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>{language === 'vi' ? 'Tiến trình' : 'Progress'}</span>
                      <span>
                        {styleTranslationProgress.current}/{styleTranslationProgress.total}
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full transition-all"
                        style={{
                          width: `${(styleTranslationProgress.current / styleTranslationProgress.total) * 100}%`
                        }}
                      />
                    </div>
                  </div>
                )}

                {untranslatedStyles.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold text-sm">
                      {language === 'vi' ? 'Phong cách cần dịch:' : 'Styles to translate:'}
                    </p>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {untranslatedStyles.map((style) => (
                        <div
                          key={style.id}
                          className="p-3 bg-background border rounded-lg"
                        >
                          <p className="font-medium">{style.name}</p>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {style.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {untranslatedStyles.length === 0 && !isStyleTranslating && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p className="text-lg font-medium">
                      {language === 'vi' ? 'Tất cả phong cách đã được dịch!' : 'All styles are translated!'}
                    </p>
                    <p className="text-sm">
                      {language === 'vi'
                        ? 'Các phong cách sáng tạo đã có đầy đủ bản dịch song ngữ'
                        : 'All creative styles have bilingual translations'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Trend Templates Translation Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  {language === 'vi' ? 'Dịch Thư viện Xu hướng' : 'Translate Trend Templates'}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {language === 'vi'
                    ? 'Tự động dịch hàng loạt các mẫu xu hướng chưa có bản dịch song ngữ'
                    : 'Automatically translate trend templates missing bilingual translations'}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div>
                    <p className="font-semibold">
                      {language === 'vi' ? 'Trạng thái dịch' : 'Translation Status'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {language === 'vi'
                        ? `${untranslatedTrends.length} mẫu chưa được dịch`
                        : `${untranslatedTrends.length} templates need translation`}
                    </p>
                  </div>
                  <Button
                    onClick={translateAllTrends}
                    disabled={isTrendTranslating || untranslatedTrends.length === 0}
                    size="lg"
                  >
                    {isTrendTranslating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {language === 'vi' ? 'Đang dịch...' : 'Translating...'}
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {language === 'vi' ? 'Dịch tất cả' : 'Translate All'}
                      </>
                    )}
                  </Button>
                </div>

                {isTrendTranslating && trendTranslationProgress.total > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>{language === 'vi' ? 'Tiến trình' : 'Progress'}</span>
                      <span>
                        {trendTranslationProgress.current}/{trendTranslationProgress.total}
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full transition-all"
                        style={{
                          width: `${(trendTranslationProgress.current / trendTranslationProgress.total) * 100}%`
                        }}
                      />
                    </div>
                  </div>
                )}

                {untranslatedTrends.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold text-sm">
                      {language === 'vi' ? 'Mẫu cần dịch:' : 'Templates to translate:'}
                    </p>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {untranslatedTrends.map((trend) => (
                        <div
                          key={trend.id}
                          className="p-3 bg-background border rounded-lg"
                        >
                          <p className="font-medium">{trend.title}</p>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {trend.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {untranslatedTrends.length === 0 && !isTrendTranslating && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>
                      {language === 'vi'
                        ? 'Tất cả mẫu xu hướng đã được dịch song ngữ!'
                        : 'All trend templates are fully translated!'}
                    </p>
                  </div>
                )}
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