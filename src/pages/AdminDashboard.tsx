import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Shield, Users, Image as ImageIcon, CreditCard, Loader2 } from "lucide-react";

interface User {
  id: string;
  full_name: string | null;
  created_at: string;
  subscription?: {
    plan: string;
    status: string;
  };
}

interface ProcessedImage {
  id: string;
  operation_type: string;
  status: string;
  created_at: string;
  user_id: string;
}

interface Stats {
  totalUsers: number;
  paidUsers: number;
  imagesProcessed: number;
  activeUsers: number;
}

export default function AdminDashboard() {
  const { t } = useLanguage();
  const [users, setUsers] = useState<User[]>([]);
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    paidUsers: 0,
    imagesProcessed: 0,
    activeUsers: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      // Load users with subscriptions
      const { data: usersData } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          created_at,
          subscriptions (
            plan,
            status
          )
        `)
        .order('created_at', { ascending: false })
        .limit(10);

      // Load processed images
      const { data: imagesData } = await supabase
        .from('processed_images')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      // Calculate stats
      const { count: totalUsers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      const { count: paidUsers } = await supabase
        .from('subscriptions')
        .select('*', { count: 'exact', head: true })
        .neq('plan', 'free')
        .eq('status', 'active');

      const { count: imagesProcessed } = await supabase
        .from('processed_images')
        .select('*', { count: 'exact', head: true });

      setUsers(usersData || []);
      setImages(imagesData || []);
      setStats({
        totalUsers: totalUsers || 0,
        paidUsers: paidUsers || 0,
        imagesProcessed: imagesProcessed || 0,
        activeUsers: totalUsers || 0
      });
    } catch (error) {
      console.error('Dashboard data error:', error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex items-center gap-3">
        <Shield className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-4xl font-bold">{t('admin.dashboard.title', 'Admin Dashboard')}</h1>
          <p className="text-muted-foreground">{t('admin.dashboard.subtitle', 'Manage users, images, and system settings')}</p>
        </div>
      </div>

          {/* Stats Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('admin.dashboard.total_users', 'Total Users')}</p>
                  <p className="text-2xl font-bold">{stats.totalUsers}</p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center">
                  <CreditCard className="w-6 h-6 text-accent" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('admin.dashboard.paid_users', 'Paid Users')}</p>
                  <p className="text-2xl font-bold">{stats.paidUsers}</p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-cta/10 flex items-center justify-center">
                  <ImageIcon className="w-6 h-6 text-cta" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('admin.dashboard.images_processed', 'Images Processed')}</p>
                  <p className="text-2xl font-bold">{stats.imagesProcessed}</p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('admin.dashboard.active_users', 'Active Users')}</p>
                  <p className="text-2xl font-bold">{stats.activeUsers}</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Data Tables */}
          <Tabs defaultValue="users" className="space-y-6">
            <TabsList>
              <TabsTrigger value="users">{t('admin.users', 'Users')}</TabsTrigger>
              <TabsTrigger value="images">{t('admin.dashboard.images_processed', 'Processed Images')}</TabsTrigger>
            </TabsList>

            <TabsContent value="users">
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin.users.name', 'Name')}</TableHead>
                      <TableHead>User ID</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>{t('admin.users.joined', 'Joined')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">
                          {user.full_name || 'No name'}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {user.id.substring(0, 8)}...
                        </TableCell>
                        <TableCell>
                          <Badge variant={user.subscription?.plan === 'free' ? 'secondary' : 'default'}>
                            {user.subscription?.plan || 'free'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={user.subscription?.status === 'active' ? 'default' : 'secondary'}>
                            {user.subscription?.status || 'active'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(user.created_at).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>

            <TabsContent value="images">
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Image ID</TableHead>
                      <TableHead>Operation</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>User ID</TableHead>
                      <TableHead>Processed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {images.map((image) => (
                      <TableRow key={image.id}>
                        <TableCell className="text-xs text-muted-foreground">
                          {image.id.substring(0, 8)}...
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{image.operation_type}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={image.status === 'completed' ? 'default' : 'secondary'}>
                            {image.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {image.user_id.substring(0, 8)}...
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(image.created_at).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>
          </Tabs>
        
    </div>
  );
}