// Pi Network SDK helper
declare global {
  interface Window {
    Pi?: any;
  }
}

const SDK_URL = "https://sdk.minepi.com/pi-sdk.js";
// Testnet while the app is in Pi Develop sandbox mode
export const PI_SANDBOX = true;

let loadPromise: Promise<any> | null = null;

export function isPiBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /PiBrowser/i.test(navigator.userAgent) || typeof window !== "undefined" && !!window.Pi;
}

export function loadPiSdk(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.Pi) return Promise.resolve(window.Pi);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_URL}"]`);
    const script = existing ?? document.createElement("script");
    const onLoad = () => {
      if (window.Pi) {
        try {
          window.Pi.init({ version: "2.0", sandbox: PI_SANDBOX });
        } catch (e) {
          console.warn("[Pi] init warning", e);
        }
        resolve(window.Pi);
      } else {
        reject(new Error("Pi SDK không khả dụng"));
      }
    };
    script.addEventListener("load", onLoad);
    script.addEventListener("error", () => reject(new Error("Không tải được Pi SDK")));
    if (!existing) {
      script.src = SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    } else if (window.Pi) {
      onLoad();
    }
  });

  return loadPromise;
}

export interface PiAuthResult {
  accessToken: string;
  user: { uid: string; username?: string };
}

export async function piAuthenticate(): Promise<PiAuthResult> {
  const Pi = await loadPiSdk();
  const onIncompletePaymentFound = (payment: any) => {
    console.log("[Pi] incomplete payment", payment?.identifier);
  };
  return await Pi.authenticate(["username", "payments"], onIncompletePaymentFound);
}
