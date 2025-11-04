import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const AdBanner = () => {
  const { user } = useAuth();
  const [showAd, setShowAd] = useState(true);
  const [isPaidUser, setIsPaidUser] = useState(false);

  useEffect(() => {
    const checkSubscription = async () => {
      if (!user) {
        setShowAd(true);
        return;
      }

      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('plan')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      setIsPaidUser(subscription?.plan !== 'free');
    };

    checkSubscription();
  }, [user]);

  if (!showAd || isPaidUser) return null;

  return (
    <Card className="fixed bottom-4 right-4 max-w-sm p-4 bg-gradient-card border-primary/20 shadow-lg z-50 animate-slide-up">
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6"
        onClick={() => setShowAd(false)}
      >
        <X className="h-4 w-4" />
      </Button>
      <div className="pr-8">
        <h3 className="font-bold text-sm mb-1">Nâng cấp Premium</h3>
        <p className="text-xs text-muted-foreground mb-3">
          Bỏ quảng cáo và mở khóa AI không giới hạn
        </p>
        <Button 
          size="sm" 
          className="bg-gradient-primary w-full"
          onClick={() => window.location.href = "/premium"}
        >
          Nâng cấp ngay
        </Button>
      </div>
    </Card>
  );
};