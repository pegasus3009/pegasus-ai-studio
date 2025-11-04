import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, DollarSign, Key, BarChart } from "lucide-react";

export default function Admin() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-7xl">
          {/* Page Header */}
          <div className="mb-8 animate-slide-up">
            <h1 className="text-4xl font-bold mb-2">Admin Panel</h1>
            <p className="text-muted-foreground">Manage your Pegasus AI platform settings</p>
          </div>

          <Tabs defaultValue="api" className="space-y-6">
            <TabsList className="grid w-full max-w-md grid-cols-4">
              <TabsTrigger value="api">
                <Key className="w-4 h-4 mr-2" />
                API
              </TabsTrigger>
              <TabsTrigger value="ads">
                <DollarSign className="w-4 h-4 mr-2" />
                Ads
              </TabsTrigger>
              <TabsTrigger value="settings">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </TabsTrigger>
              <TabsTrigger value="stats">
                <BarChart className="w-4 h-4 mr-2" />
                Stats
              </TabsTrigger>
            </TabsList>

            <TabsContent value="api" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">API Configuration</h2>
                <p className="text-muted-foreground mb-6">
                  Configure external AI services and API endpoints
                </p>
                
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Lovable AI</h3>
                        <p className="text-sm text-muted-foreground">Default AI provider</p>
                      </div>
                      <Button variant="outline" size="sm">Configure</Button>
                    </div>
                  </div>

                  <div className="p-4 border border-border rounded-lg opacity-60">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">OpenAI</h3>
                        <p className="text-sm text-muted-foreground">Not configured</p>
                      </div>
                      <Button variant="outline" size="sm">Add API Key</Button>
                    </div>
                  </div>

                  <div className="p-4 border border-border rounded-lg opacity-60">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Stable Diffusion</h3>
                        <p className="text-sm text-muted-foreground">Not configured</p>
                      </div>
                      <Button variant="outline" size="sm">Add API Key</Button>
                    </div>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="ads" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">Advertisement Settings</h2>
                <p className="text-muted-foreground mb-6">
                  Configure ad networks and monetization options
                </p>
                
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg">
                    <h3 className="font-medium mb-2">Google AdSense</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Status: Not configured
                    </p>
                    <Button variant="outline" size="sm">Setup AdSense</Button>
                  </div>

                  <div className="p-4 border border-border rounded-lg">
                    <h3 className="font-medium mb-2">AdMob (Mobile)</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Status: Not configured
                    </p>
                    <Button variant="outline" size="sm">Setup AdMob</Button>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="settings" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">General Settings</h2>
                <p className="text-muted-foreground mb-6">
                  Platform configuration and preferences
                </p>
                
                <div className="space-y-6">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Platform Name</label>
                    <input
                      type="text"
                      defaultValue="Pegasus AI"
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-2 block">Support Email</label>
                    <input
                      type="email"
                      placeholder="support@pegasus-ai.com"
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background"
                    />
                  </div>

                  <Button className="bg-gradient-primary">Save Changes</Button>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="stats" className="animate-fade-in">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Total Users</p>
                  <p className="text-3xl font-bold">0</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Images Processed</p>
                  <p className="text-3xl font-bold">0</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Active Subscriptions</p>
                  <p className="text-3xl font-bold">0</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Revenue (This Month)</p>
                  <p className="text-3xl font-bold">$0</p>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
