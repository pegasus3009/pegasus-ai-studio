import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { piAuthenticate, isPiBrowser } from "@/lib/pi";

interface Props {
  /** "login" creates/signs into a Pi-backed account, "link" attaches Pi to the current account */
  mode?: "login" | "link";
  onLinked?: (piUsername?: string) => void;
  className?: string;
  referralCode?: string;
}

const PiLogo = ({ className = "w-5 h-5 mr-3" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#7D4698" />
    <path
      d="M6.5 8.2h11M9.4 8.2v8.2M14.3 8.2v6.4c0 1 .5 1.6 1.4 1.6"
      stroke="#F6C244"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const PiSignInButton = ({ mode = "login", onLinked, className, referralCode }: Props) => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleClick = async () => {
    setLoading(true);
    try {
      const auth = await piAuthenticate();

      const { data, error } = await supabase.functions.invoke("pi-auth", {
        body: { accessToken: auth.accessToken, mode, ...(mode === "login" && referralCode ? { referralCode } : {}) },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      if (mode === "link") {
        toast.success(`Đã liên kết ví Pi${data?.pi_username ? ` @${data.pi_username}` : ""}`);
        onLinked?.(data?.pi_username);
        return;
      }

      const { error: otpError } = await supabase.auth.verifyOtp({
        type: "magiclink",
        token_hash: data.token_hash,
      });
      if (otpError) throw otpError;

      toast.success(`Xin chào${data?.pi_username ? ` @${data.pi_username}` : ""}!`);
      if (data?.referral_applied) toast.success("Đã áp dụng mã giới thiệu và cộng thưởng cho bạn và người mời.");
      if (data?.referral_error) toast.error("Đăng nhập thành công nhưng chưa nhận được thưởng giới thiệu. Vui lòng báo lỗi cho quản trị viên.");
      navigate("/");
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      if (!isPiBrowser()) {
        toast.error("Vui lòng mở trang này trong Pi Browser để đăng nhập bằng Pi.");
      } else {
        toast.error(msg || "Đăng nhập Pi thất bại");
      }
      console.error("[Pi sign-in]", e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={handleClick}
      disabled={loading}
      variant="outline"
      size="lg"
      className={className ?? "w-full border-[#7D4698]/40 hover:bg-[#7D4698]/10"}
    >
      {loading ? <Loader2 className="w-5 h-5 mr-3 animate-spin" /> : <PiLogo />}
      {mode === "link" ? "Liên kết ví Pi Network" : "Tiếp tục với Pi Network"}
    </Button>
  );
};

export default PiSignInButton;
