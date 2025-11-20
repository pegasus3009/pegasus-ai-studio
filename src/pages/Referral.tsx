import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCustomDomain } from "@/hooks/useCustomDomain";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { Copy, Users, Gift, CheckCircle2, Share2, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { 
  Facebook, 
  Twitter, 
  Send as Telegram,
  MessageSquare as WhatsApp 
} from "lucide-react";

interface Referral {
  id: string;
  referred_user_id: string;
  status: string;
  bonus_granted: boolean;
  referral_bonus_granted: number;
  topup_bonus_granted: number;
  created_at: string;
  profiles?: {
    full_name: string | null;
  };
}

export default function Referral() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { domain } = useCustomDomain();
  const { t } = useLanguage();
  const [referralCode, setReferralCode] = useState<string>("");
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalBonus, setTotalBonus] = useState(0);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchReferralData();
  }, [user, navigate]);

  const fetchReferralData = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Fetch user's referral code
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("referral_code")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;
      setReferralCode(profile.referral_code || "");

      // Fetch referrals made by this user
      const { data: referralData, error: referralError } = await supabase
        .from("referrals")
        .select(`
          *,
          profiles!referrals_referred_user_id_fkey(full_name)
        `)
        .eq("referrer_id", user.id)
        .order("created_at", { ascending: false });

      if (referralError) throw referralError;
      setReferrals(referralData || []);
      
      // Calculate total bonus: signup bonuses + topup bonuses
      const totalSignupBonus = (referralData || []).reduce((sum, r) => sum + (r.referral_bonus_granted || 0), 0);
      const totalTopupBonus = (referralData || []).reduce((sum, r) => sum + (r.topup_bonus_granted || 0), 0);
      setTotalBonus(totalSignupBonus + totalTopupBonus);
    } catch (error) {
      console.error("Error fetching referral data:", error);
      toast.error(t('referral.toast.error_loading', 'Không thể tải dữ liệu giới thiệu'));
    } finally {
      setLoading(false);
    }
  };

  const copyReferralLink = () => {
    const referralLink = `${domain}/auth?ref=${referralCode}`;
    navigator.clipboard.writeText(referralLink);
    toast.success(t('referral.toast.link_copied', 'Đã copy link giới thiệu!'));
  };

  const copyReferralCode = () => {
    navigator.clipboard.writeText(referralCode);
    toast.success(t('referral.toast.code_copied', 'Đã copy mã giới thiệu!'));
  };

  const shareReferral = async () => {
    const referralLink = `${domain}/auth?ref=${referralCode}`;
    const shareText = t('referral.share.text', 'Tham gia Pegasus AI và nhận ngay 20 credits miễn phí! Sử dụng mã giới thiệu của tôi: {code}').replace('{code}', referralCode);

    if (navigator.share) {
      try {
        await navigator.share({
          title: t('referral.share.title', 'Giới thiệu Pegasus AI'),
          text: shareText,
          url: referralLink,
        });
      } catch (error) {
        console.error("Error sharing:", error);
      }
    } else {
      copyReferralLink();
    }
  };

  const shareToFacebook = () => {
    const referralLink = `${domain}/auth?ref=${referralCode}`;
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralLink)}`;
    window.open(url, '_blank', 'width=600,height=400');
  };

  const shareToTwitter = () => {
    const referralLink = `${domain}/auth?ref=${referralCode}`;
    const text = t('referral.share.twitter_text', '🎨 Tham gia Pegasus AI - Công cụ chỉnh sửa ảnh AI mạnh mẽ!\n\n✨ Nhận ngay 20 credits miễn phí khi đăng ký\n🎁 Sử dụng mã: {code}\n\n').replace('{code}', referralCode);
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(referralLink)}`;
    window.open(url, '_blank', 'width=600,height=400');
  };

  const shareToTelegram = () => {
    const referralLink = `${domain}/auth?ref=${referralCode}`;
    const text = t('referral.share.telegram_text', '🎨 Tham gia Pegasus AI và nhận ngay 20 credits miễn phí!\n\nSử dụng mã giới thiệu: {code}').replace('{code}', referralCode);
    const url = `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'width=600,height=400');
  };

  const shareToWhatsApp = () => {
    const referralLink = `${domain}/auth?ref=${referralCode}`;
    const text = t('referral.share.whatsapp_text', '🎨 *Pegasus AI - Chỉnh sửa ảnh bằng AI*\n\n✨ Nhận ngay *20 credits miễn phí* khi đăng ký!\n\n🎁 Mã giới thiệu: *{code}*\n\n').replace('{code}', referralCode) + referralLink;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'width=600,height=400');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <PageBreadcrumb />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center">{t('referral.loading', 'Đang tải...')}</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <main className="container mx-auto px-4 pt-10 pb-12 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">{t('referral.title', 'Giới thiệu bạn bè')}</h1>
          <p className="text-muted-foreground">{t('referral.subtitle', 'Mời bạn bè và nhận 20 credits + 20% mỗi khi họ nạp tiền!')}</p>
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <Users className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">{t('referral.stats.invited', 'Bạn bè đã mời')}</h3>
            </div>
            <p className="text-3xl font-bold">{referrals.length}</p>
            <p className="text-sm text-muted-foreground mt-1">{t('referral.stats.total_invites', 'Tổng số lời mời')}</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <h3 className="font-semibold">{t('referral.stats.successful', 'Thành công')}</h3>
            </div>
            <p className="text-3xl font-bold">
              {referrals.filter(r => r.status === "completed").length}
            </p>
            <p className="text-sm text-muted-foreground mt-1">{t('referral.stats.confirmed', 'Đã đăng ký và xác nhận')}</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <Gift className="h-5 w-5 text-yellow-500" />
              <h3 className="font-semibold">{t('referral.stats.total_bonus', 'Tổng thưởng')}</h3>
            </div>
            <p className="text-3xl font-bold">{totalBonus}</p>
            <p className="text-sm text-muted-foreground mt-1">{t('referral.stats.credits_received', 'Credits đã nhận thưởng')}</p>
          </Card>
        </div>

        {/* Referral Code Card */}
        <Card className="p-6 mb-8 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <h2 className="text-2xl font-bold mb-4">{t('referral.code.title', 'Mã giới thiệu của bạn')}</h2>
          
          {/* Preview Card */}
          <div className="mb-6 p-4 bg-background rounded-lg border shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-16 h-16 bg-gradient-primary rounded flex items-center justify-center">
                <Gift className="h-8 w-8 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm mb-1">{t('referral.preview.title', 'Pegasus AI - Biến đổi ảnh bằng phép màu AI 🎨')}</h3>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {t('referral.preview.description', '✨ Chỉnh sửa ảnh chuyên nghiệp bằng AI • Phục hồi ảnh cũ • Áp dụng hiệu ứng xu hướng • Nhận ngay 20 credits MIỄN PHÍ khi đăng ký!')}
                </p>
                <p className="text-xs text-primary mt-1 font-medium">
                  {domain}/auth?ref={referralCode}
                </p>
              </div>
            </div>
            <div className="mt-2 text-xs text-muted-foreground text-center">
              {t('referral.code.preview_hint', '👆 Link preview khi share lên mạng xã hội')}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">{t('referral.code.label', 'Mã giới thiệu')}</label>
              <div className="flex gap-2">
                <Input
                  value={referralCode}
                  readOnly
                  className="text-xl font-mono font-bold text-center"
                />
                <Button onClick={copyReferralCode} variant="outline" size="icon">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div>
              <label className="text-sm text-muted-foreground mb-2 block">{t('referral.code.link_label', 'Link giới thiệu')}</label>
              <div className="flex gap-2 mb-3">
                <Input
                  value={`${domain}/auth?ref=${referralCode}`}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button onClick={copyReferralLink} variant="outline" size="icon">
                  <Copy className="h-4 w-4" />
                </Button>
                <Button onClick={shareReferral} size="icon">
                  <Share2 className="h-4 w-4" />
                </Button>
              </div>

              {/* Social Media Share Buttons */}
              <div className="space-y-2">
                <label className="text-sm font-semibold block">{t('referral.share.quick_title', '🚀 Chia sẻ nhanh lên mạng xã hội')}</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Button
                    onClick={shareToFacebook}
                    variant="outline"
                    className="w-full gap-2 hover:bg-blue-500/10 hover:text-blue-500 hover:border-blue-500 transition-all"
                  >
                    <Facebook className="h-4 w-4" />
                    <span className="font-medium">Facebook</span>
                  </Button>
                  
                  <Button
                    onClick={shareToTwitter}
                    variant="outline"
                    className="w-full gap-2 hover:bg-sky-500/10 hover:text-sky-500 hover:border-sky-500 transition-all"
                  >
                    <Twitter className="h-4 w-4" />
                    <span className="font-medium">Twitter</span>
                  </Button>
                  
                  <Button
                    onClick={shareToTelegram}
                    variant="outline"
                    className="w-full gap-2 hover:bg-blue-400/10 hover:text-blue-400 hover:border-blue-400 transition-all"
                  >
                    <Telegram className="h-4 w-4" />
                    <span className="font-medium">Telegram</span>
                  </Button>
                  
                  <Button
                    onClick={shareToWhatsApp}
                    variant="outline"
                    className="w-full gap-2 hover:bg-green-500/10 hover:text-green-500 hover:border-green-500 transition-all"
                  >
                    <WhatsApp className="h-4 w-4" />
                    <span className="font-medium">WhatsApp</span>
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground text-center mt-2">
                  {t('referral.share.tip', '💡 Mỗi nền tảng có message tối ưu riêng để thu hút bạn bè!')}
                </p>
              </div>
            </div>

            <div className="bg-background/50 p-4 rounded-lg">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <Gift className="h-4 w-4 text-primary" />
                {t('referral.how_it_works.title', 'Cách hoạt động')}
              </h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">1.</span>
                  <span>{t('referral.how_it_works.step1', 'Chia sẻ mã hoặc link giới thiệu với bạn bè qua mạng xã hội')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">2.</span>
                  <span>{t('referral.how_it_works.step2', 'Bạn bè đăng ký bằng mã của bạn và nhận ngay 10 credits miễn phí')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">3.</span>
                  <span>{t('referral.how_it_works.step3', 'Bạn cũng nhận 20 credits thưởng cho mỗi người đăng ký thành công')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">4.</span>
                  <span>{t('referral.how_it_works.step4', 'Khi bạn bè nạp tiền, bạn nhận thêm 20% số credits họ mua')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">💡</span>
                  <span>{t('referral.how_it_works.tip', 'Mẹo: Share lên nhiều nền tảng để tăng cơ hội nhận thưởng!')}</span>
                </li>
              </ul>
            </div>
          </div>
        </Card>

        {/* Referrals List */}
        {referrals.length > 0 && (
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">{t('referral.list.title', 'Danh sách bạn bè đã mời')}</h2>
            <div className="space-y-3">
              {referrals.map((referral) => (
                <div
                  key={referral.id}
                  className="flex items-center justify-between p-4 bg-muted rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="font-semibold">
                        {referral.profiles?.full_name || t('referral.list.new_user', 'Người dùng mới')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(referral.created_at).toLocaleDateString("vi-VN")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="space-y-1">
                      {referral.status === "completed" && (
                        <>
                          <Badge
                            variant="default"
                            className="bg-green-500/10 text-green-500 mb-1"
                          >
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            {t('referral.list.signup_bonus', '+{credits} credits đăng ký').replace('{credits}', String(referral.referral_bonus_granted || 20))}
                          </Badge>
                          {referral.topup_bonus_granted > 0 && (
                            <Badge
                              variant="default"
                              className="bg-primary/10 text-primary block"
                            >
                              <Gift className="h-3 w-3 mr-1" />
                              {t('referral.list.purchase_bonus', '+{credits} credits từ nạp tiền').replace('{credits}', String(referral.topup_bonus_granted))}
                            </Badge>
                          )}
                        </>
                      )}
                      {referral.status !== "completed" && (
                        <Badge variant="secondary">
                          {t('referral.list.pending', 'Đang chờ')}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {referrals.length === 0 && (
          <Card className="p-12 text-center">
            <Users className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold mb-2">{t('referral.empty.title', 'Chưa có lời mời nào')}</h3>
            <p className="text-muted-foreground mb-6">
              {t('referral.empty.description', 'Bắt đầu mời bạn bè và nhận thưởng ngay hôm nay!')}
            </p>
            <Button onClick={shareReferral}>
              <Share2 className="mr-2 h-4 w-4" />
              {t('referral.empty.share_button', 'Chia sẻ ngay')}
            </Button>
          </Card>
        )}
      </main>
    </div>
  );
}
