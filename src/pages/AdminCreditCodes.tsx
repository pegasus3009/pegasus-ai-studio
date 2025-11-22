import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Copy, Trash2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface CreditCode {
  id: string;
  code: string;
  credit_amount: number;
  max_uses: number;
  current_uses: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export default function AdminCreditCodes() {
  const { loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [codes, setCodes] = useState<CreditCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newCode, setNewCode] = useState({
    code: '',
    credit_amount: '',
    max_uses: '1',
    expires_at: '',
  });

  useEffect(() => {
    if (!adminLoading) {
      fetchCodes();
    }
  }, [adminLoading]);

  const fetchCodes = async () => {
    try {
      const { data, error } = await supabase
        .from('credit_codes')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCodes(data || []);
    } catch (error) {
      console.error('Error fetching codes:', error);
      toast.error(t('admin.error_occurred', 'Unable to load credit codes'));
    } finally {
      setLoading(false);
    }
  };

  const generateRandomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 12; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
      if ((i + 1) % 4 === 0 && i < 11) code += '-';
    }
    return code;
  };

  const handleCreateCode = async () => {
    if (!newCode.code || !newCode.credit_amount) {
      toast.error(t('admin.error_occurred', 'Please fill in all information'));
      return;
    }

    try {
      const { error } = await supabase
        .from('credit_codes')
        .insert({
          code: newCode.code,
          credit_amount: parseInt(newCode.credit_amount),
          max_uses: parseInt(newCode.max_uses),
          expires_at: newCode.expires_at || null,
        });

      if (error) throw error;

      toast.success(t('admin.code_created', 'Credit code created'));
      setDialogOpen(false);
      setNewCode({ code: '', credit_amount: '', max_uses: '1', expires_at: '' });
      fetchCodes();
    } catch (error: any) {
      console.error('Error creating code:', error);
      if (error.code === '23505') {
        toast.error(t('admin.error_occurred', 'This code already exists'));
      } else {
        toast.error(t('admin.error_occurred', 'Unable to create credit code'));
      }
    }
  };

  const handleDeleteCode = async (id: string) => {
    if (!confirm(t('admin.delete_code_confirm', 'Are you sure you want to delete this code?'))) return;

    try {
      const { error } = await supabase
        .from('credit_codes')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast.success(t('admin.code_deleted', 'Credit code deleted'));
      fetchCodes();
    } catch (error) {
      console.error('Error deleting code:', error);
      toast.error(t('admin.delete_failed', 'Unable to delete'));
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('credit_codes')
        .update({ is_active: !currentStatus })
        .eq('id', id);

      if (error) throw error;

      toast.success(t('admin.save_success', 'Settings saved'));
      fetchCodes();
    } catch (error) {
      console.error('Error toggling code status:', error);
      toast.error(t('admin.save_error', 'Unable to update status'));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t('common.copied', 'Copied'));
  };

  if (adminLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>{t('admin.loading', 'Loading...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold mb-2">{t('admin.credit_code_management')}</h1>
              <p className="text-muted-foreground">{t('admin_credit_codes.subtitle')}</p>
            </div>
            
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-primary">
                  <Plus className="w-4 h-4 mr-2" />
                  {t('admin_credit_codes.create_new')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('admin_credit_codes.create_dialog_title')}</DialogTitle>
                </DialogHeader>
                
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="code">{t('admin_credit_codes.code_label')}</Label>
                    <div className="flex gap-2">
                      <Input
                        id="code"
                        placeholder="XXXX-XXXX-XXXX"
                        value={newCode.code}
                        onChange={(e) => setNewCode({ ...newCode, code: e.target.value.toUpperCase() })}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setNewCode({ ...newCode, code: generateRandomCode() })}
                      >
                        {t('admin_credit_codes.generate_random')}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="amount">{t('admin_credit_codes.amount_label')}</Label>
                    <Input
                      id="amount"
                      type="number"
                      placeholder="10"
                      value={newCode.credit_amount}
                      onChange={(e) => setNewCode({ ...newCode, credit_amount: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="maxUses">{t('admin_credit_codes.max_uses_label')}</Label>
                    <Input
                      id="maxUses"
                      type="number"
                      placeholder="1"
                      value={newCode.max_uses}
                      onChange={(e) => setNewCode({ ...newCode, max_uses: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="expires">{t('admin_credit_codes.expires_label')}</Label>
                    <Input
                      id="expires"
                      type="datetime-local"
                      value={newCode.expires_at}
                      onChange={(e) => setNewCode({ ...newCode, expires_at: e.target.value })}
                    />
                  </div>

                  <Button onClick={handleCreateCode} className="w-full">
                    {t('admin_credit_codes.create_button')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-4">
            {codes.map((code) => (
              <Card key={code.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <code className="text-lg font-mono font-bold">{code.code}</code>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyToClipboard(code.code)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <Badge variant={code.is_active ? 'default' : 'secondary'}>
                        {code.is_active ? t('admin_credit_codes.active') : t('admin_credit_codes.disabled')}
                      </Badge>
                    </div>
                    
                    <div className="text-sm text-muted-foreground">
                      <span className="mr-4">{t('admin_credit_codes.credit')}: {code.credit_amount}</span>
                      <span className="mr-4">{t('admin_credit_codes.used')}: {code.current_uses}/{code.max_uses}</span>
                      {code.expires_at && (
                        <span>{t('admin_credit_codes.expires')}: {new Date(code.expires_at).toLocaleDateString('vi-VN')}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleActive(code.id, code.is_active)}
                    >
                      {code.is_active ? t('admin_credit_codes.deactivate') : t('admin_credit_codes.activate')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteCode(code.id)}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {codes.length === 0 && (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">{t('admin_credit_codes.no_codes')}</p>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
