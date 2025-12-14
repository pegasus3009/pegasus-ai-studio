import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useCredits } from "@/hooks/useCredits";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { User, Gift, BarChart3, Bot, Trophy } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { DailyLoginBonus } from "@/components/DailyLoginBonus";
import { AchievementShowcase } from "@/components/AchievementShowcase";

interface FeatureUsage {
  feature_name: string;
  usage_count: number;
  last_used_at: string;
}

interface AIConfig {
  pronouns: string | null;
  custom_pronouns: string;
}

const PRONOUN_OPTIONS = [
  { value: 'bạn', label: 'Bạn' },
  { value: 'ông', label: 'Ông' },
  { value: 'bà', label: 'Bà' },
  { value: 'anh', label: 'Anh' },
  { value: 'chị', label: 'Chị' },
  { value: 'sếp', label: 'Sếp' },
  { value: 'custom', label: 'Tự định nghĩa' },
];

const FEATURE_LABELS: Record<string, string> = {
  'studio': '🎨 Studio',
  'trends': '🔥 Trends',
  'restoration': '🖼️ Restoration',
  'creative-styles': '✨ Creative Styles',
  'fun-map': '🗺️ Fun Map',
  'couple-photo': '💑 Couple Photo',
  'manga-creator': '📚 Manga Creator',
  'background-removal': '🔲 Background Removal',
  'image-to-prompt': '📝 Image to Prompt',
};

