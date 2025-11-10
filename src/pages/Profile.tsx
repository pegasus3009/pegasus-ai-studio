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

interface ApiKey {
  id: string;
  provider: string;
  quota_used: number;
  quota_limit: number;
  is_active: boolean;
}

interface Subscription {
  plan: string;
  status: string;
  current_period_end: string | null;
}

export default function Profile() {
  const { user } = useAuth();
  const { subscription, isPremium } = useSubscription();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [newApiKey, setNewApiKey] = useState({ provider: '', key: '' });
  const [showKey, setShowKey] = useState<Record<string, boolean>>({});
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
      toast.error('Please fill in all fields');
      return;
    }

    const { error } = await supabase
      .from('user_api_keys')
      .insert({
        user_id: user?.id,
        provider: newApiKey.provider,
        api_key_encrypted: newApiKey.key, // In production, encrypt this!
      });

    if (error) {
      toast.error('Failed to add API key');
      console.error(error);
      return;
    }

    toast.success('API key added successfully');
    setNewApiKey({ provider: '', key: '' });
    fetchApiKeys();
  };

  const handleDeleteApiKey = async (id: string) => {
    const { error } = await supabase
      .from('user_api_keys')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Failed to delete API key');
      return;
    }

    toast.success('API key deleted');
    fetchApiKeys();
  };

  const handleRedeemCode = async () => {
    if (!creditCode.trim()) {
      toast.error('Vui lòng nhập mã credit');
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
      toast.error('Không thể sử dụng mã credit');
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
            <h1 className="text-4xl font-bold mb-2">Profile Settings</h1>
            <p className="text-muted-foreground">Manage your account and API configurations</p>
          </div>

            <Tabs defaultValue="account" className="space-y-6">
            <TabsList className="grid w-full max-w-2xl grid-cols-4">
              <TabsTrigger value="account">
                <User className="w-4 h-4 mr-2" />
                Account
              </TabsTrigger>
              <TabsTrigger value="credits">
                <Gift className="w-4 h-4 mr-2" />
                Credit Code
              </TabsTrigger>
              <TabsTrigger value="api">
                <Key className="w-4 h-4 mr-2" />
                API Keys
              </TabsTrigger>
              <TabsTrigger value="subscription">
                <CreditCard className="w-4 h-4 mr-2" />
                Subscription
              </TabsTrigger>
            </TabsList>

            <TabsContent value="account" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">Account Information</h2>
                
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
                      Signed in with Google
                    </p>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="credits" className="animate-fade-in">
              <Card className="p-6 space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">Nhập mã Credit</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Nhập mã credit để nhận thêm quota xử lý ảnh
                  </p>
                </div>

                <div className="space-y-4 p-4 border border-border rounded-lg bg-muted/30">
                  <div>
                    <Label htmlFor="creditCode">Mã Credit</Label>
                    <Input
                      id="creditCode"
                      placeholder="XXXX-XXXX-XXXX"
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
                    {redeemingCode ? 'Đang xử lý...' : 'Sử dụng mã'}
                  </Button>
                </div>

                <div className="text-sm text-muted-foreground space-y-2">
                  <p>💡 <strong>Lưu ý:</strong></p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>Mỗi mã chỉ có thể sử dụng một lần</li>
                    <li>Credit được thêm vào quota hàng ngày của bạn</li>
                    <li>Kiểm tra hạn sử dụng trên mã credit</li>
                  </ul>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="api" className="animate-fade-in">
              <Card className="p-6 space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">API Keys</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Add your own API keys to use external AI services with your quota
                  </p>
                </div>

                {/* Add New API Key */}
                <div className="space-y-4 p-4 border border-border rounded-lg bg-muted/30">
                  <h3 className="font-medium">Add New API Key</h3>
                  
                  <div className="grid gap-4">
                    <div>
                      <Label htmlFor="provider">Provider</Label>
                      <Input
                        id="provider"
                        placeholder="e.g., OpenAI, Stable Diffusion"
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
                      Add API Key
                    </Button>
                  </div>
                </div>

                {/* Existing API Keys */}
                <div className="space-y-3">
                  <h3 className="font-medium">Your API Keys</h3>
                  
                  {apiKeys.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">
                      No API keys added yet
                    </p>
                  ) : (
                    apiKeys.map((key) => (
                      <div
                        key={key.id}
                        className="flex items-center justify-between p-4 border border-border rounded-lg"
                      >
                        <div className="flex-1">
                          <p className="font-medium capitalize">{key.provider}</p>
                          <p className="text-sm text-muted-foreground">
                            Quota: {key.quota_used} / {key.quota_limit}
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
                <h2 className="text-xl font-semibold mb-4">Subscription Plan</h2>
                
                {subscription && (
                  <div className="space-y-4">
                    <div className="p-4 border border-border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-semibold capitalize">{subscription.plan} Plan</span>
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
                          Nâng cấp để bỏ quảng cáo và mở khóa AI không giới hạn
                        </p>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Cảm ơn bạn đã là thành viên Premium! 🎉
                        </p>
                      )}
                    </div>

                    {subscription.plan === 'free' && (
                      <div className="space-y-3">
                        <Link to="/pricing">
                          <Button size="lg" className="w-full bg-gradient-primary hover:opacity-90">
                            <Crown className="w-5 h-5 mr-2" />
                            Xem so sánh gói dịch vụ
                          </Button>
                        </Link>
                        <Link to="/premium">
                          <Button size="lg" variant="outline" className="w-full">
                            Nâng cấp Premium ngay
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
