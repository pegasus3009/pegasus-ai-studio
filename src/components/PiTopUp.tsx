import { useEffect, useState } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Star, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { payWithPi } from "@/lib/pi";

interface Pkg {
  id: string;
  name: string;
  credits: number;
  bonus_percentage: number;
  is_popular: boolean;
  amountPi?: number;
}

/** Mua credit bằng Pi (U2A) — chỉ hiển thị giá bằng Pi, dùng trong Pi Browser. */
export function PiTopUp({ onPaid }: { onPaid?: () => void }) {
  const [pkgs, setPkgs] = useState<Pkg[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("credit_packages")
        .select("id,name,credits,bonus_percentage,is_popular")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      const list = (data ?? []) as Pkg[];
      const quoted = await Promise.all(
        list.map(async (p) => {
          const { data: q } = await supabase.functions.invoke("pi-payment", { body: { action: "quote", packageId: p.id } });
          return { ...p, amountPi: typeof q?.amountPi === "number" ? q.amountPi : undefined };
        }),
      );
      setPkgs(quoted.filter((p) => p.amountPi && p.amountPi > 0));
      setLoading(false);
    })().catch(() => setLoading(false));
  }, []);

  const buy = async (p: Pkg) => {
    if (!p.amountPi) return;
    setPaying(p.id);
    setStatus("");
    try {
      const total = p.credits + Math.floor((p.credits * p.bonus_percentage) / 100);
      const r = await payWithPi({
        amount: p.amountPi,
        memo: `Pegasus AI: ${total} credits`,
        packageId: p.id,
        onStatus: (s) =>
          setStatus(
            s === "approving" ? "Đang duyệt giao dịch… / Approving…" : s === "completing" ? "Đang xác nhận trên blockchain… / Confirming…" : "",
          ),
      });
      if (r === "done") {
        toast.success(`Đã cộng ${total} credits. Cảm ơn bạn! / Credits added.`);
        onPaid?.();
      } else {
        toast.info("Đã huỷ thanh toán / Payment cancelled");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Thanh toán Pi thất bại / Pi payment failed");
    } finally {
      setPaying(null);
      setStatus("");
    }
  };

  if (loading)
    return (
      <div className="flex justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải gói credit… / Loading…
      </div>
    );
  if (!pkgs.length) return <p className="py-12 text-center text-muted-foreground">Chưa có gói credit nào. / No credit packages yet.</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {pkgs.map((p) => {
          const bonus = Math.floor((p.credits * p.bonus_percentage) / 100);
          return (
            <Card key={p.id} className={p.is_popular ? "border-primary ring-1 ring-primary" : ""}>
              <CardHeader className="relative pb-2">
                {p.is_popular && (
                  <Badge className="absolute -top-3 right-4">
                    <Star className="mr-1 h-3 w-3" /> Phổ biến / Popular
                  </Badge>
                )}
                <CardTitle>{p.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold">{p.credits + bonus}</span>
                  <span className="text-muted-foreground">credits</span>
                </div>
                {bonus > 0 && <p className="text-sm text-primary">+{bonus} bonus</p>}
                <p className="pt-2 text-2xl font-semibold">{p.amountPi} π</p>
              </CardContent>
              <CardFooter>
                <Button className="w-full" disabled={!!paying} onClick={() => buy(p)}>
                  {paying === p.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />}
                  Thanh toán bằng Pi / Pay with Pi
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
      {status && <p className="text-center text-sm text-muted-foreground">{status}</p>}
      <p className="text-center text-xs text-muted-foreground">
        Credit chỉ dùng trong ứng dụng, không quy đổi ngược ra Pi. / Credits are for in-app use only and cannot be converted back to Pi.
      </p>
    </div>
  );
}

export default PiTopUp;
