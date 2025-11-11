import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCredits } from "@/hooks/useCredits";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Coins } from "lucide-react";

export const CreditAlertDialog = () => {
  const { credits } = useCredits();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Check if user has no credits and show dialog
    if (credits.available_credits === 0 && credits.total_credits > 0) {
      setOpen(true);
    }
  }, [credits.available_credits, credits.total_credits]);

  const handleNavigateToCredits = () => {
    setOpen(false);
    navigate('/credits-dashboard');
  };

  const handleClose = () => {
    setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-primary/10">
              <Coins className="w-12 h-12 text-primary" />
            </div>
          </div>
          <AlertDialogTitle className="text-center text-2xl">
            Bạn đã hết credits! 💳
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center text-base">
            Bạn cần nạp thêm credits để tiếp tục sử dụng các tính năng của Pegasus AI.
            <br />
            <br />
            💰 Mua gói credits với giá ưu đãi
            <br />
            🎁 Nhận 5 credits miễn phí mỗi ngày
            <br />
            👥 Giới thiệu bạn bè nhận thưởng 20 credits
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel onClick={handleClose}>
            Để sau
          </AlertDialogCancel>
          <AlertDialogAction onClick={handleNavigateToCredits} className="bg-primary">
            Nạp Credits Ngay
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
