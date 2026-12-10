// Pi Network SDK helper (Pi SDK 2.0)
import { supabase } from "@/integrations/supabase/client";

declare global {
  interface Window {
    Pi?: any;
  }
}

const SDK_URL = "https://sdk.minepi.com/pi-sdk.js";

/**
 * sandbox: true chỉ dùng khi chạy thử trên máy tính qua sandbox.minepi.com.
 * Trong Pi Browser (cả Testnet lẫn Mainnet) phải là false — mạng do app trên Developer Portal quyết định.
 * Đặt VITE_PI_SANDBOX=true nếu cần thử trên sandbox.
 */
export const PI_SANDBOX = String(import.meta.env.VITE_PI_SANDBOX ?? "false") === "true";

let loadPromise: Promise<any> | null = null;

/** Chỉ dựa vào User-Agent: window.Pi cũng tồn tại ở trình duyệt thường sau khi tải SDK. */
export function isPiBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /PiBrowser/i.test(navigator.userAgent);
}

export function loadPiSdk(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<any>((resolve, reject) => {
    const init = async () => {
      if (!window.Pi) return reject(new Error("Pi SDK không khả dụng / Pi SDK unavailable"));
      try {
        await window.Pi.init({ version: "2.0", sandbox: PI_SANDBOX });
        resolve(window.Pi);
      } catch (e) {
        reject(e);
      }
    };
    if (window.Pi) return void init();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_URL}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => void init());
    script.addEventListener("error", () => reject(new Error("Không tải được Pi SDK / Failed to load Pi SDK")));
    if (!existing) {
      script.src = SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    }
  }).catch((e) => {
    loadPromise = null; // cho phép thử lại
    throw e;
  });

  return loadPromise;
}

export interface PiPaymentDTO {
  identifier: string;
  amount: number;
  memo: string;
  metadata?: Record<string, unknown>;
  transaction?: { txid: string } | null;
}

/**
 * Giao dịch dở dang (người dùng thoát giữa chừng) phải được xử lý, nếu không Pi sẽ chặn giao dịch mới.
 * Gửi lên máy chủ: có txid → hoàn tất (+ cộng credit nếu hợp lệ); chưa có txid → huỷ.
 */
export async function handleIncompletePayment(payment: PiPaymentDTO) {
  try {
    await supabase.functions.invoke("pi-payment", { body: { action: "incomplete", paymentId: payment.identifier } });
  } catch (e) {
    console.warn("[Pi] incomplete payment handling failed", e);
  }
}

export interface PiAuthResult {
  accessToken: string;
  user: { uid: string; username?: string };
}

export async function piAuthenticate(): Promise<PiAuthResult> {
  const Pi = await loadPiSdk();
  return await Pi.authenticate(["username", "payments"], (p: PiPaymentDTO) => void handleIncompletePayment(p));
}

/** Thanh toán U2A: máy chủ duyệt (approve) rồi hoàn tất (complete) — PI_API_KEY chỉ ở máy chủ. */
export async function payWithPi(opts: {
  amount: number;
  memo: string;
  packageId: string;
  onStatus?: (s: "approving" | "completing" | "done" | "cancelled") => void;
}): Promise<"done" | "cancelled"> {
  const Pi = await loadPiSdk();
  // Đảm bảo quyền payments và dọn giao dịch dở dang trước khi tạo mới
  await Pi.authenticate(["username", "payments"], (p: PiPaymentDTO) => void handleIncompletePayment(p));

  return new Promise((resolve, reject) => {
    Pi.createPayment(
      { amount: opts.amount, memo: opts.memo, metadata: { packageId: opts.packageId, app: "photo.pi" } },
      {
        onReadyForServerApproval: async (paymentId: string) => {
          opts.onStatus?.("approving");
          const { data, error } = await supabase.functions.invoke("pi-payment", {
            body: { action: "approve", paymentId, packageId: opts.packageId },
          });
          if (error || data?.error) reject(new Error(data?.error || error?.message || "Duyệt giao dịch thất bại"));
        },
        onReadyForServerCompletion: async (paymentId: string, txid: string) => {
          opts.onStatus?.("completing");
          const { data, error } = await supabase.functions.invoke("pi-payment", { body: { action: "complete", paymentId, txid } });
          if (error || data?.error) return reject(new Error(data?.error || error?.message || "Hoàn tất giao dịch thất bại"));
          opts.onStatus?.("done");
          resolve("done");
        },
        onCancel: async (paymentId: string) => {
          await supabase.functions.invoke("pi-payment", { body: { action: "cancel", paymentId } }).catch(() => undefined);
          opts.onStatus?.("cancelled");
          resolve("cancelled");
        },
        onError: (error: Error) => reject(error),
      },
    );
  });
}
