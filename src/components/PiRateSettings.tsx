import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Tỷ giá Pi — chỉ admin đọc và sửa được (RLS trên pi_settings). */
export function PiRateSettings() {
  const [rate, setRate] = useState("");
  const [network, setNetwork] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from("pi_settings")
      .select("usd_per_pi, network")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error("Không tải được tỷ giá Pi");
        if (data) {
          setRate(String(data.usd_per_pi));
          setNetwork(data.network);
        }
        setLoading(false);
      });
  }, []);

  const save = async () => {
    const value = Number(rate);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Tỷ giá phải là số lớn hơn 0");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("pi_settings")
      .update({ usd_per_pi: value, updated_at: new Date().toISOString() })
      .eq("id", 1)
      .select("usd_per_pi");
    setSaving(false);
    if (error || !data?.length) toast.error("Không lưu được tỷ giá Pi");
    else toast.success("Đã lưu tỷ giá Pi");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Tỷ giá Pi</CardTitle>
        <CardDescription>
          1 Pi đổi được bao nhiêu USD. Giá gói credit bằng Pi được tính từ tỷ giá này.
          {network && ` Mạng hiện tại: ${network}.`}
          {" Tỷ giá tự cập nhật theo giá thị trường mỗi ngày; số bạn nhập tay chỉ giữ đến lần cập nhật kế tiếp."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : (
          <div className="flex items-end gap-3">
            <div className="flex-1 space-y-1">
              <Label htmlFor="pi-rate">USD cho 1 Pi</Label>
              <Input id="pi-rate" type="number" min="0" step="0.0001" value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Lưu
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default PiRateSettings;
