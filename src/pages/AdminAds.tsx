import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { supabase } from '@/integrations/supabase/client';
import { AdminLayout } from '@/components/AdminLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Eye, EyeOff, ExternalLink, DollarSign, BarChart3, Settings, Code, Ban } from 'lucide-react';

interface AdNetworkConfig {
  id: string;
  network: string;
  publisher_id: string | null;
  account_email: string | null;
  is_enabled: boolean;
  is_approved: boolean;
  verification_code: string | null;
  settings: any;
}

interface AdUnit {
  id: string;
  name: string;
  network: string;
  position: string;
  ad_slot_id: string | null;
  ad_code: string | null;
  width: number | null;
  height: number | null;
  is_responsive: boolean;
  is_enabled: boolean;
  impressions: number;
  clicks: number;
  revenue: number;
}

interface ExcludedRoute {
  id: string;
  route: string;
  description: string | null;
  is_active: boolean;
}

const AD_NETWORKS = [
  { value: 'google_adsense', label: 'Google AdSense', icon: '🔵' },
  { value: 'propeller_ads', label: 'PropellerAds', icon: '🟢' },
  { value: 'adsterra', label: 'Adsterra', icon: '🟡' },
  { value: 'ezoic', label: 'Ezoic', icon: '🟣' },
  { value: 'mediavine', label: 'Mediavine', icon: '🔴' },
  { value: 'coc_coc_ads', label: 'Cốc Cốc Ads', icon: '🇻🇳' },
  { value: 'zmedia', label: 'ZMedia.vn', icon: '📺' },
  { value: 'admicro', label: 'Admicro (VCCorp)', icon: '🏢' },
  { value: 'custom', label: 'Custom Code', icon: '⚙️' },
];

const AD_POSITIONS = [
  { value: 'header', label: 'Header Banner', size: '728x90' },
  { value: 'footer', label: 'Footer Banner', size: '728x90' },
  { value: 'sidebar_left', label: 'Sidebar Left', size: '300x250' },
  { value: 'sidebar_right', label: 'Sidebar Right', size: '300x250' },
  { value: 'in_content', label: 'In Content', size: '336x280' },
  { value: 'between_results', label: 'Between Results', size: '336x280' },
  { value: 'popup', label: 'Popup', size: '300x250' },
  { value: 'sticky_bottom', label: 'Sticky Bottom', size: '320x50' },
];

