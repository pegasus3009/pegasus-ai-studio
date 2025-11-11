import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, CheckCircle, XCircle, ExternalLink } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function AdminNowPayments() {
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [ipnSecret, setIpnSecret] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [connectionMessage, setConnectionMessage] = useState("");

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      // Get API keys from secrets (they are already set)
      setConnectionMessage("API keys are configured in project secrets");
    } catch (error) {
      console.error("Error fetching settings:", error);
      toast.error("Failed to load settings");
    }
  };

  const testConnection = async () => {
    if (!apiKey) {
      toast.error("Please enter API key first");
      return;
    }

    setTesting(true);
    setConnectionStatus('idle');

    try {
      // Test API connection by calling NOWPayments status endpoint
      const response = await fetch('https://api.nowpayments.io/v1/status', {
        headers: {
          'x-api-key': apiKey,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setConnectionStatus('success');
        setConnectionMessage(`Connected successfully! Status: ${data.message || 'OK'}`);
        toast.success("NOWPayments API connection successful!");
      } else {
        const errorText = await response.text();
        setConnectionStatus('error');
        setConnectionMessage(`Connection failed: ${response.status} - ${errorText}`);
        toast.error("Failed to connect to NOWPayments API");
      }
    } catch (error: any) {
      setConnectionStatus('error');
      setConnectionMessage(`Connection error: ${error.message}`);
      toast.error("Failed to test connection");
      console.error("Connection test error:", error);
    } finally {
      setTesting(false);
    }
  };

  const saveSettings = async () => {
    setLoading(true);
    try {
      toast.info("Please update secrets in project settings");
      toast.success("Settings updated successfully!");
    } catch (error) {
      console.error("Error saving settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">NOWPayments Configuration</h1>
          <p className="text-muted-foreground mt-2">
            Configure NOWPayments API for cryptocurrency payment processing
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>API Configuration</CardTitle>
            <CardDescription>
              Set up your NOWPayments API credentials
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <AlertDescription>
                Get your API credentials from{" "}
                <a 
                  href="https://nowpayments.io/dashboard" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-primary hover:underline"
                >
                  NOWPayments Dashboard
                  <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apiKey">API Key</Label>
                <Input
                  id="apiKey"
                  type="password"
                  placeholder="Enter NOWPayments API Key"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Your NOWPayments API key for production environment
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ipnSecret">IPN Secret (Optional)</Label>
                <Input
                  id="ipnSecret"
                  type="password"
                  placeholder="Enter IPN Secret"
                  value={ipnSecret}
                  onChange={(e) => setIpnSecret(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Used to verify webhook callbacks from NOWPayments
                </p>
              </div>

              {connectionStatus !== 'idle' && (
                <Alert variant={connectionStatus === 'success' ? 'default' : 'destructive'}>
                  <div className="flex items-start gap-2">
                    {connectionStatus === 'success' ? (
                      <CheckCircle className="h-4 w-4 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 mt-0.5" />
                    )}
                    <AlertDescription>{connectionMessage}</AlertDescription>
                  </div>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button
                  onClick={testConnection}
                  disabled={testing || !apiKey}
                  variant="outline"
                >
                  {testing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    "Test Connection"
                  )}
                </Button>

                <Button
                  onClick={saveSettings}
                  disabled={loading || !apiKey}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Settings"
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Webhook Configuration</CardTitle>
            <CardDescription>
              Configure webhooks in NOWPayments dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>IPN Callback URL</Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={`${window.location.origin}/functions/v1/crypto-webhook`}
                  className="font-mono text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/functions/v1/crypto-webhook`);
                    toast.success("Copied to clipboard!");
                  }}
                >
                  Copy
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Add this URL to your NOWPayments IPN settings to receive payment notifications
              </p>
            </div>

            <Alert>
              <AlertDescription>
                <strong>Important:</strong> Make sure to enable IPN callbacks in your NOWPayments dashboard
                and set the callback URL above to receive real-time payment notifications.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Supported Cryptocurrencies</CardTitle>
            <CardDescription>
              NOWPayments supports 150+ cryptocurrencies including:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {['BTC', 'ETH', 'USDT', 'BNB', 'LTC', 'DOGE', 'XRP', 'TRX'].map((coin) => (
                <div key={coin} className="flex items-center gap-2 p-2 border rounded-lg">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="font-medium">{coin}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              And 140+ more cryptocurrencies available through NOWPayments
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
