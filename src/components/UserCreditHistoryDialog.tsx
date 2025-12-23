import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, TrendingUp, TrendingDown, Coins } from 'lucide-react';

interface CreditTransaction {
  id: string;
  amount: number;
  transaction_type: string;
  description: string | null;
  created_at: string;
  reference_id: string | null;
}

interface UserCreditHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  userName: string | null;
  userEmail: string | null;
}

const TRANSACTION_TYPE_LABELS: Record<string, { label: string; labelVi: string; color: string }> = {
  purchase: { label: 'Purchase', labelVi: 'Mua credits', color: 'bg-green-500' },
  usage: { label: 'Usage', labelVi: 'Sử dụng', color: 'bg-red-500' },
  daily_login: { label: 'Daily Login', labelVi: 'Điểm danh', color: 'bg-blue-500' },
  daily_free: { label: 'Daily Free', labelVi: 'Credits miễn phí', color: 'bg-blue-400' },
  welcome_bonus: { label: 'Welcome Bonus', labelVi: 'Thưởng chào mừng', color: 'bg-purple-500' },
  referral_bonus: { label: 'Referral Bonus', labelVi: 'Thưởng giới thiệu', color: 'bg-pink-500' },
  quest_reward: { label: 'Quest Reward', labelVi: 'Thưởng nhiệm vụ', color: 'bg-yellow-500' },
  badge_reward: { label: 'Badge Reward', labelVi: 'Thưởng huy hiệu', color: 'bg-orange-500' },
  admin_adjustment: { label: 'Admin Adjustment', labelVi: 'Admin điều chỉnh', color: 'bg-gray-500' },
  code_redemption: { label: 'Code Redemption', labelVi: 'Nhập mã', color: 'bg-cyan-500' },
  leaderboard_reward: { label: 'Leaderboard', labelVi: 'Thưởng BXH', color: 'bg-amber-500' },
  refund: { label: 'Refund', labelVi: 'Hoàn tiền', color: 'bg-emerald-500' },
  image_generation: { label: 'Image Generation', labelVi: 'Tạo ảnh', color: 'bg-red-400' },
  image_processing: { label: 'Image Processing', labelVi: 'Xử lý ảnh', color: 'bg-red-400' },
  style_transfer: { label: 'Style Transfer', labelVi: 'Chuyển style', color: 'bg-red-400' },
  background_removal: { label: 'Background Removal', labelVi: 'Xóa nền', color: 'bg-red-400' },
  face_enhancement: { label: 'Face Enhancement', labelVi: 'Nâng cấp khuôn mặt', color: 'bg-red-400' },
  couple_photo: { label: 'Couple Photo', labelVi: 'Ảnh đôi', color: 'bg-red-400' },
  fun_map: { label: 'Fun Map', labelVi: 'Bản đồ vui', color: 'bg-red-400' },
  manga_comic: { label: 'Manga/Comic', labelVi: 'Manga/Comic', color: 'bg-red-400' },
  batch_processing: { label: 'Batch Processing', labelVi: 'Xử lý hàng loạt', color: 'bg-red-400' },
  video_generation: { label: 'Video Generation', labelVi: 'Tạo video', color: 'bg-red-400' },
};

export default function UserCreditHistoryDialog({
  open,
  onOpenChange,
  userId,
  userName,
  userEmail
}: UserCreditHistoryDialogProps) {
  const { t, language } = useLanguage();
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ totalEarned: 0, totalSpent: 0 });

  useEffect(() => {
    if (open && userId) {
      loadTransactions();
    }
  }, [open, userId]);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('credit_transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setTransactions(data || []);

      // Calculate summary
      let totalEarned = 0;
      let totalSpent = 0;
      (data || []).forEach(tx => {
        if (tx.amount > 0) {
          totalEarned += tx.amount;
        } else {
          totalSpent += Math.abs(tx.amount);
        }
      });
      setSummary({ totalEarned, totalSpent });
    } catch (error) {
      console.error('Error loading transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTransactionLabel = (type: string) => {
    const config = TRANSACTION_TYPE_LABELS[type];
    if (config) {
      return language === 'vi' ? config.labelVi : config.label;
    }
    return type;
  };

  const getTransactionColor = (type: string) => {
    return TRANSACTION_TYPE_LABELS[type]?.color || 'bg-gray-400';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-primary" />
            {t('admin.users.credit_history', 'Lịch sử Credit')}
          </DialogTitle>
          <div className="text-sm text-muted-foreground">
            <p className="font-medium">{userName || 'N/A'}</p>
            <p>{userEmail || 'N/A'}</p>
          </div>
        </DialogHeader>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
            <TrendingUp className="w-8 h-8 text-green-500" />
            <div>
              <p className="text-xs text-muted-foreground">{t('admin.users.total_earned', 'Tổng nhận')}</p>
              <p className="text-xl font-bold text-green-500">+{summary.totalEarned}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <TrendingDown className="w-8 h-8 text-red-500" />
            <div>
              <p className="text-xs text-muted-foreground">{t('admin.users.total_spent', 'Tổng dùng')}</p>
              <p className="text-xl font-bold text-red-500">-{summary.totalSpent}</p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            {t('admin.users.no_transactions', 'Chưa có giao dịch nào')}
          </div>
        ) : (
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.users.date', 'Ngày')}</TableHead>
                  <TableHead>{t('admin.users.type', 'Loại')}</TableHead>
                  <TableHead>{t('admin.users.description', 'Mô tả')}</TableHead>
                  <TableHead className="text-right">{t('admin.users.amount', 'Số lượng')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-sm whitespace-nowrap">
                      {new Date(tx.created_at).toLocaleString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant="secondary" 
                        className={`${getTransactionColor(tx.transaction_type)} text-white text-xs`}
                      >
                        {getTransactionLabel(tx.transaction_type)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                      {tx.description || '-'}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      <span className={tx.amount > 0 ? 'text-green-500' : 'text-red-500'}>
                        {tx.amount > 0 ? '+' : ''}{tx.amount}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}

        <div className="text-xs text-muted-foreground text-center pt-2 border-t">
          {t('admin.users.total_transactions', 'Tổng số giao dịch')}: {transactions.length}
        </div>
      </DialogContent>
    </Dialog>
  );
}