export default function AdminAds() {
  const { user } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [networkConfigs, setNetworkConfigs] = useState<AdNetworkConfig[]>([]);
  const [adUnits, setAdUnits] = useState<AdUnit[]>([]);
  const [excludedRoutes, setExcludedRoutes] = useState<ExcludedRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<AdUnit | null>(null);
  const [routeDialogOpen, setRouteDialogOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<ExcludedRoute | null>(null);
  const [routeFormData, setRouteFormData] = useState({ route: '', description: '', is_active: true });

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    network: 'google_adsense',
    position: 'header',
    ad_slot_id: '',
    ad_code: '',
    width: 728,
    height: 90,
    is_responsive: true,
    is_enabled: true,
  });

  useEffect(() => {
    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin]);

  const fetchData = async () => {
    setLoading(true);
    
    const [networksRes, unitsRes, routesRes] = await Promise.all([
      supabase.from('ad_network_configs').select('*'),
      supabase.from('ad_units').select('*').order('display_order'),
      supabase.from('ad_excluded_routes').select('*').order('route'),
    ]);

    if (networksRes.data) setNetworkConfigs(networksRes.data);
    if (unitsRes.data) setAdUnits(unitsRes.data);
    if (routesRes.data) setExcludedRoutes(routesRes.data);
    
    setLoading(false);
  };

  const handleNetworkToggle = async (id: string, enabled: boolean) => {
    const { error } = await supabase
      .from('ad_network_configs')
      .update({ is_enabled: enabled })
      .eq('id', id);

    if (error) {
      toast.error('Failed to update network');
    } else {
      toast.success('Network updated');
      fetchData();
    }
  };

  const handleSaveNetworkConfig = async (id: string, publisherId: string) => {
    const { error } = await supabase
      .from('ad_network_configs')
      .update({ publisher_id: publisherId })
      .eq('id', id);

    if (error) {
      toast.error('Failed to save');
    } else {
      toast.success('Saved successfully');
      fetchData();
    }
  };

  const handleSaveAdUnit = async () => {
    const data = {
      name: formData.name,
      network: formData.network as any,
      position: formData.position as any,
      ad_slot_id: formData.ad_slot_id || null,
      ad_code: formData.ad_code || null,
      width: formData.width,
      height: formData.height,
      is_responsive: formData.is_responsive,
      is_enabled: formData.is_enabled,
    };

    let error;
    if (editingUnit) {
      const res = await supabase
        .from('ad_units')
        .update(data)
        .eq('id', editingUnit.id);
      error = res.error;
    } else {
      const res = await supabase.from('ad_units').insert(data);
      error = res.error;
    }

    if (error) {
      toast.error('Failed to save ad unit');
    } else {
      toast.success(editingUnit ? 'Ad unit updated' : 'Ad unit created');
      setDialogOpen(false);
      resetForm();
      fetchData();
    }
  };

  const handleDeleteAdUnit = async (id: string) => {
    if (!confirm('Are you sure you want to delete this ad unit?')) return;

    const { error } = await supabase.from('ad_units').delete().eq('id', id);
    
    if (error) {
      toast.error('Failed to delete');
    } else {
      toast.success('Ad unit deleted');
      fetchData();
    }
  };

  const handleToggleAdUnit = async (id: string, enabled: boolean) => {
    const { error } = await supabase
      .from('ad_units')
      .update({ is_enabled: enabled })
      .eq('id', id);

    if (error) {
      toast.error('Failed to update');
    } else {
      fetchData();
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      network: 'google_adsense',
      position: 'header',
      ad_slot_id: '',
      ad_code: '',
      width: 728,
      height: 90,
      is_responsive: true,
      is_enabled: true,
    });
    setEditingUnit(null);
  };

  const openEditDialog = (unit: AdUnit) => {
    setEditingUnit(unit);
    setFormData({
      name: unit.name,
      network: unit.network,
      position: unit.position,
      ad_slot_id: unit.ad_slot_id || '',
      ad_code: unit.ad_code || '',
      width: unit.width || 728,
      height: unit.height || 90,
      is_responsive: unit.is_responsive,
      is_enabled: unit.is_enabled,
    });
    setDialogOpen(true);
  };

  const handleSaveExcludedRoute = async () => {
    const data = {
      route: routeFormData.route,
      description: routeFormData.description || null,
      is_active: routeFormData.is_active,
    };

    let error;
    if (editingRoute) {
      const res = await supabase
        .from('ad_excluded_routes')
        .update(data)
        .eq('id', editingRoute.id);
      error = res.error;
    } else {
      const res = await supabase.from('ad_excluded_routes').insert(data);
      error = res.error;
    }

    if (error) {
      toast.error('Failed to save route');
    } else {
      toast.success(editingRoute ? 'Route updated' : 'Route added');
      setRouteDialogOpen(false);
      resetRouteForm();
      fetchData();
    }
  };

  const handleDeleteRoute = async (id: string) => {
    if (!confirm('Are you sure you want to delete this route?')) return;
    
    const { error } = await supabase.from('ad_excluded_routes').delete().eq('id', id);
    
    if (error) {
      toast.error('Failed to delete');
    } else {
      toast.success('Route deleted');
      fetchData();
    }
  };

  const handleToggleRoute = async (id: string, active: boolean) => {
    const { error } = await supabase
      .from('ad_excluded_routes')
      .update({ is_active: active })
      .eq('id', id);

    if (error) {
      toast.error('Failed to update');
    } else {
      fetchData();
    }
  };

  const resetRouteForm = () => {
    setRouteFormData({ route: '', description: '', is_active: true });
    setEditingRoute(null);
  };

  const openEditRouteDialog = (route: ExcludedRoute) => {
    setEditingRoute(route);
    setRouteFormData({
      route: route.route,
      description: route.description || '',
      is_active: route.is_active,
    });
    setRouteDialogOpen(true);
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </AdminLayout>
    );
  }

  if (!isAdmin) {
    return (
      <AdminLayout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Access denied</p>
        </div>
      </AdminLayout>
    );
  }

  const totalImpressions = adUnits.reduce((sum, u) => sum + u.impressions, 0);
  const totalClicks = adUnits.reduce((sum, u) => sum + u.clicks, 0);
  const totalRevenue = adUnits.reduce((sum, u) => sum + Number(u.revenue), 0);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Ad Management</h1>
            <p className="text-muted-foreground">Manage ad networks and placements</p>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Impressions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalImpressions.toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Clicks</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalClicks.toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">CTR</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : 0}%
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Est. Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">${totalRevenue.toFixed(2)}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="networks">
          <TabsList>
            <TabsTrigger value="networks" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Ad Networks
            </TabsTrigger>
            <TabsTrigger value="units" className="flex items-center gap-2">
              <Code className="h-4 w-4" />
              Ad Units
            </TabsTrigger>
            <TabsTrigger value="excluded" className="flex items-center gap-2">
              <Ban className="h-4 w-4" />
              Excluded Pages
            </TabsTrigger>
            <TabsTrigger value="guide" className="flex items-center gap-2">
              <ExternalLink className="h-4 w-4" />
              Setup Guide
            </TabsTrigger>
          </TabsList>

          <TabsContent value="networks" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Configure Ad Networks</CardTitle>
                <CardDescription>Enable and configure ad networks for your site</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {networkConfigs.map((config) => {
                  const network = AD_NETWORKS.find((n) => n.value === config.network);
                  return (
                    <div key={config.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-4">
                        <span className="text-2xl">{network?.icon}</span>
                        <div>
                          <h3 className="font-medium">{network?.label}</h3>
                          <p className="text-sm text-muted-foreground">
                            {config.publisher_id || 'Not configured'}
                          </p>
                        </div>
                        {config.is_approved && (
                          <Badge variant="default" className="bg-green-600">Approved</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <Input
                          placeholder="Publisher ID"
                          value={config.publisher_id || ''}
                          onChange={(e) => {
                            setNetworkConfigs((prev) =>
                              prev.map((c) =>
                                c.id === config.id ? { ...c, publisher_id: e.target.value } : c
                              )
                            );
                          }}
                          className="w-[200px]"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSaveNetworkConfig(config.id, config.publisher_id || '')}
                        >
                          Save
                        </Button>
                        <Switch
                          checked={config.is_enabled}
                          onCheckedChange={(checked) => handleNetworkToggle(config.id, checked)}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="units" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">Ad Units</h2>
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={resetForm}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Ad Unit
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingUnit ? 'Edit Ad Unit' : 'Create Ad Unit'}</DialogTitle>
                    <DialogDescription>Configure your ad placement</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input
                        value={formData.name}
                        onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="Header Banner 1"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Network</Label>
                        <Select
                          value={formData.network}
                          onValueChange={(v) => setFormData((prev) => ({ ...prev, network: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {AD_NETWORKS.map((n) => (
                              <SelectItem key={n.value} value={n.value}>
                                {n.icon} {n.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Position</Label>
                        <Select
                          value={formData.position}
                          onValueChange={(v) => {
                            const pos = AD_POSITIONS.find((p) => p.value === v);
                            const [w, h] = pos?.size.split('x').map(Number) || [728, 90];
                            setFormData((prev) => ({ ...prev, position: v, width: w, height: h }));
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {AD_POSITIONS.map((p) => (
                              <SelectItem key={p.value} value={p.value}>
                                {p.label} ({p.size})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {formData.network === 'google_adsense' ? (
                      <div className="space-y-2">
                        <Label>Ad Slot ID</Label>
                        <Input
                          value={formData.ad_slot_id}
                          onChange={(e) => setFormData((prev) => ({ ...prev, ad_slot_id: e.target.value }))}
                          placeholder="1234567890"
                        />
                        <p className="text-xs text-muted-foreground">
                          Get this from your AdSense account → Ads → By ad unit
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Label>Ad Code</Label>
                        <Textarea
                          value={formData.ad_code}
                          onChange={(e) => setFormData((prev) => ({ ...prev, ad_code: e.target.value }))}
                          placeholder="Paste your ad code here..."
                          rows={5}
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={formData.is_responsive}
                          onCheckedChange={(v) => setFormData((prev) => ({ ...prev, is_responsive: v }))}
                        />
                        <Label>Responsive</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={formData.is_enabled}
                          onCheckedChange={(v) => setFormData((prev) => ({ ...prev, is_enabled: v }))}
                        />
                        <Label>Enabled</Label>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleSaveAdUnit}>Save</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Network</TableHead>
                    <TableHead>Position</TableHead>
                    <TableHead>Impressions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adUnits.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No ad units configured yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    adUnits.map((unit) => (
                      <TableRow key={unit.id}>
                        <TableCell className="font-medium">{unit.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {AD_NETWORKS.find((n) => n.value === unit.network)?.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {AD_POSITIONS.find((p) => p.value === unit.position)?.label}
                        </TableCell>
                        <TableCell>{unit.impressions.toLocaleString()}</TableCell>
                        <TableCell>
                          <Switch
                            checked={unit.is_enabled}
                            onCheckedChange={(v) => handleToggleAdUnit(unit.id, v)}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(unit)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDeleteAdUnit(unit.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="excluded" className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold">Excluded Pages</h2>
                <p className="text-sm text-muted-foreground">Pages where ads will NOT be displayed</p>
              </div>
              <Dialog open={routeDialogOpen} onOpenChange={setRouteDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={resetRouteForm}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Route
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingRoute ? 'Edit Route' : 'Add Excluded Route'}</DialogTitle>
                    <DialogDescription>Configure a page where ads should not display</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Route Path</Label>
                      <Input
                        value={routeFormData.route}
                        onChange={(e) => setRouteFormData((prev) => ({ ...prev, route: e.target.value }))}
                        placeholder="/auth"
                      />
                      <p className="text-xs text-muted-foreground">
                        Use path prefix (e.g., /auth will match /auth, /auth/callback, etc.)
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>Description</Label>
                      <Input
                        value={routeFormData.description}
                        onChange={(e) => setRouteFormData((prev) => ({ ...prev, description: e.target.value }))}
                        placeholder="Authentication pages"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={routeFormData.is_active}
                        onCheckedChange={(v) => setRouteFormData((prev) => ({ ...prev, is_active: v }))}
                      />
                      <Label>Active</Label>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setRouteDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleSaveExcludedRoute}>Save</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Route Path</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {excludedRoutes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        No excluded routes configured
                      </TableCell>
                    </TableRow>
                  ) : (
                    excludedRoutes.map((route) => (
                      <TableRow key={route.id}>
                        <TableCell className="font-mono">{route.route}</TableCell>
                        <TableCell className="text-muted-foreground">{route.description || '-'}</TableCell>
                        <TableCell>
                          <Switch
                            checked={route.is_active}
                            onCheckedChange={(v) => handleToggleRoute(route.id, v)}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="icon" onClick={() => openEditRouteDialog(route)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDeleteRoute(route.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="guide" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>📚 Hướng Dẫn Đăng Ký & Cấu Hình</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Google AdSense */}
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🔵</span>
                    <h3 className="text-lg font-semibold">Google AdSense</h3>
                    <Badge>Phổ biến nhất</Badge>
                  </div>
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Đăng ký tại <a href="https://www.google.com/adsense" target="_blank" className="text-primary underline">google.com/adsense</a></li>
                    <li>Thêm website của bạn vào tài khoản AdSense</li>
                    <li>Copy code xác minh và thêm vào <code className="bg-muted px-1 rounded">index.html</code></li>
                    <li>Đợi Google review (1-14 ngày)</li>
                    <li>Sau khi approved, tạo Ad Units và copy Ad Slot ID</li>
                    <li>Paste Ad Slot ID vào form tạo ad unit ở tab "Ad Units"</li>
                  </ol>
                  <div className="bg-muted p-3 rounded text-sm">
                    <strong>Publisher ID hiện tại:</strong> pub-5798221931387116 (đã có trong ads.txt)
                  </div>
                </div>

                {/* PropellerAds */}
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🟢</span>
                    <h3 className="text-lg font-semibold">PropellerAds</h3>
                    <Badge variant="secondary">Dễ approve</Badge>
                  </div>
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Đăng ký tại <a href="https://propellerads.com" target="_blank" className="text-primary underline">propellerads.com</a></li>
                    <li>Thêm website và chọn loại ads (Push, Interstitial, Banner)</li>
                    <li>Copy ad code và paste vào form tạo ad unit</li>
                  </ol>
                  <p className="text-sm text-muted-foreground">
                    ✅ Ưu điểm: Approve nhanh, thanh toán thấp ($5), hỗ trợ nhiều loại ads
                  </p>
                </div>

                {/* Adsterra */}
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🟡</span>
                    <h3 className="text-lg font-semibold">Adsterra</h3>
                    <Badge variant="secondary">CPM cao</Badge>
                  </div>
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Đăng ký tại <a href="https://adsterra.com" target="_blank" className="text-primary underline">adsterra.com</a></li>
                    <li>Chọn loại ads: Popunder, Banner, Social Bar</li>
                    <li>Copy code và paste vào form</li>
                  </ol>
                  <p className="text-sm text-muted-foreground">
                    ✅ Ưu điểm: CPM cao, đặc biệt traffic Tier 1
                  </p>
                </div>

                {/* Header Bidding */}
                <div className="border rounded-lg p-4 space-y-3 bg-gradient-to-r from-primary/5 to-transparent">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">💰</span>
                    <h3 className="text-lg font-semibold">Header Bidding (Tối ưu doanh thu)</h3>
                    <Badge variant="default">Pro</Badge>
                  </div>
                  <p className="text-sm">
                    Kết hợp nhiều ad network cạnh tranh giá với nhau để tối đa hóa doanh thu:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-sm">
                    <li><strong>Ezoic</strong>: Tự động tối ưu, cần 10k pageviews/tháng</li>
                    <li><strong>Mediavine</strong>: Premium, cần 50k sessions/tháng</li>
                    <li><strong>AdThrive</strong>: Cao cấp nhất, cần 100k pageviews/tháng</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
