import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle, RefreshCw, Shield, Users, CreditCard, TrendingUp, AlertCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const AdminFraudAlerts = () => {
  const queryClient = useQueryClient();
  const [isScanning, setIsScanning] = useState(false);

  const { data: alerts, isLoading } = useQuery({
    queryKey: ['fraud-alerts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fraud_alerts')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  const runScanMutation = useMutation({
    mutationFn: async () => {
      setIsScanning(true);
      const { data, error } = await supabase.functions.invoke('detect-fraud');
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Scan complete: ${data.result.alerts_created} new alerts created`);
      queryClient.invalidateQueries({ queryKey: ['fraud-alerts'] });
      setIsScanning(false);
    },
    onError: (error) => {
      toast.error(`Scan failed: ${error.message}`);
      setIsScanning(false);
    }
  });

  const resolveAlertMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from('fraud_alerts')
        .update({ 
          is_resolved: true,
          resolved_at: new Date().toISOString(),
          resolved_by: (await supabase.auth.getUser()).data.user?.id
        })
        .eq('id', alertId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Alert marked as resolved');
      queryClient.invalidateQueries({ queryKey: ['fraud-alerts'] });
    },
    onError: (error) => {
      toast.error(`Failed to resolve alert: ${error.message}`);
    }
  });

  const getSeverityBadge = (severity: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      low: "secondary",
      medium: "default",
      high: "destructive",
      critical: "destructive"
    };
    return <Badge variant={variants[severity] || "default"}>{severity.toUpperCase()}</Badge>;
  };

  const getAlertIcon = (type: string) => {
    const icons: Record<string, any> = {
      duplicate_ip: Users,
      rapid_purchase: CreditCard,
      abnormal_usage: TrendingUp,
      suspicious_refund: AlertCircle
    };
    const Icon = icons[type] || AlertTriangle;
    return <Icon className="h-5 w-5" />;
  };

  const unresolvedAlerts = alerts?.filter(a => !a.is_resolved) || [];
  const resolvedAlerts = alerts?.filter(a => a.is_resolved) || [];
  const criticalAlerts = unresolvedAlerts.filter(a => a.severity === 'critical').length;
  const highAlerts = unresolvedAlerts.filter(a => a.severity === 'high').length;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Shield className="h-8 w-8" />
              Fraud Detection
            </h1>
            <p className="text-muted-foreground">Monitor and manage fraud alerts</p>
          </div>
          <Button 
            onClick={() => runScanMutation.mutate()}
            disabled={isScanning}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
            {isScanning ? 'Scanning...' : 'Run Scan'}
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Unresolved</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{unresolvedAlerts.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Critical</CardTitle>
              <AlertCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{criticalAlerts}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">High Priority</CardTitle>
              <AlertTriangle className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-500">{highAlerts}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Resolved</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-500">{resolvedAlerts.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="unresolved" className="space-y-4">
          <TabsList>
            <TabsTrigger value="unresolved">
              Unresolved ({unresolvedAlerts.length})
            </TabsTrigger>
            <TabsTrigger value="resolved">
              Resolved ({resolvedAlerts.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="unresolved" className="space-y-4">
            {isLoading ? (
              <Card>
                <CardContent className="pt-6">Loading alerts...</CardContent>
              </Card>
            ) : unresolvedAlerts.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500" />
                  No unresolved fraud alerts
                </CardContent>
              </Card>
            ) : (
              unresolvedAlerts.map((alert) => (
                <Card key={alert.id} className="border-l-4" style={{
                  borderLeftColor: 
                    alert.severity === 'critical' ? 'hsl(var(--destructive))' :
                    alert.severity === 'high' ? '#f97316' :
                    alert.severity === 'medium' ? '#eab308' :
                    '#64748b'
                }}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className="mt-1">
                          {getAlertIcon(alert.alert_type)}
                        </div>
                        <div>
                          <CardTitle className="text-lg mb-1">
                            {alert.alert_type.split('_').map((word: string) => 
                              word.charAt(0).toUpperCase() + word.slice(1)
                            ).join(' ')}
                          </CardTitle>
                          <CardDescription>{alert.description}</CardDescription>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 items-end">
                        {getSeverityBadge(alert.severity)}
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => resolveAlertMutation.mutate(alert.id)}
                        >
                          <CheckCircle className="mr-1 h-3 w-3" />
                          Resolve
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Affected Users:</span>
                        <span className="font-mono">{alert.user_ids.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Detected:</span>
                        <span>{new Date(alert.created_at).toLocaleString()}</span>
                      </div>
                      {alert.metadata && (
                        <div className="mt-4 p-3 bg-muted rounded-md">
                          <pre className="text-xs overflow-auto">
                            {JSON.stringify(alert.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="resolved" className="space-y-4">
            {resolvedAlerts.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-muted-foreground">
                  No resolved alerts yet
                </CardContent>
              </Card>
            ) : (
              resolvedAlerts.map((alert) => (
                <Card key={alert.id} className="opacity-60">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className="mt-1">
                          {getAlertIcon(alert.alert_type)}
                        </div>
                        <div>
                          <CardTitle className="text-lg mb-1">
                            {alert.alert_type.split('_').map((word: string) => 
                              word.charAt(0).toUpperCase() + word.slice(1)
                            ).join(' ')}
                          </CardTitle>
                          <CardDescription>{alert.description}</CardDescription>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-green-500 border-green-500">
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Resolved
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Resolved:</span>
                        <span>{new Date(alert.resolved_at!).toLocaleString()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default AdminFraudAlerts;
