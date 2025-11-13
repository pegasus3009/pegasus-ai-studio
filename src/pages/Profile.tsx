import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { User, Key, CreditCard, Image, Trash2, Eye, EyeOff, Crown, Gift } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";

interface ApiKey {
  id: string;
  provider: string;
  quota_used: number;
  quota_limit: number;
  is_active: boolean;
  api_key_encrypted: string;
}

interface Subscription {
  plan: string;
  status: string;
  current_period_end: string | null;
}

export default function Profile() {
  const { user } = useAuth();
  const { subscription, isPremium } = useSubscription();
  const { tDynamic } = useLanguage();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [newApiKey, setNewApiKey] = useState({ provider: '', key: '' });
  const [showKey, setShowKey] = useState<Record<string, boolean>>({});
  const [decryptedKeys, setDecryptedKeys] = useState<Record<string, string>>({});
  const [creditCode, setCreditCode] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);

  useEffect(() => {
    if (user) {
      fetchApiKeys();
    }
  }, [user]);

  const fetchApiKeys = async () => {
    const { data, error } = await supabase
      .from('user_api_keys')
      .select('*')
      .eq('user_id', user?.id);

    if (error) {
      console.error('Error fetching API keys:', error);
      return;
    }

    setApiKeys(data || []);
  };

  const handleAddApiKey = async () => {
    if (!newApiKey.provider || !newApiKey.key) {
      toast.error(tDynamic('profile', 'error_fill_fields', 'text', 'Please fill in all fields'));
      return;
    }

    try {
      // Encrypt the API key before storing
      const { data: encryptData, error: encryptError } = await supabase.functions.invoke(
        'encrypt-api-key',
        {
          body: { apiKey: newApiKey.key },
        }
      );

      if (encryptError || !encryptData?.encrypted) {
        throw new Error('Failed to encrypt API key');
      }

      const { error } = await supabase
        .from('user_api_keys')
        .insert({
          user_id: user?.id,
          provider: newApiKey.provider,
          api_key_encrypted: encryptData.encrypted,
        });

      if (error) {
        toast.error(tDynamic('profile', 'error_add_key', 'text', 'Failed to add API key'));
        console.error(error);
        return;
      }

      toast.success(tDynamic('profile', 'success_add_key', 'text', 'API key added successfully'));
      setNewApiKey({ provider: '', key: '' });
      fetchApiKeys();
    } catch (error: any) {
      console.error('Error adding API key:', error);
      toast.error(tDynamic('profile', 'error_add_key', 'text', 'Failed to add API key'));
    }
  };

  const handleDeleteApiKey = async (id: string) => {
    const { error } = await supabase
      .from('user_api_keys')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error(tDynamic('profile', 'error_delete_key', 'text', 'Failed to delete API key'));
      return;
    }

    toast.success(tDynamic('profile', 'success_delete_key', 'text', 'API key deleted'));
    fetchApiKeys();
  };

  const toggleShowKey = async (keyId: string, encryptedKey: string) => {
    // If currently showing, just hide it
    if (showKey[keyId]) {
      setShowKey({ ...showKey, [keyId]: false });
      return;
    }

    // If not in cache, decrypt it
    if (!decryptedKeys[keyId]) {
      try {
        const { data, error } = await supabase.functions.invoke('decrypt-api-key', {
          body: { encrypted: encryptedKey }
        });

        if (error || !data?.apiKey) {
          toast.error(tDynamic('profile', 'error_decrypt', 'text', 'Failed to decrypt API key'));
          return;
        }

        setDecryptedKeys({ ...decryptedKeys, [keyId]: data.apiKey });
      } catch (error) {
        console.error('Error decrypting key:', error);
        toast.error(tDynamic('profile', 'error_decrypt', 'text', 'Failed to decrypt API key'));
        return;
      }
    }

    setShowKey({ ...showKey, [keyId]: true });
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
            <TabsList className="grid w-full max-w-2xl grid-cols-4">
              <TabsTrigger value="account">
                <User className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_account', 'text', 'Account')}
              </TabsTrigger>
              <TabsTrigger value="credits">
                <Gift className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_credits', 'text', 'Credit Code')}
              </TabsTrigger>
              <TabsTrigger value="api">
                <Key className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_api', 'text', 'API Keys')}
              </TabsTrigger>
              <TabsTrigger value="subscription">
                <CreditCard className="w-4 h-4 mr-2" />
                {tDynamic('profile', 'tab_subscription', 'text', 'Subscription')}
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

            <TabsContent value="api" className="animate-fade-in">
              <Card className="p-6 space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{tDynamic('profile', 'api_title', 'text', 'API Keys')}</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    {tDynamic('profile', 'api_subtitle', 'text', 'Add your own API keys to use external AI services with your quota')}
                  </p>
                </div>

                {/* Add New API Key */}
                <div className="space-y-4 p-4 border border-border rounded-lg bg-muted/30">
                  <h3 className="font-medium">{tDynamic('profile', 'add_new_key', 'text', 'Add New API Key')}</h3>
                  
                  <div className="grid gap-4">
                    <div>
                      <Label htmlFor="provider">{tDynamic('profile', 'provider_label', 'text', 'Provider')}</Label>
                      <Input
                        id="provider"
                        placeholder={tDynamic('profile', 'provider_placeholder', 'text', 'e.g., OpenAI, Stable Diffusion')}
                        value={newApiKey.provider}
                        onChange={(e) => setNewApiKey({ ...newApiKey, provider: e.target.value })}
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="apiKey">API Key</Label>
                      <Input
                        id="apiKey"
                        type="password"
                        placeholder="sk-..."
                        value={newApiKey.key}
                        onChange={(e) => setNewApiKey({ ...newApiKey, key: e.target.value })}
                      />
                    </div>

                    <Button onClick={handleAddApiKey} className="bg-gradient-primary">
                      {tDynamic('profile', 'add_new_key', 'text', 'Add API Key')}
                    </Button>
                  </div>
                </div>

                {/* Existing API Keys */}
                <div className="space-y-3">
                  <h3 className="font-medium">{tDynamic('profile', 'your_api_keys', 'text', 'Your API Keys')}</h3>
                  
                  {apiKeys.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">
                      {tDynamic('profile', 'no_keys', 'text', 'No API keys added yet')}
                    </p>
                  ) : (
                    apiKeys.map((key) => (
                      <div
                        key={key.id}
                        className="flex items-center justify-between p-4 border border-border rounded-lg"
                      >
                        <div className="flex-1 space-y-2">
                          <p className="font-medium capitalize">{key.provider}</p>
                          <div className="flex items-center gap-2">
                            <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                              {showKey[key.id] && decryptedKeys[key.id] 
                                ? decryptedKeys[key.id] 
                                : '••••••••••••••••••••'}
                            </code>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleShowKey(key.id, key.api_key_encrypted)}
                            >
                              {showKey[key.id] ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {tDynamic('profile', 'quota_label', 'text', 'Quota')}: {key.quota_used} / {key.quota_limit}
                          </p>
                        </div>
                        
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteApiKey(key.id)}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="subscription" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">{tDynamic('profile', 'subscription_title', 'text', 'Subscription Plan')}</h2>
                
                {subscription && (
                  <div className="space-y-4">
                    <div className="p-4 border border-border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-semibold capitalize">{subscription.plan} {tDynamic('profile', 'plan_label', 'text', 'Plan')}</span>
                          {isPremium && (
                            <Crown className="w-5 h-5 text-primary" />
                          )}
                        </div>
                        <Badge variant={subscription.status === 'active' ? 'default' : 'secondary'}>
                          {subscription.status}
                        </Badge>
                      </div>
                      
                      {subscription.plan === 'free' ? (
                        <p className="text-sm text-muted-foreground">
                          {tDynamic('profile', 'upgrade_message', 'text', 'Upgrade to remove ads and unlock unlimited AI')}
                        </p>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {tDynamic('profile', 'premium_thanks', 'text', 'Thank you for being a Premium member! 🎉')}
                        </p>
                      )}
                    </div>

                    {subscription.plan === 'free' && (
                      <div className="space-y-3">
                        <Link to="/pricing">
                          <Button size="lg" className="w-full bg-gradient-primary hover:opacity-90">
                            <Crown className="w-5 h-5 mr-2" />
                            {tDynamic('profile', 'view_comparison', 'text', 'View plan comparison')}
                          </Button>
                        </Link>
                        <Link to="/premium">
                          <Button size="lg" variant="outline" className="w-full">
                            {tDynamic('profile', 'upgrade_now', 'text', 'Upgrade to Premium now')}
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
