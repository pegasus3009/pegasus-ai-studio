import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Coins, Plus, Minus, Search } from "lucide-react";

interface UserCredit {
  user_id: string;
  total_credits: number;
  used_credits: number;
  available_credits: number;
  email: string;
  full_name: string | null;
}

export default function AdminCreditsManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [users, setUsers] = useState<UserCredit[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [creditAmount, setCreditAmount] = useState<number>(0);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate("/");
    } else if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin, adminLoading, navigate]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data: creditsData } = await supabase
        .from('user_credits')
        .select('*');

      const { data: profilesData } = await supabase
        .rpc('get_user_emails');

      const usersWithCredits = creditsData?.map(credit => {
        const profile = profilesData?.find((p: any) => p.user_id === credit.user_id);
        return {
          user_id: credit.user_id,
          total_credits: credit.total_credits,
          used_credits: credit.used_credits,
          available_credits: credit.total_credits - credit.used_credits,
          email: profile?.email || 'Unknown',
          full_name: null
        };
      }) || [];

      setUsers(usersWithCredits);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error(t('admin.error_occurred', 'Unable to load users'));
    }
    setLoading(false);
  };

  const handleAdjustCredit = async (userId: string, amount: number) => {
    try {
      if (amount > 0) {
        const { error } = await supabase.rpc('add_credits', {
          _user_id: userId,
          _amount: amount,
          _transaction_type: 'admin_adjustment',
          _description: `Admin adjustment: +${amount} credits`
        });
        
        if (error) {
          console.error('Error adding credits:', error);
          toast.error(`Lỗi thêm credits: ${error.message}`);
          return;
        }
      } else if (amount < 0) {
        const { data: currentBalance, error: balanceError } = await supabase.rpc('get_user_credit_balance', {
          _user_id: userId
        });
        
        if (balanceError) {
          console.error('Error getting balance:', balanceError);
          toast.error(`Lỗi lấy số dư: ${balanceError.message}`);
          return;
        }
        
        if (!currentBalance || currentBalance < Math.abs(amount)) {
          toast.error(t('admin.error_occurred', 'User does not have enough credits to deduct'));
          return;
        }

        const { data: success, error: deductError } = await supabase.rpc('deduct_credit', {
          _user_id: userId,
          _amount: Math.abs(amount)
        });
        
        if (deductError) {
          console.error('Error deducting credits:', deductError);
          toast.error(`Lỗi trừ credits: ${deductError.message}`);
          return;
        }
        
        if (!success) {
          toast.error('Không thể trừ credits. Có thể do số dư không đủ.');
          return;
        }
      }

      const action = amount > 0 ? t('admin.credits_added', 'added') : t('admin.credits_deducted', 'deducted');
      toast.success(t('admin.credits_adjusted', '{action} {amount} credits')
        .replace('{action}', action)
        .replace('{amount}', Math.abs(amount).toString()));
      setSelectedUser(null);
      setCreditAmount(0);
      fetchUsers();
    } catch (error: any) {
      console.error('Error adjusting credits:', error);
      toast.error(`Lỗi: ${error?.message || 'An error occurred'}`);
    }
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (adminLoading || loading) {
    return <AdminLayout><div className="p-8">{t('admin.loading', 'Loading...')}</div></AdminLayout>;
  }

  return (
    <AdminLayout>
      <div className="p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Coins className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">{t('admin.credits_management', 'Credits Management')}</h1>
          </div>
          <Button onClick={fetchUsers}>{t('common.filter', 'Filter')}</Button>
        </div>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t('admin.search_placeholder', 'Search email or name...')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <div className="grid gap-4">
          {filteredUsers.map((user) => (
            <Card key={user.user_id}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{user.full_name || user.email}</p>
                    <p className="text-sm text-muted-foreground">{user.email}</p>
                     <div className="mt-2 flex gap-4 text-sm">
                      <span>{t('admin_credits.total', 'Tổng')}: <strong>{user.total_credits}</strong></span>
                      <span>{t('admin_credits.used', 'Đã dùng')}: <strong>{user.used_credits}</strong></span>
                      <span className="text-primary">{t('admin_credits.remaining', 'Còn lại')}: <strong>{user.available_credits}</strong></span>
                    </div>
                  </div>
                  
                  {selectedUser === user.user_id ? (
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        value={creditAmount}
                        onChange={(e) => setCreditAmount(Number(e.target.value))}
                        className="w-24"
                        placeholder={t('admin_credits.credits_amount', 'Số credit')}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAdjustCredit(user.user_id, creditAmount)}
                        disabled={creditAmount === 0}
                      >
                        {creditAmount > 0 ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setSelectedUser(null)}>{t('admin.cancel', 'Cancel')}</Button>
                    </div>
                  ) : (
                    <Button onClick={() => setSelectedUser(user.user_id)}>{t('admin_credits.adjust', 'Điều chỉnh')}</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
