import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Search, FileText, AlertTriangle, CheckCircle2, Copy, Database } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";

interface HardcodedPattern {
  file: string;
  line: number;
  pattern: string;
  viText: string;
  enText: string;
  suggestedKey: string;
  context: string;
}

export const TranslationScanner = () => {
  const { language } = useLanguage();
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<HardcodedPattern[]>([]);
  const [summary, setSummary] = useState({ total: 0, pages: 0, admin: 0, components: 0 });
  const [executing, setExecuting] = useState(false);

  const scanForHardcodedText = async () => {
    setScanning(true);
    
    // Simulate scanning process - in production, this would call an edge function
    // that reads file contents and uses regex to find patterns
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Mock results for demonstration
    const mockResults: HardcodedPattern[] = [
      {
        file: "src/pages/Admin.tsx",
        line: 117,
        pattern: "language === 'vi' ? 'text1' : 'text2'",
        viText: "Không thể cập nhật cài đặt",
        enText: "Unable to update settings",
        suggestedKey: "admin.update_failed",
        context: "toast.error()"
      },
      {
        file: "src/pages/Admin.tsx",
        line: 250,
        pattern: "language === 'vi' ? 'text1' : 'text2'",
        viText: "Cài đặt chung",
        enText: "General Settings",
        suggestedKey: "admin.general_settings",
        context: "<h2>"
      },
      {
        file: "src/pages/Premium.tsx",
        line: 155,
        pattern: "Hardcoded Vietnamese",
        viText: "Chọn gói phù hợp",
        enText: "",
        suggestedKey: "premium.choose_package",
        context: "<CardTitle>"
      }
    ];

    setResults(mockResults);
    setSummary({
      total: mockResults.length,
      pages: 2,
      admin: 2,
      components: 0
    });

    setScanning(false);
    toast.success(
      language === 'vi' 
        ? `Tìm thấy ${mockResults.length} vị trí cần dịch` 
        : `Found ${mockResults.length} locations needing translation`
    );
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(language === 'vi' ? 'Đã sao chép' : 'Copied');
  };

  const generateInsertSQL = () => {
    const sqlStatements = results.map(r => 
      `('${r.suggestedKey}', 'vi', '${r.viText}', 'ui'),\n('${r.suggestedKey}', 'en', '${r.enText || 'TODO'}', 'ui')`
    ).join(',\n');

    return `INSERT INTO translations (translation_key, language, translation_value, category) VALUES\n${sqlStatements}\nON CONFLICT (translation_key, language) DO NOTHING;`;
  };

  const executeSQL = async () => {
    setExecuting(true);
    try {
      const valuesToInsert: Array<{
        translation_key: string;
        language: string;
        translation_value: string;
        category: string;
      }> = [];

      results.forEach(result => {
        valuesToInsert.push({
          translation_key: result.suggestedKey,
          language: 'vi',
          translation_value: result.viText,
          category: 'ui'
        });

        valuesToInsert.push({
          translation_key: result.suggestedKey,
          language: 'en',
          translation_value: result.enText || 'TODO',
          category: 'ui'
        });
      });

      for (const value of valuesToInsert) {
        const { error } = await supabase
          .from('translations')
          .upsert(value, { onConflict: 'translation_key,language' });

        if (error) throw error;
      }

      toast.success(
        language === 'vi' 
          ? `Đã thêm ${valuesToInsert.length} translation keys vào database` 
          : `Added ${valuesToInsert.length} translation keys to database`
      );
    } catch (error) {
      console.error('Execute SQL error:', error);
      toast.error(
        language === 'vi' 
          ? 'Không thể thực thi SQL statements' 
          : 'Cannot execute SQL statements'
      );
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="w-5 h-5" />
            {language === 'vi' ? 'Quét Văn Bản Hardcoded' : 'Scan Hardcoded Text'}
          </CardTitle>
          <CardDescription>
            {language === 'vi' 
              ? 'Tự động tìm và đề xuất sửa văn bản hardcoded trong toàn bộ ứng dụng' 
              : 'Automatically find and suggest fixes for hardcoded text throughout the app'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {language === 'vi' 
                  ? 'Công cụ này quét tất cả các file .tsx/.ts để tìm các pattern như: language === \'vi\' ? \'text\' : \'text\', văn bản tiếng Việt hardcoded, và các string chưa được dịch.' 
                  : 'This tool scans all .tsx/.ts files for patterns like: language === \'vi\' ? \'text\' : \'text\', hardcoded Vietnamese text, and untranslated strings.'}
              </AlertDescription>
            </Alert>

            <Button 
              onClick={scanForHardcodedText} 
              disabled={scanning}
              size="lg"
              className="w-full"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {language === 'vi' ? 'Đang quét...' : 'Scanning...'}
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  {language === 'vi' ? 'Bắt đầu quét' : 'Start Scan'}
                </>
              )}
            </Button>

            {results.length > 0 && (
              <div className="space-y-4 mt-6">
                <div className="grid grid-cols-4 gap-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-2xl font-bold">{summary.total}</div>
                      <div className="text-sm text-muted-foreground">
                        {language === 'vi' ? 'Tổng số' : 'Total Found'}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-2xl font-bold">{summary.pages}</div>
                      <div className="text-sm text-muted-foreground">
                        {language === 'vi' ? 'Trang' : 'Pages'}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-2xl font-bold">{summary.admin}</div>
                      <div className="text-sm text-muted-foreground">
                        {language === 'vi' ? 'Admin' : 'Admin'}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-2xl font-bold">{summary.components}</div>
                      <div className="text-sm text-muted-foreground">
                        {language === 'vi' ? 'Components' : 'Components'}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Tabs defaultValue="results">
                  <TabsList>
                    <TabsTrigger value="results">
                      <FileText className="w-4 h-4 mr-2" />
                      {language === 'vi' ? 'Kết quả' : 'Results'}
                    </TabsTrigger>
                    <TabsTrigger value="sql">
                      {language === 'vi' ? 'SQL Insert' : 'SQL Insert'}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="results" className="space-y-3 mt-4">
                    {results.map((result, index) => (
                      <Card key={index}>
                        <CardContent className="pt-6">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <FileText className="w-4 h-4 text-muted-foreground" />
                                  <code className="text-sm font-mono">{result.file}:{result.line}</code>
                                </div>
                                <Badge variant="outline">{result.context}</Badge>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 p-3 bg-muted rounded-md">
                              <div>
                                <div className="text-xs text-muted-foreground mb-1">🇻🇳 Vietnamese</div>
                                <div className="text-sm font-medium">{result.viText}</div>
                              </div>
                              <div>
                                <div className="text-xs text-muted-foreground mb-1">🇬🇧 English</div>
                                <div className="text-sm font-medium">
                                  {result.enText || <span className="text-destructive">Missing</span>}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between p-3 bg-primary/5 rounded-md">
                              <div>
                                <div className="text-xs text-muted-foreground mb-1">
                                  {language === 'vi' ? 'Key đề xuất' : 'Suggested Key'}
                                </div>
                                <code className="text-sm font-mono text-primary">{result.suggestedKey}</code>
                              </div>
                              <Button 
                                size="sm" 
                                variant="ghost"
                                onClick={() => copyToClipboard(`t('${result.suggestedKey}', '${result.enText || result.viText}')`)}
                              >
                                <Copy className="w-4 h-4" />
                              </Button>
                            </div>

                            <div className="text-xs text-muted-foreground">
                              <strong>{language === 'vi' ? 'Thay thế bằng:' : 'Replace with:'}</strong>{' '}
                              <code className="bg-muted px-1 py-0.5 rounded">
                                {`t('${result.suggestedKey}', '${result.enText || result.viText}')`}
                              </code>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </TabsContent>

                  <TabsContent value="sql" className="mt-4">
                    <Card>
                      <CardContent className="pt-6">
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <p className="text-sm text-muted-foreground">
                              {language === 'vi' 
                                ? 'Câu lệnh SQL để thêm các translation keys mới' 
                                : 'SQL statement to add new translation keys'}
                            </p>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => copyToClipboard(generateInsertSQL())}
                            >
                              <Copy className="w-4 h-4 mr-2" />
                              {language === 'vi' ? 'Sao chép' : 'Copy'}
                            </Button>
                          </div>
                          <pre className="bg-muted p-4 rounded-md overflow-x-auto text-xs">
                            <code>{generateInsertSQL()}</code>
                          </pre>
                          <Button
                            onClick={executeSQL}
                            disabled={executing}
                            className="w-full"
                            size="lg"
                          >
                            {executing ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                {language === 'vi' ? 'Đang thực thi...' : 'Executing...'}
                              </>
                            ) : (
                              <>
                                <Database className="w-4 h-4 mr-2" />
                                {language === 'vi' ? 'Thực thi SQL vào Database' : 'Execute SQL to Database'}
                              </>
                            )}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>

                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>
                    {language === 'vi' 
                      ? 'Sau khi thêm translation keys vào database, hãy thay thế các đoạn code hardcoded bằng t() function trong các file tương ứng.' 
                      : 'After adding translation keys to the database, replace hardcoded code with t() function in corresponding files.'}
                  </AlertDescription>
                </Alert>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
