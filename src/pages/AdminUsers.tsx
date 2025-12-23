import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Shield, ShieldOff, Loader2, Edit, Mail } from 'lucide-react';
import { toast } from 'sonner';
import UserCreditHistoryDialog from '@/components/UserCreditHistoryDialog';

interface User {
  id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  isAdmin?: boolean;
  extra_quota?: number;
  total_credits?: number;
  used_credits?: number;
  available_credits?: number;
}

export default function AdminUsers() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ full_name: '', credit_adjustment: 0 });
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [historyUser, setHistoryUser] = useState<User | null>(null);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      // Load all users with profiles
      const { data: usersData, error: usersError } = await supabase
        .from('profiles')
        .select('id, full_name, created_at')
        .order('created_at', { ascending: false });

      if (usersError) throw usersError;

      // Load user emails
      const { data: emailsData, error: emailsError } = await supabase
        .rpc('get_user_emails');

      if (emailsError) throw emailsError;

      // Load admin roles
      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .eq('role', 'admin');

      if (rolesError) throw rolesError;

      // Load daily usage for extra quota
      const { data: quotaData, error: quotaError } = await supabase
        .from('daily_usage')
        .select('user_id, extra_quota')
        .eq('usage_date', new Date().toISOString().split('T')[0]);

      if (quotaError) console.error('Error loading quota:', quotaError);

      // Load user credits
      const { data: creditsData, error: creditsError } = await supabase
        .from('user_credits')
        .select('user_id, total_credits, used_credits');

      if (creditsError) console.error('Error loading credits:', creditsError);

      // Merge data
      const usersWithRoles = usersData?.map(user => {
        const credits = creditsData?.find((c: any) => c.user_id === user.id);
        return {
          ...user,
          email: emailsData?.find((e: any) => e.user_id === user.id)?.email || null,
          isAdmin: rolesData?.some(role => role.user_id === user.id) || false,
          extra_quota: quotaData?.find((q: any) => q.user_id === user.id)?.extra_quota || 0,
          total_credits: credits?.total_credits || 0,
          used_credits: credits?.used_credits || 0,
          available_credits: (credits?.total_credits || 0) - (credits?.used_credits || 0)
        };
      }) || [];

      setUsers(usersWithRoles);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error(t('admin.users.error_loading', 'Không thể tải danh sách users'));
    } finally {
      setLoadingUsers(false);
    }
  };

  const toggleAdminRole = async (userId: string, currentlyAdmin: boolean) => {
    try {
      if (currentlyAdmin) {
        const { error } = await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', userId)
          .eq('role', 'admin');

        if (error) throw error;
        toast.success('Đã thu hồi quyền admin');
      } else {
        const { error } = await supabase
          .from('user_roles')
          .insert({ user_id: userId, role: 'admin' });

        if (error) throw error;
        toast.success('Đã cấp quyền admin');
      }

      await loadUsers();
    } catch (error) {
      console.error('Error toggling admin role:', error);
      toast.error('Không thể thay đổi quyền admin');
    }
  };

  const openEditDialog = (userData: User) => {
    setEditingUser(userData);
    setEditForm({
      full_name: userData.full_name || '',
      credit_adjustment: 0
    });
    setIsEditDialogOpen(true);
  };

  const saveUserEdit = async () => {
    if (!editingUser) return;

    try {
      // Update profile name
      if (editForm.full_name !== editingUser.full_name) {
        const { error: profileError } = await supabase
          .from('profiles')
          .update({ full_name: editForm.full_name })
          .eq('id', editingUser.id);

        if (profileError) throw profileError;
      }

      // Adjust credits if there's a change
      if (editForm.credit_adjustment !== 0) {
        if (editForm.credit_adjustment > 0) {
          // Add credits
          const { error: creditError } = await supabase.rpc('add_credits', {
            _user_id: editingUser.id,
            _amount: editForm.credit_adjustment,
            _transaction_type: 'admin_adjustment',
            _description: 'Admin credit adjustment'
          });

          if (creditError) throw creditError;
        } else {
          // Deduct credits
          const { error: creditError } = await supabase.rpc('deduct_credit', {
            _user_id: editingUser.id,
            _amount: Math.abs(editForm.credit_adjustment)
          });

          if (creditError) throw creditError;
        }
      }

      toast.success('Đã cập nhật thông tin user');
      setIsEditDialogOpen(false);
      await loadUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error('Không thể cập nhật user: ' + (error as Error).message);
    }
  };

  if (loadingUsers) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">{t('admin.users.title', 'User Management')}</h1>
        <p className="text-muted-foreground">{t('admin.users.subtitle', 'Grant and revoke admin permissions')}</p>
      </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.users.all_users', 'All Users List')}</CardTitle>
            <CardDescription>
              {t('admin.users.manage_access', 'Manage admin access for users')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.users.name', 'Name')}</TableHead>
                  <TableHead>{t('admin.users.email', 'Email')}</TableHead>
                  <TableHead>{t('admin.users.credits', 'Credits')}</TableHead>
                  <TableHead>{t('admin.users.joined', 'Joined')}</TableHead>
                  <TableHead>{t('admin.users.role', 'Role')}</TableHead>
                  <TableHead>{t('admin.users.actions', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
              {users.map((userData) => (
                  <TableRow key={userData.id}>
                    <TableCell className="font-medium">
                      <button
                        className="text-left hover:text-primary hover:underline cursor-pointer transition-colors"
                        onClick={() => {
                          setHistoryUser(userData);
                          setIsHistoryDialogOpen(true);
                        }}
                      >
                        {userData.full_name || 'N/A'}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-4 h-4" />
                        <span className="text-sm">{userData.email || 'N/A'}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{userData.available_credits || 0}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {new Date(userData.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={userData.isAdmin ? 'default' : 'outline'}>
                        {t(`admin.users.${userData.isAdmin ? 'admin' : 'user'}`, userData.isAdmin ? 'Admin' : 'User')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Dialog open={isEditDialogOpen && editingUser?.id === userData.id} onOpenChange={setIsEditDialogOpen}>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditDialog(userData)}
                            >
                              <Edit className="w-4 h-4 mr-2" />
                              {t('admin.users.edit', 'Edit')}
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>{t('admin.users.edit_title', 'Edit User Information')}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <label className="text-sm font-medium">{t('admin.users.full_name', 'Full Name')}</label>
                                <Input
                                  value={editForm.full_name}
                                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                                  placeholder={t('admin.users.full_name', 'Full Name')}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-sm font-medium">{t('admin.users.credit_adjustment', 'Credit Adjustment')}</label>
                                <Input
                                  type="number"
                                  value={editForm.credit_adjustment}
                                  onChange={(e) => setEditForm({ ...editForm, credit_adjustment: parseInt(e.target.value) || 0 })}
                                  placeholder="0"
                                />
                                <p className="text-xs text-muted-foreground">
                                  {t('admin.users.credit_help', 'Enter positive number to add credits, negative to deduct')}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {t('admin.users.current_credits', 'Current available credits')}: <span className="font-semibold">{userData.available_credits}</span>
                                </p>
                              </div>
                              <div className="space-y-2">
                                <label className="text-sm font-medium text-muted-foreground">{t('admin.users.email', 'Email')} (read-only)</label>
                                <Input
                                  value={userData.email || ''}
                                  disabled
                                />
                              </div>
                              <Button onClick={saveUserEdit} className="w-full">
                                {t('admin.users.save_changes', 'Save Changes')}
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                        <Button
                          variant={userData.isAdmin ? 'destructive' : 'default'}
                          size="sm"
                          onClick={() => toggleAdminRole(userData.id, userData.isAdmin || false)}
                          disabled={userData.id === user?.id}
                        >
                          {userData.isAdmin ? (
                            <>
                              <ShieldOff className="w-4 h-4 mr-2" />
                              {t('admin.users.revoke_admin', 'Revoke')}
                            </>
                          ) : (
                            <>
                              <Shield className="w-4 h-4 mr-2" />
                              {t('admin.users.grant_admin', 'Grant Admin')}
                            </>
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

      {/* Credit History Dialog */}
      {historyUser && (
        <UserCreditHistoryDialog
          open={isHistoryDialogOpen}
          onOpenChange={setIsHistoryDialogOpen}
          userId={historyUser.id}
          userName={historyUser.full_name}
          userEmail={historyUser.email}
        />
      )}
    </div>
  );
}