export default function Profile() {
  const { user } = useAuth();
  const { refetch: refetchCredits } = useCredits();
  const { tDynamic, language } = useLanguage();
  const [creditCode, setCreditCode] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [featureUsage, setFeatureUsage] = useState<FeatureUsage[]>([]);
  const [loadingUsage, setLoadingUsage] = useState(true);
  const [aiConfig, setAiConfig] = useState<AIConfig>({ pronouns: 'bạn', custom_pronouns: '' });
  const [savingPronouns, setSavingPronouns] = useState(false);

  useEffect(() => {
    if (user) {
      loadFeatureUsage();
      loadAIConfig();
    }
  }, [user]);

  const loadFeatureUsage = async () => {
    try {
      const { data, error } = await supabase
        .from('user_feature_usage')
        .select('feature_name, usage_count, last_used_at')
        .eq('user_id', user?.id)
        .order('usage_count', { ascending: false });

      if (error) throw error;
      setFeatureUsage(data || []);
    } catch (error) {
      console.error('Error loading feature usage:', error);
    } finally {
      setLoadingUsage(false);
    }
  };

  const loadAIConfig = async () => {
    try {
      const { data, error } = await supabase
        .from('ai_assistant_config')
        .select('pronouns')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (error) throw error;
      if (data?.pronouns) {
        const isPreset = PRONOUN_OPTIONS.some(opt => opt.value === data.pronouns && opt.value !== 'custom');
        if (isPreset) {
          setAiConfig({ pronouns: data.pronouns, custom_pronouns: '' });
        } else {
          setAiConfig({ pronouns: 'custom', custom_pronouns: data.pronouns });
        }
      }
    } catch (error) {
      console.error('Error loading AI config:', error);
    }
  };

  const handleSavePronouns = async () => {
    if (!user) return;
    setSavingPronouns(true);
    try {
      const pronounValue = aiConfig.pronouns === 'custom' ? aiConfig.custom_pronouns : aiConfig.pronouns;
      
      const { error } = await supabase
        .from('ai_assistant_config')
        .upsert({
          user_id: user.id,
          pronouns: pronounValue,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (error) throw error;
      toast.success('Đã lưu cách xưng hô!');
    } catch (error) {
      console.error('Error saving pronouns:', error);
      toast.error('Không thể lưu cách xưng hô');
    } finally {
      setSavingPronouns(false);
    }
  };

  const handleRedeemCode = async () => {
    if (!creditCode.trim()) {
      toast.error(tDynamic('profile', 'error_enter_code', 'text', 'Please enter credit code'));
      return;
    }

    setRedeemingCode(true);
    try {
      const { data, error } = await supabase.rpc('redeem_credit_code', {
        p_code: creditCode.trim().toUpperCase()
      });

      if (error) throw error;

      const result = data as { success: boolean; message: string; credit_amount?: number };
      
      if (result.success) {
        toast.success(result.message);
        setCreditCode('');
        refetchCredits();
      } else {
        toast.error(result.message);
      }
    } catch (error: any) {
      console.error('Error redeeming code:', error);
      toast.error(tDynamic('profile', 'error_redeem_failed', 'text', 'Unable to redeem credit code'));
    } finally {
      setRedeemingCode(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const totalUsage = featureUsage.reduce((sum, f) => sum + f.usage_count, 0);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-4xl">
          <div className="mb-8 animate-slide-up">
            <h1 className="text-4xl font-bold mb-2">{tDynamic('profile', 'page_title', 'text', 'Profile Settings')}</h1>
            <p className="text-muted-foreground">{tDynamic('profile', 'page_subtitle', 'text', 'Manage your account and API configurations')}</p>
          </div>

          <Tabs defaultValue="account" className="space-y-6">
            <TabsList className="grid w-full max-w-3xl grid-cols-5">
              <TabsTrigger value="account">
                <User className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_account', 'text', 'Account')}
              </TabsTrigger>
              <TabsTrigger value="achievements">
                <Trophy className="w-4 h-4 mr-2" />
                {language === 'vi' ? 'Thành tích' : 'Achievements'}
              </TabsTrigger>
              <TabsTrigger value="ai-settings">
                <Bot className="w-4 h-4 mr-2" />
                AI
              </TabsTrigger>
              <TabsTrigger value="usage">
                <BarChart3 className="w-4 h-4 mr-2" />
                {language === 'vi' ? 'Thống kê' : 'Stats'}
              </TabsTrigger>
              <TabsTrigger value="credits">
                <Gift className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_credits', 'text', 'Credits')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="account" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">{tDynamic('profile', 'account_title', 'text', 'Account Information')}</h2>
                
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    {user?.user_metadata?.avatar_url && (
                      <img
                        src={user.user_metadata.avatar_url}
                        alt="Avatar"
                        className="w-16 h-16 rounded-full"
                      />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{user?.user_metadata?.full_name || 'User'}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">{user?.email}</p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border">
                    <p className="text-sm text-muted-foreground">
                      {tDynamic('profile', 'signed_in_google', 'text', 'Signed in with Google')}
                    </p>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="achievements" className="animate-fade-in space-y-6">
              <DailyLoginBonus onClaim={refetchCredits} />
              <AchievementShowcase editable={true} />
            </TabsContent>

            <TabsContent value="ai-settings" className="animate-fade-in">
              <Card className="p-6 space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">AI gọi bạn là gì?</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Chọn cách bạn muốn trợ lý AI gọi bạn (ví dụ: "Chào Anh!", "Sếp cần gì ạ?")
                  </p>
                </div>

                <div className="space-y-4 p-4 border border-border rounded-lg bg-muted/30">
                  <div className="space-y-2">
                    <Label>Xưng hô</Label>
                    <Select
                      value={aiConfig.pronouns || 'bạn'}
                      onValueChange={(value) => setAiConfig(prev => ({ ...prev, pronouns: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn cách xưng hô" />
                      </SelectTrigger>
                      <SelectContent>
                        {PRONOUN_OPTIONS.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {aiConfig.pronouns === 'custom' && (
                    <div className="space-y-2">
                      <Label>Nhập cách xưng hô của bạn</Label>
                      <Input
                        placeholder="Ví dụ: Boss, Cậu, Em..."
                        value={aiConfig.custom_pronouns}
                        onChange={(e) => setAiConfig(prev => ({ ...prev, custom_pronouns: e.target.value }))}
                      />
                    </div>
                  )}

                  <Button 
                    onClick={handleSavePronouns}
                    disabled={savingPronouns || (aiConfig.pronouns === 'custom' && !aiConfig.custom_pronouns.trim())}
                    className="w-full"
                  >
                    {savingPronouns ? 'Đang lưu...' : 'Lưu cách xưng hô'}
                  </Button>
                </div>

                <div className="text-sm text-muted-foreground">
                  <p>💡 Ví dụ: AI sẽ nói "Chào Sếp!" thay vì "Chào bạn!" nếu bạn chọn "Sếp".</p>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="usage" className="animate-fade-in">
              <Card className="p-6 space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">Thống kê sử dụng tính năng</h2>
                  <p className="text-sm text-muted-foreground">
                    Xem các tính năng bạn đã sử dụng trên nền tảng
                  </p>
                </div>

                {loadingUsage ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                  </div>
                ) : featureUsage.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Chưa có dữ liệu sử dụng</p>
                    <p className="text-sm">Hãy khám phá các tính năng của chúng tôi!</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <Card className="p-4 bg-primary/10 border-primary/20">
                        <p className="text-sm text-muted-foreground">Tổng lượt sử dụng</p>
                        <p className="text-3xl font-bold text-primary">{totalUsage}</p>
                      </Card>
                      <Card className="p-4 bg-secondary/50">
                        <p className="text-sm text-muted-foreground">Số tính năng đã dùng</p>
                        <p className="text-3xl font-bold">{featureUsage.length}</p>
                      </Card>
                    </div>

                    <div className="space-y-3">
                      <h3 className="font-medium">Chi tiết sử dụng</h3>
                      {featureUsage.map((feature) => (
                        <div 
                          key={feature.feature_name}
                          className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-lg">
                              {FEATURE_LABELS[feature.feature_name] || feature.feature_name}
                            </span>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">{feature.usage_count} lần</p>
                            <p className="text-xs text-muted-foreground">
                              Lần cuối: {formatDate(feature.last_used_at)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="credits" className="animate-fade-in">
              <Card className="p-6 space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{tDynamic('profile', 'credit_title', 'text', 'Enter Credit Code')}</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    {tDynamic('profile', 'credit_subtitle', 'text', 'Enter credit code to receive additional image processing quota')}
                  </p>
                </div>

                <div className="space-y-4 p-4 border border-border rounded-lg bg-muted/30">
                  <div>
                    <Label htmlFor="creditCode">{tDynamic('profile', 'credit_code_label', 'text', 'Credit Code')}</Label>
                    <Input
                      id="creditCode"
                      placeholder={tDynamic('profile', 'credit_code_placeholder', 'text', 'XXXX-XXXX-XXXX')}
                      value={creditCode}
                      onChange={(e) => setCreditCode(e.target.value.toUpperCase())}
                      className="font-mono"
                    />
                  </div>

                  <Button 
                    onClick={handleRedeemCode} 
                    className="w-full bg-gradient-primary"
                    disabled={redeemingCode || !creditCode.trim()}
                  >
                    {redeemingCode ? tDynamic('profile', 'redeeming', 'text', 'Processing...') : tDynamic('profile', 'redeem_button', 'text', 'Redeem Code')}
                  </Button>
                </div>

                <div className="text-sm text-muted-foreground space-y-2">
                  <p>💡 <strong>{tDynamic('profile', 'note_title', 'text', 'Note:')}</strong></p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>{tDynamic('profile', 'note_once', 'text', 'Each code can only be used once')}</li>
                    <li>{tDynamic('profile', 'note_quota', 'text', 'Credits are added to your daily quota')}</li>
                    <li>{tDynamic('profile', 'note_expiry', 'text', 'Check expiration date on credit code')}</li>
                  </ul>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}