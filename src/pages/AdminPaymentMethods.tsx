import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { toast } from "sonner";
import { PiRateSettings } from "@/components/PiRateSettings";
import { Building2, CreditCard, QrCode, Coins, Loader2 } from "lucide-react";

interface PaymentMethod {
  id: string;
  payment_method: string;
  is_enabled: boolean;
}

const paymentMethodConfig = {
  bank_transfer: {
    name: "Chuyển khoản ngân hàng",
    icon: Building2,
    description: "Thanh toán qua chuyển khoản ngân hàng"
  },
  vnpay: {
    name: "VNPay",
    icon: CreditCard,
    description: "Cổng thanh toán VNPay"
  },
  vietqr: {
    name: "VietQR",
    icon: QrCode,
    description: "Thanh toán qua VietQR"
  },
  crypto: {
    name: "Crypto",
    icon: Coins,
    description: "Thanh toán bằng tiền điện tử"
  },
  payos: {
    name: "PayOS",
    icon: CreditCard,
    description: "Cổng thanh toán PayOS"
  },
  pi: {
    name: "Pi Network",
    icon: Coins,
    description: "Thanh toán bằng Pi trong Pi Browser"
  }
};

export default function AdminPaymentMethods() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [loading, setLoading] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate("/");
      return;
    }

    if (!adminLoading && isAdmin && user) {
      fetchMethods();
    }
  }, [isAdmin, adminLoading, user, navigate]);

  const fetchMethods = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("id, payment_method, is_enabled")
        .order("payment_method");

      if (error) throw error;

      setMethods(data || []);
    } catch (error) {
      console.error("Error fetching payment methods:", error);
      toast.error("Không thể tải danh sách phương thức thanh toán");
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (methodId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("payment_settings")
        .update({ is_enabled: !currentStatus })
        .eq("id", methodId);

      if (error) throw error;

      setMethods(prev =>
        prev.map(m =>
          m.id === methodId ? { ...m, is_enabled: !currentStatus } : m
        )
      );

      toast.success(
        !currentStatus
          ? "Đã bật phương thức thanh toán"
          : "Đã tắt phương thức thanh toán"
      );
    } catch (error) {
      console.error("Error updating payment method:", error);
      toast.error("Có lỗi xảy ra khi cập nhật");
    }
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Quản lý phương thức thanh toán</h1>
          <p className="text-muted-foreground mt-2">
            Bật hoặc tắt các phương thức thanh toán có sẵn trên hệ thống
          </p>
        </div>

        <div className="grid gap-4">
          {methods.map((method) => {
            const config = paymentMethodConfig[method.payment_method as keyof typeof paymentMethodConfig];
            const Icon = config?.icon || CreditCard;

            return (
              <Card key={method.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">
                          {config?.name || method.payment_method}
                        </CardTitle>
                        <CardDescription>
                          {config?.description || `Phương thức ${method.payment_method}`}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Label
                        htmlFor={`toggle-${method.id}`}
                        className={method.is_enabled ? "text-green-600 font-medium" : "text-muted-foreground"}
                      >
                        {method.is_enabled ? "Đang bật" : "Đang tắt"}
                      </Label>
                      <Switch
                        id={`toggle-${method.id}`}
                        checked={method.is_enabled}
                        onCheckedChange={() => handleToggle(method.id, method.is_enabled)}
                      />
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>

        <PiRateSettings />

        {methods.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Không có phương thức thanh toán nào
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}
