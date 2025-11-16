import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { useCredits } from "@/hooks/useCredits";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { User, Crown, Gift } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";

interface Subscription {
  plan: string;
  status: string;
  current_period_end: string | null;
}

export default function Profile() {
  const { user } = useAuth();
  const { subscription, isPremium } = useSubscription();
  const { refetch: refetchCredits } = useCredits();
  const { tDynamic } = useLanguage();
  const [creditCode, setCreditCode] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);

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
        // Refresh credit balance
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

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-4xl">
          <div className="mb-8 animate-slide-up">
            <h1 className="text-4xl font-bold mb-2">{tDynamic('profile', 'page_title', 'text', 'Profile Settings')}</h1>
            <p className="text-muted-foreground">{tDynamic('profile', 'page_subtitle', 'text', 'Manage your account and API configurations')}</p>
          </div>

          <Tabs defaultValue="account" className="space-y-6">
            <TabsList className="grid w-full max-w-2xl grid-cols-2">
              <TabsTrigger value="account">
                <User className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_account', 'text', 'Account')}
              </TabsTrigger>
              <TabsTrigger value="credits">
                <Gift className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_credits', 'text', 'Credit Code')}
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
                        {isPremium && (
                          <Badge className="bg-gradient-primary text-xs">
                            <Crown className="w-3 h-3 mr-1" />
                            Premium
                          </Badge>
                        )}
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
