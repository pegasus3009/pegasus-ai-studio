import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Header } from '@/components/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Shield, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminCheck } from '@/hooks/useAdminCheck';

interface User {
  id: string;
  full_name: string | null;
  created_at: string;
  isAdmin?: boolean;
}

export default function AdminUsers() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading } = useAdminCheck();
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  useEffect(() => {
    if (!loading && !isAdmin) {
      navigate('/');
    }
  }, [isAdmin, loading, navigate]);

  useEffect(() => {
    if (isAdmin) {
      loadUsers();
    }
  }, [isAdmin]);

  const loadUsers = async () => {
    try {
      // Load all users
      const { data: usersData, error: usersError } = await supabase
        .from('profiles')
        .select('id, full_name, created_at')
        .order('created_at', { ascending: false });

      if (usersError) throw usersError;

      // Load admin roles
      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .eq('role', 'admin');

      if (rolesError) throw rolesError;

      // Merge data
      const usersWithRoles = usersData?.map(user => ({
        ...user,
        isAdmin: rolesData?.some(role => role.user_id === user.id) || false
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
        // Remove admin role
        const { error } = await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', userId)
          .eq('role', 'admin');

        if (error) throw error;
        toast.success('Đã thu hồi quyền admin');
      } else {
        // Add admin role
        const { error } = await supabase
          .from('user_roles')
          .insert({ user_id: userId, role: 'admin' });

        if (error) throw error;
        toast.success('Đã cấp quyền admin');
      }

      // Reload users
      await loadUsers();
    } catch (error) {
      console.error('Error toggling admin role:', error);
      toast.error('Không thể thay đổi quyền admin');
    }
  };

  if (loading || loadingUsers) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto p-6 pt-24">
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
                  <TableHead>User ID</TableHead>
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
                    <TableCell className="text-xs text-muted-foreground">
                      {userData.id}
                    </TableCell>
                    <TableCell>
                      {new Date(userData.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={userData.isAdmin ? 'default' : 'outline'}>
                        {userData.isAdmin ? 'Admin' : 'User'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant={userData.isAdmin ? 'destructive' : 'default'}
                        size="sm"
                        onClick={() => toggleAdminRole(userData.id, userData.isAdmin || false)}
                        disabled={userData.id === user?.id}
                      >
                        {userData.isAdmin ? (
                          <>
                            <ShieldOff className="w-4 h-4 mr-2" />
                            Thu hồi Admin
                          </>
                        ) : (
                          <>
                            <Shield className="w-4 h-4 mr-2" />
                            Cấp Admin
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
