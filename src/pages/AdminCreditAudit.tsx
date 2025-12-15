import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  AlertTriangle, 
  Users, 
  Gift, 
  CreditCard, 
  Search,
  Shield,
  TrendingUp,
  Eye,
  Ban,
  RefreshCw
} from "lucide-react";

interface SuspiciousUser {
  user_id: string;
  email: string;
  full_name: string | null;
  total_credits: number;
  used_credits: number;
  available_credits: number;
  free_credits_received: number;
  paid_credits: number;
  referral_credits: number;
  code_credits: number;
  has_payment: boolean;
  account_age_days: number;
}

interface CreditStats {
  total_free_given: number;
  total_paid: number;
  total_referral: number;
  total_code: number;
  users_without_payment: number;
}

const AdminCreditAudit = () => {
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const navigate = useNavigate();
  
  const [suspiciousUsers, setSuspiciousUsers] = useState<SuspiciousUser[]>([]);
  const [stats, setStats] = useState<CreditStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTab, setSelectedTab] = useState("suspicious");
  const [deductAmounts, setDeductAmounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate('/');
    }
  }, [isAdmin, adminLoading, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch suspicious users
      const { data: users, error: usersError } = await supabase
        .rpc('get_suspicious_credit_users');
      
      if (usersError) throw usersError;
      setSuspiciousUsers(users || []);

      // Fetch stats
      const { data: transactions, error: transError } = await supabase
        .from('credit_transactions')
        .select('amount, transaction_type, user_id');
      
      if (transError) throw transError;

      const { data: payments, error: payError } = await supabase
        .from('payment_transactions')
        .select('user_id')
        .eq('status', 'completed');
      
      if (payError) throw payError;

      const paidUserIds = new Set(payments?.map(p => p.user_id) || []);
      const allUserIds = new Set(transactions?.map(t => t.user_id) || []);

      const statsCalc: CreditStats = {
        total_free_given: transactions?.filter(t => 
          ['daily', 'daily_login', 'welcome', 'leaderboard'].includes(t.transaction_type)
        ).reduce((sum, t) => sum + t.amount, 0) || 0,
        total_paid: transactions?.filter(t => 
          t.transaction_type === 'purchase'
        ).reduce((sum, t) => sum + t.amount, 0) || 0,
        total_referral: transactions?.filter(t => 
          ['referral_signup', 'referral_topup_bonus'].includes(t.transaction_type)
        ).reduce((sum, t) => sum + t.amount, 0) || 0,
        total_code: transactions?.filter(t => 
          t.transaction_type === 'bonus'
        ).reduce((sum, t) => sum + t.amount, 0) || 0,
        users_without_payment: Array.from(allUserIds).filter(id => !paidUserIds.has(id)).length
      };

      setStats(statsCalc);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load audit data');
    }
    setLoading(false);
  };

  const deductCredits = async (userId: string, amount: number) => {
    try {
      const { data, error } = await supabase.rpc('deduct_credit', {
        _user_id: userId,
        _amount: amount,
        _reference_id: `admin_audit_${Date.now()}`
      });
      
      if (error) {
        console.error('RPC error:', error);
        throw error;
      }
      
      if (data === false) {
        toast.error('Không thể trừ credits - số dư không đủ');
        return;
      }
      
      toast.success(`Đã trừ ${amount} credits`);
      fetchData();
    } catch (error: any) {
      console.error('Error deducting credits:', error);
      toast.error(error?.message || 'Failed to deduct credits');
    }
  };

  const filteredUsers = suspiciousUsers.filter(user => 
    user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (adminLoading || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Credit Audit Dashboard</h1>
            <p className="text-muted-foreground">Monitor credit distribution and detect abuse</p>
          </div>
          <Button onClick={fetchData} variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Gift className="w-8 h-8 text-green-500" />
                <div>
                  <p className="text-sm text-muted-foreground">Free Credits Given</p>
                  <p className="text-2xl font-bold">{stats?.total_free_given.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <CreditCard className="w-8 h-8 text-blue-500" />
                <div>
                  <p className="text-sm text-muted-foreground">Paid Credits</p>
                  <p className="text-2xl font-bold">{stats?.total_paid.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Users className="w-8 h-8 text-purple-500" />
                <div>
                  <p className="text-sm text-muted-foreground">Referral Credits</p>
                  <p className="text-2xl font-bold">{stats?.total_referral.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <TrendingUp className="w-8 h-8 text-orange-500" />
                <div>
                  <p className="text-sm text-muted-foreground">Code Credits</p>
                  <p className="text-2xl font-bold">{stats?.total_code.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-destructive">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-8 h-8 text-destructive" />
                <div>
                  <p className="text-sm text-muted-foreground">Users No Payment</p>
                  <p className="text-2xl font-bold">{stats?.users_without_payment}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList>
            <TabsTrigger value="suspicious">
              <AlertTriangle className="w-4 h-4 mr-2" />
              Suspicious Users ({suspiciousUsers.length})
            </TabsTrigger>
            <TabsTrigger value="summary">
              <Shield className="w-4 h-4 mr-2" />
              Policy Summary
            </TabsTrigger>
          </TabsList>

          <TabsContent value="suspicious" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>High Credit Users Without Payment</CardTitle>
                <CardDescription>Users with 30+ available credits who haven't made a purchase</CardDescription>
                <div className="flex items-center gap-2 mt-4">
                  <Search className="w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by email or name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="max-w-sm"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead>Free</TableHead>
                      <TableHead>Referral</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Paid</TableHead>
                      <TableHead>Age</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => (
                      <TableRow key={user.user_id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{user.full_name || 'Unknown'}</p>
                            <p className="text-sm text-muted-foreground">{user.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={user.available_credits > 100 ? "destructive" : "secondary"}>
                            {user.available_credits}
                          </Badge>
                        </TableCell>
                        <TableCell>{user.free_credits_received}</TableCell>
                        <TableCell>
                          {user.referral_credits > 0 && (
                            <Badge variant="outline" className="bg-purple-500/10">
                              {user.referral_credits}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {user.code_credits > 0 && (
                            <Badge variant="outline" className="bg-orange-500/10">
                              {user.code_credits}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {user.has_payment ? (
                            <Badge className="bg-green-500">{user.paid_credits}</Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">0</Badge>
                          )}
                        </TableCell>
                        <TableCell>{user.account_age_days}d</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => navigate(`/admin/users?search=${user.email}`)}
                            >
                              <Eye className="w-3 h-3" />
                            </Button>
                            {!user.has_payment && (
                              <>
                                <Input
                                  type="number"
                                  min={1}
                                  max={user.available_credits}
                                  placeholder="Credits"
                                  className="w-20 h-8 text-sm"
                                  value={deductAmounts[user.user_id] || ''}
                                  onChange={(e) => setDeductAmounts(prev => ({
                                    ...prev,
                                    [user.user_id]: Math.min(parseInt(e.target.value) || 0, user.available_credits)
                                  }))}
                                />
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={!deductAmounts[user.user_id] || deductAmounts[user.user_id] < 1}
                                  onClick={() => {
                                    const amount = deductAmounts[user.user_id];
                                    if (confirm(`Deduct ${amount} credits from ${user.email}?`)) {
                                      deductCredits(user.user_id, amount);
                                      setDeductAmounts(prev => ({ ...prev, [user.user_id]: 0 }));
                                    }
                                  }}
                                >
                                  <Ban className="w-3 h-3" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredUsers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          No suspicious users found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="summary">
            <Card>
              <CardHeader>
                <CardTitle>Credit Policy Summary</CardTitle>
                <CardDescription>Current reward rates and limits</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 border rounded-lg">
                      <h3 className="font-semibold text-green-600 mb-2">✅ Active Policies</h3>
                      <ul className="space-y-2 text-sm">
                        <li>• Referral signup bonus: <strong>5 credits</strong> (was 20)</li>
                        <li>• Referral topup bonus: <strong>10%</strong> (was 20%, max 50)</li>
                        <li>• Daily login max: <strong>3 credits</strong> (was 5)</li>
                        <li>• Leaderboard #1 reward: <strong>25 credits</strong> (was 50)</li>
                        <li>• Daily free claim: <strong>3 credits</strong></li>
                      </ul>
                    </div>
                    
                    <div className="p-4 border rounded-lg">
                      <h3 className="font-semibold text-blue-600 mb-2">🛡️ Fraud Prevention</h3>
                      <ul className="space-y-2 text-sm">
                        <li>• IP check on referral bonus</li>
                        <li>• Block bonus if IP has 3+ accounts in 7 days</li>
                        <li>• Auto fraud alert on suspicious referrals</li>
                        <li>• High-use credit codes deactivated</li>
                      </ul>
                    </div>

                    <div className="p-4 border rounded-lg">
                      <h3 className="font-semibold text-orange-600 mb-2">📊 Monthly Free Credit Cap</h3>
                      <ul className="space-y-2 text-sm">
                        <li>• Daily login (30 days × 3): ~90 credits</li>
                        <li>• Daily claim (30 days × 3): ~90 credits</li>
                        <li>• Leaderboard (4 weeks × 25): ~100 credits</li>
                        <li>• <strong>Max free/month: ~280 credits</strong></li>
                      </ul>
                    </div>

                    <div className="p-4 border rounded-lg border-destructive">
                      <h3 className="font-semibold text-destructive mb-2">⚠️ Watch List</h3>
                      <ul className="space-y-2 text-sm">
                        <li>• Users with {'>'}100 free credits, no payment</li>
                        <li>• Multiple referrals from same IP</li>
                        <li>• Credit code abuse patterns</li>
                        <li>• Rapid credit burning (bot detection)</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminCreditAudit;
