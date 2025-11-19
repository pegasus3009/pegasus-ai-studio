import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, CheckCircle2, Search, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface TranslationKey {
  key: string;
  category: string;
  languages: {
    vi: boolean;
    en: boolean;
  };
  values: {
    vi?: string;
    en?: string;
  };
}

interface TranslationStats {
  totalKeys: number;
  completeKeys: number;
  missingVi: number;
  missingEn: number;
}

export function TranslationChecker() {
  const [isLoading, setIsLoading] = useState(true);
  const [translations, setTranslations] = useState<TranslationKey[]>([]);
  const [stats, setStats] = useState<TranslationStats>({
    totalKeys: 0,
    completeKeys: 0,
    missingVi: 0,
    missingEn: 0,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const loadTranslations = async () => {
    setIsLoading(true);
    try {
      const pageSize = 1000;
      let from = 0;
      let allData: any[] = [];

      while (true) {
        const { data, error } = await supabase
          .from("translations")
          .select("translation_key, language, translation_value, category")
          .order("translation_key")
          .range(from, from + pageSize - 1);

        if (error) throw error;
        if (!data || data.length === 0) break;

        allData = allData.concat(data);
        if (data.length < pageSize) break;

        from += pageSize;
      }

      // Group by translation key
      const grouped = new Map<string, TranslationKey>();
      
      allData.forEach((item) => {
        const existing = grouped.get(item.translation_key);
        if (existing) {
          existing.languages[item.language as 'vi' | 'en'] = true;
          existing.values[item.language as 'vi' | 'en'] = item.translation_value;
        } else {
          grouped.set(item.translation_key, {
            key: item.translation_key,
            category: item.category || 'uncategorized',
            languages: {
              vi: item.language === 'vi',
              en: item.language === 'en',
            },
            values: {
              [item.language]: item.translation_value,
            },
          });
        }
      });

      const translationsArray = Array.from(grouped.values());
      setTranslations(translationsArray);

      // Calculate stats
      const totalKeys = translationsArray.length;
      const completeKeys = translationsArray.filter(t => t.languages.vi && t.languages.en).length;
      const missingVi = translationsArray.filter(t => !t.languages.vi).length;
      const missingEn = translationsArray.filter(t => !t.languages.en).length;

      setStats({ totalKeys, completeKeys, missingVi, missingEn });
      toast.success("Translation check complete!");
    } catch (error) {
      console.error("Error loading translations:", error);
      toast.error("Failed to load translations");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTranslations();
  }, []);

  const categories = Array.from(new Set(translations.map(t => t.category)));
  
  const filteredTranslations = translations.filter(t => {
    const matchesSearch = t.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         t.values.vi?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         t.values.en?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || t.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const missingTranslations = filteredTranslations.filter(t => !t.languages.vi || !t.languages.en);
  const completeTranslations = filteredTranslations.filter(t => t.languages.vi && t.languages.en);

  return (
    <Card className="p-6">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Translation Checker</h2>
            <p className="text-sm text-muted-foreground">
              Scan and identify missing translations across languages
            </p>
          </div>
          <Button onClick={loadTranslations} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Stats Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5">
              <div className="text-sm text-muted-foreground mb-1">Total Keys</div>
              <div className="text-3xl font-bold">{stats.totalKeys}</div>
            </Card>
            <Card className="p-4 bg-gradient-to-br from-green-500/10 to-green-500/5">
              <div className="text-sm text-muted-foreground mb-1 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                Complete
              </div>
              <div className="text-3xl font-bold text-green-600">
                {stats.completeKeys}
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  ({Math.round((stats.completeKeys / stats.totalKeys) * 100)}%)
                </span>
              </div>
            </Card>
            <Card className="p-4 bg-gradient-to-br from-orange-500/10 to-orange-500/5">
              <div className="text-sm text-muted-foreground mb-1 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-orange-500" />
                Missing VI
              </div>
              <div className="text-3xl font-bold text-orange-600">{stats.missingVi}</div>
            </Card>
            <Card className="p-4 bg-gradient-to-br from-red-500/10 to-red-500/5">
              <div className="text-sm text-muted-foreground mb-1 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                Missing EN
              </div>
              <div className="text-3xl font-bold text-red-600">{stats.missingEn}</div>
            </Card>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search translation keys or values..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-4 py-2 border border-border rounded-md bg-background"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : (
          <Tabs defaultValue="missing" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="missing" className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Missing ({missingTranslations.length})
              </TabsTrigger>
              <TabsTrigger value="complete" className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Complete ({completeTranslations.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="missing" className="space-y-3 mt-4">
              {missingTranslations.length === 0 ? (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>
                    All translations are complete! 🎉
                  </AlertDescription>
                </Alert>
              ) : (
                missingTranslations.map((translation) => (
                  <Card key={translation.key} className="p-4 border-l-4 border-l-orange-500">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                            {translation.key}
                          </code>
                          <Badge variant="outline">{translation.category}</Badge>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-semibold">Vietnamese</span>
                              {translation.languages.vi ? (
                                <Badge variant="default" className="bg-green-500">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  Available
                                </Badge>
                              ) : (
                                <Badge variant="destructive">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  Missing
                                </Badge>
                              )}
                            </div>
                            {translation.values.vi && (
                              <p className="text-sm text-muted-foreground">
                                {translation.values.vi}
                              </p>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-semibold">English</span>
                              {translation.languages.en ? (
                                <Badge variant="default" className="bg-green-500">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  Available
                                </Badge>
                              ) : (
                                <Badge variant="destructive">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  Missing
                                </Badge>
                              )}
                            </div>
                            {translation.values.en && (
                              <p className="text-sm text-muted-foreground">
                                {translation.values.en}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="complete" className="space-y-3 mt-4">
              {completeTranslations.map((translation) => (
                <Card key={translation.key} className="p-4 border-l-4 border-l-green-500">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                          {translation.key}
                        </code>
                        <Badge variant="outline">{translation.category}</Badge>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <div className="text-xs font-semibold mb-1">Vietnamese</div>
                          <p className="text-sm text-muted-foreground">
                            {translation.values.vi}
                          </p>
                        </div>
                        <div>
                          <div className="text-xs font-semibold mb-1">English</div>
                          <p className="text-sm text-muted-foreground">
                            {translation.values.en}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </Card>
  );
}
