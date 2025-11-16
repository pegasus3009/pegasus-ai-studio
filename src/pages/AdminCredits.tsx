import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Search, Plus, Minus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface UserCredit {
  user_id: string;
  email: string;
  full_name: string | null;
  extra_quota: number;
  images_processed: number;
  usage_date: string;
}

export default function AdminCredits() {
  const { loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [users, setUsers] = useState<UserCredit[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserCredit | null>(null);
  const [creditAmount, setCreditAmount] = useState('');

  useEffect(() => {
    if (!adminLoading) {
      fetchUsers();
    }
  }, [adminLoading]);

  const fetchUsers = async () => {
    try {
      const { data: usageData, error: usageError } = await supabase
        .from('daily_usage')
        .select('*')
        .eq('usage_date', new Date().toISOString().split('T')[0])
        .order('extra_quota', { ascending: false });

      if (usageError) throw usageError;

      // Get unique user_ids
      const userIds = usageData?.map(u => u.user_id) || [];
      
      if (userIds.length === 0) {
        setUsers([]);
        setLoading(false);
        return;
      }

      // Fetch user profiles
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);

      if (profileError) console.error('Profile error:', profileError);

      // Combine data - we'll get emails from user_metadata if available
      const combined: UserCredit[] = usageData?.map(usage => {
        const profile = profiles?.find(p => p.id === usage.user_id);
        return {
          user_id: usage.user_id,
          email: usage.user_id.substring(0, 8) + '...', // Just show partial ID for now
          full_name: profile?.full_name || null,
          extra_quota: usage.extra_quota || 0,
          images_processed: usage.images_processed || 0,
          usage_date: usage.usage_date,
        };
      }) || [];

      setUsers(combined);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error(t('admin.error_occurred', 'Unable to load user list'));
    } finally {
      setLoading(false);
    }
  };

  const handleAdjustCredit = async (userId: string, amount: number) => {
    try {
      // Get current extra_quota
      const { data: currentData, error: fetchError } = await supabase
        .from('daily_usage')
        .select('extra_quota')
        .eq('user_id', userId)
        .eq('usage_date', new Date().toISOString().split('T')[0])
        .single();

      if (fetchError) throw fetchError;

      const newQuota = (currentData.extra_quota || 0) + amount;

      const { error: updateError } = await supabase
        .from('daily_usage')
        .update({ 
          extra_quota: newQuota,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('usage_date', new Date().toISOString().split('T')[0]);

      if (updateError) throw updateError;

      const action = amount > 0 ? t('admin.credits_added', 'added') : t('admin.credits_deducted', 'deducted');
      toast.success(t('admin.credits_adjusted', '{action} {amount} credits')
        .replace('{action}', action)
        .replace('{amount}', Math.abs(amount).toString()));
      fetchUsers();
      setSelectedUser(null);
      setCreditAmount('');
    } catch (error) {
      console.error('Error adjusting credit:', error);
      toast.error(t('admin.error_occurred', 'Unable to update credit'));
    }
  };

  const filteredUsers = users.filter(user => 
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (adminLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>{t('admin.loading', 'Loading...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2">{t('admin.credits_management', 'Credits Management')}</h1>
            <p className="text-muted-foreground">{t('admin.manage_credits', 'Manage credits')}</p>
          </div>

          <Card className="p-6 mb-6">
            <div className="flex gap-4 items-center">
              <div className="flex-1">
                <Label htmlFor="search">{t('admin.search_user', 'Search User')}</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="search"
                    placeholder={t('admin.search_placeholder', 'Search email or name...')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Button onClick={fetchUsers} variant="outline">
                <RefreshCw className="w-4 h-4 mr-2" />
                {t('common.filter', 'Refresh')}
              </Button>
            </div>
          </Card>

          <div className="grid gap-4">
            {filteredUsers.map((user) => (
              <Card key={user.user_id} className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium">{user.full_name || 'Chưa có tên'}</p>
                      <Badge variant="outline">{user.email}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <span className="mr-4">Credit: {user.extra_quota}</span>
                      <span>{t('admin.used_credits', 'Used')}: {user.images_processed}</span>
                    </div>
                  </div>

                  {selectedUser?.user_id === user.user_id ? (
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        placeholder={t('admin.credit_amount', 'Credit Amount')}
                        value={creditAmount}
                        onChange={(e) => setCreditAmount(e.target.value)}
                        className="w-32"
                      />
                      <Button
                        size="sm"
                        onClick={() => handleAdjustCredit(user.user_id, parseInt(creditAmount))}
                        disabled={!creditAmount || parseInt(creditAmount) === 0}
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        {t('admin.add_credits', 'Add')}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleAdjustCredit(user.user_id, -parseInt(creditAmount))}
                        disabled={!creditAmount || parseInt(creditAmount) === 0}
                      >
                        <Minus className="w-4 h-4 mr-1" />
                        {t('admin.deduct_credits', 'Deduct')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSelectedUser(null);
                          setCreditAmount('');
                        }}
                      >
                        {t('admin.cancel', 'Cancel')}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedUser(user)}
                    >
                      {t('admin.adjust_credits', 'Adjust Credits')}
                    </Button>
                  )}
                </div>
              </Card>
            ))}

            {filteredUsers.length === 0 && (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">Không tìm thấy người dùng</p>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
