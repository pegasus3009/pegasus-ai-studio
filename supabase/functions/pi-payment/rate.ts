// Tỷ giá Pi theo thị trường: làm mới tối đa mỗi ngày một lần, khi có người xem giá gói.
export const RATE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const PRICE_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd';

export function isRateStale(updatedAt: string | null | undefined, now = Date.now()): boolean {
  const t = updatedAt ? Date.parse(updatedAt) : NaN;
  return !Number.isFinite(t) || now - t >= RATE_MAX_AGE_MS;
}

// Chỉ nhận giá hợp lý; giá lỗi hoặc bất thường thì giữ tỷ giá cũ.
export function parseMarketRate(payload: unknown): number | null {
  const usd = Number((payload as { 'pi-network'?: { usd?: unknown } } | null)?.['pi-network']?.usd);
  if (!Number.isFinite(usd) || usd < 0.0001 || usd > 1000) return null;
  return Math.round(usd * 1e6) / 1e6;
}

export async function fetchMarketRate(fetchImpl: typeof fetch = fetch): Promise<number | null> {
  try {
    const res = await fetchImpl(PRICE_URL, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return parseMarketRate(await res.json());
  } catch {
    return null;
  }
}

// Số Pi mà Pi báo cho giao dịch được chấp nhận nếu lệch không quá 5% so với giá gói theo tỷ giá hiện tại
// (tỷ giá có thể vừa được làm mới giữa lúc báo giá và lúc duyệt).
export const QUOTE_TOLERANCE = 0.05;
export function amountMatchesQuote(paidPi: number, expectedPi: number): boolean {
  if (!Number.isFinite(paidPi) || !Number.isFinite(expectedPi) || paidPi <= 0 || expectedPi <= 0) return false;
  return Math.abs(paidPi - expectedPi) <= expectedPi * QUOTE_TOLERANCE + 0.0001;
}
