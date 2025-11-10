import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Shield, ShieldOff, Loader2, Edit, Mail } from 'lucide-react';
import { toast } from 'sonner';

interface User {
  id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  isAdmin?: boolean;
  extra_quota?: number;
}

export default function AdminUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ full_name: '', extra_quota: 0 });
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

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

      // Load daily usage for credits
      const { data: quotaData, error: quotaError } = await supabase
        .from('daily_usage')
        .select('user_id, extra_quota')
        .eq('usage_date', new Date().toISOString().split('T')[0]);

      if (quotaError) console.error('Error loading quota:', quotaError);

      // Merge data
      const usersWithRoles = usersData?.map(user => ({
        ...user,
        email: emailsData?.find((e: any) => e.user_id === user.id)?.email || null,
        isAdmin: rolesData?.some(role => role.user_id === user.id) || false,
        extra_quota: quotaData?.find((q: any) => q.user_id === user.id)?.extra_quota || 0
      })) || [];

      setUsers(usersWithRoles);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Không thể tải danh sách users');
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
      extra_quota: userData.extra_quota || 0
    });
    setIsEditDialogOpen(true);
  };

  const saveUserEdit = async () => {
    if (!editingUser) return;

    try {
      // Update profile
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ full_name: editForm.full_name })
        .eq('id', editingUser.id);

      if (profileError) throw profileError;

      // Update or insert daily usage for credits
      const { error: quotaError } = await supabase
        .from('daily_usage')
        .upsert({
          user_id: editingUser.id,
          usage_date: new Date().toISOString().split('T')[0],
          extra_quota: editForm.extra_quota,
          images_processed: 0
        }, {
          onConflict: 'user_id,usage_date'
        });

      if (quotaError) throw quotaError;

      toast.success('Đã cập nhật thông tin user');
      setIsEditDialogOpen(false);
      await loadUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error('Không thể cập nhật user');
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
        <h1 className="text-4xl font-bold mb-2">Quản lý Users</h1>
        <p className="text-muted-foreground">Cấp và thu hồi quyền admin</p>
      </div>

        <Card>
          <CardHeader>
            <CardTitle>Danh sách tất cả Users</CardTitle>
            <CardDescription>
              Quản lý quyền truy cập admin cho người dùng
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((userData) => (
                  <TableRow key={userData.id}>
                    <TableCell className="font-medium">
                      {userData.full_name || 'N/A'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-4 h-4" />
                        <span className="text-sm">{userData.email || 'N/A'}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{userData.extra_quota || 0}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {new Date(userData.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={userData.isAdmin ? 'default' : 'outline'}>
                        {userData.isAdmin ? 'Admin' : 'User'}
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
                              Edit
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Edit User Information</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <label className="text-sm font-medium">Full Name</label>
                                <Input
                                  value={editForm.full_name}
                                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                                  placeholder="Enter full name"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-sm font-medium">Extra Credits</label>
                                <Input
                                  type="number"
                                  value={editForm.extra_quota}
                                  onChange={(e) => setEditForm({ ...editForm, extra_quota: parseInt(e.target.value) || 0 })}
                                  placeholder="Enter extra credits"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-sm font-medium text-muted-foreground">Email (read-only)</label>
                                <Input
                                  value={userData.email || ''}
                                  disabled
                                />
                              </div>
                              <Button onClick={saveUserEdit} className="w-full">
                                Save Changes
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
                              Thu hồi
                            </>
                          ) : (
                            <>
                              <Shield className="w-4 h-4 mr-2" />
                              Cấp Admin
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
    </div>
  );
}
