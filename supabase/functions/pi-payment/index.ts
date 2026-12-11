import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { fetchMarketRate, isRateStale } from './rate.ts';

const PI_API = 'https://api.minepi.com/v2';

const BodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('quote'), packageId: z.string().uuid() }),
  z.object({ action: z.literal('approve'), paymentId: z.string().min(5).max(200), packageId: z.string().uuid() }),
  z.object({ action: z.literal('complete'), paymentId: z.string().min(5).max(200), txid: z.string().min(5).max(200) }),
  z.object({ action: z.literal('cancel'), paymentId: z.string().min(5).max(200) }),
  // Giao dịch dở dang do SDK báo (onIncompletePaymentFound): hoàn tất nếu đã có txid, ngược lại huỷ phía Pi
  z.object({ action: z.literal('incomplete'), paymentId: z.string().min(5).max(200) }),
]);

function piFetch(path: string, init: RequestInit = {}) {
  return fetch(`${PI_API}${path}`, {
    ...init,
    headers: { Authorization: `Key ${Deno.env.get('PI_API_KEY') ?? ''}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

const round = (n: number) => Math.round(n * 10000) / 10000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    if (!Deno.env.get('PI_API_KEY')) return json({ error: 'Pi chưa được cấu hình (thiếu PI_API_KEY)' }, 500);

    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Invalid request', details: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Bạn cần đăng nhập' }, 401);

    const { data: settings } = await admin.from('pi_settings').select('usd_per_pi, network, updated_at').eq('id', 1).single();
    let usdPerPi = Number(settings?.usd_per_pi ?? 1);

    // Làm mới tỷ giá theo thị trường tối đa mỗi ngày một lần, chỉ lúc báo giá
    // (không đổi giữa chừng một giao dịch đang duyệt). Lỗi lấy giá thì giữ tỷ giá cũ.
    if (body.action === 'quote' && isRateStale(settings?.updated_at)) {
      const marketRate = await fetchMarketRate();
      if (marketRate) {
        const { error: rateErr } = await admin.from('pi_settings')
          .update({ usd_per_pi: marketRate, updated_at: new Date().toISOString() }).eq('id', 1);
        if (rateErr) console.error('pi rate refresh failed', rateErr.message);
        else usdPerPi = marketRate;
      }
    }

    const getPackage = async (packageId: string) => {
      const { data: pkg } = await admin.from('credit_packages').select('*').eq('id', packageId).eq('is_active', true).single();
      if (!pkg) throw new Error('Gói credit không tồn tại');
      const amountPi = round(Number(pkg.price_usd) / usdPerPi);
      return { pkg, amountPi };
    };

    if (body.action === 'quote') {
      const { pkg, amountPi } = await getPackage(body.packageId);
      return json({ amountPi, usdPerPi, packageName: pkg.name, network: settings?.network ?? 'sandbox' });
    }

    if (body.action === 'approve') {
      const { pkg, amountPi } = await getPackage(body.packageId);

      // Verify payment with Pi servers
      const pRes = await piFetch(`/payments/${body.paymentId}`);
      if (!pRes.ok) return json({ error: 'Không tìm thấy giao dịch Pi' }, 404);
      const payment = await pRes.json();
      if (payment.user_uid) {
        const { data: link } = await admin.from('pi_accounts').select('user_id').eq('pi_uid', payment.user_uid).maybeSingle();
        if (link && link.user_id !== user.id) return json({ error: 'Ví Pi không khớp với tài khoản' }, 403);
      }
      if (Math.abs(Number(payment.amount) - amountPi) > 0.0001) {
        return json({ error: `Số Pi không khớp (cần ${amountPi} π)` }, 400);
      }

      // Idempotent: reuse pending tx for the same paymentId
      const { data: existing } = await admin.from('payment_transactions').select('id')
        .eq('bank_info->>pi_payment_id', body.paymentId).maybeSingle();
      if (!existing) {
        const { error: insErr } = await admin.from('payment_transactions').insert({
          user_id: user.id,
          transaction_type: 'credit_purchase',
          subscription_plan: pkg.name,
          credit_package_id: pkg.id,
          payment_method: 'pi',
          amount: amountPi,
          currency: 'PI',
          status: 'pending',
          bank_info: { pi_payment_id: body.paymentId, pi_user_uid: payment.user_uid ?? null, usd_per_pi: usdPerPi, price_usd: pkg.price_usd },
        });
        if (insErr) throw insErr;
      }

      const aRes = await piFetch(`/payments/${body.paymentId}/approve`, { method: 'POST' });
      if (!aRes.ok) return json({ error: 'Pi từ chối duyệt giao dịch', details: await aRes.text() }, 502);
      return json({ success: true });
    }

    const completeAndCredit = async (paymentId: string, txid: string) => {
      const { data: tx } = await admin.from('payment_transactions').select('*')
        .eq('bank_info->>pi_payment_id', paymentId).maybeSingle();
      if (!tx) return json({ error: 'Không tìm thấy giao dịch' }, 404);
      if (tx.user_id !== user.id) return json({ error: 'Không có quyền' }, 403);

      if (tx.status !== 'completed') {
        const cRes = await piFetch(`/payments/${paymentId}/complete`, { method: 'POST', body: JSON.stringify({ txid }) });
        if (!cRes.ok) return json({ error: 'Pi không xác nhận được giao dịch', details: await cRes.text() }, 502);
        const payment = await cRes.json();
        if (!payment?.status?.developer_completed && !payment?.status?.transaction_verified) {
          return json({ error: 'Giao dịch chưa được xác minh trên blockchain' }, 400);
        }
        const { error: upErr } = await admin.from('payment_transactions').update({
          status: 'completed',
          updated_at: new Date().toISOString(),
          bank_info: { ...(tx.bank_info ?? {}), pi_txid: txid, completed_at: new Date().toISOString() },
        }).eq('id', tx.id);
        if (upErr) throw upErr;
      }

      const { data: result, error: pErr } = await admin.functions.invoke('purchase-credits', { body: { transactionId: tx.id } });
      if (pErr) return json({ error: 'Không thể cộng credit, vui lòng liên hệ hỗ trợ', details: pErr }, 500);
      return json({ success: true, result });
    };

    if (body.action === 'complete') {
      return await completeAndCredit(body.paymentId, body.txid);
    }

    if (body.action === 'incomplete') {
      const pRes = await piFetch(`/payments/${body.paymentId}`);
      if (!pRes.ok) return json({ error: 'Không tìm thấy giao dịch Pi' }, 404);
      const payment = await pRes.json();
      // Chỉ xử lý giao dịch của chính ví Pi đã liên kết với tài khoản này
      const { data: link } = await admin.from('pi_accounts').select('user_id').eq('pi_uid', payment.user_uid).maybeSingle();
      if (!link || link.user_id !== user.id) return json({ error: 'Ví Pi không khớp với tài khoản' }, 403);

      const txid: string | undefined = payment?.transaction?.txid;
      if (!txid) {
        // Chưa lên blockchain: huỷ phía Pi để người dùng tạo giao dịch mới
        if (!payment?.status?.cancelled && !payment?.status?.user_cancelled) {
          await piFetch(`/payments/${body.paymentId}/cancel`, { method: 'POST' });
        }
        await admin.from('payment_transactions').update({ status: 'failed', updated_at: new Date().toISOString() })
          .eq('bank_info->>pi_payment_id', body.paymentId).eq('user_id', user.id).eq('status', 'pending');
        return json({ success: true, resolved: 'cancelled' });
      }

      const { data: tx } = await admin.from('payment_transactions').select('id')
        .eq('bank_info->>pi_payment_id', body.paymentId).maybeSingle();
      if (!tx) {
        // Đã trả trên blockchain nhưng chưa có bản ghi (máy chủ chưa kịp duyệt): tạo bản ghi nếu khớp gói và số Pi
        const packageId = String(payment?.metadata?.packageId ?? '');
        const parsedId = z.string().uuid().safeParse(packageId);
        if (!parsedId.success) {
          const cRes = await piFetch(`/payments/${body.paymentId}/complete`, { method: 'POST', body: JSON.stringify({ txid }) });
          console.error('[pi-payment] incomplete without package', body.paymentId, cRes.status);
          return json({ success: true, resolved: 'completed_without_credit', note: 'Liên hệ hỗ trợ để được cộng credit' });
        }
        const { pkg, amountPi } = await getPackage(parsedId.data);
        if (Math.abs(Number(payment.amount) - amountPi) > 0.0001) {
          await piFetch(`/payments/${body.paymentId}/complete`, { method: 'POST', body: JSON.stringify({ txid }) });
          console.error('[pi-payment] incomplete amount mismatch', body.paymentId, payment.amount, amountPi);
          return json({ success: true, resolved: 'completed_without_credit', note: 'Số Pi không khớp gói, liên hệ hỗ trợ' });
        }
        const { error: insErr } = await admin.from('payment_transactions').insert({
          user_id: user.id,
          transaction_type: 'credit_purchase',
          subscription_plan: pkg.name,
          credit_package_id: pkg.id,
          payment_method: 'pi',
          amount: amountPi,
          currency: 'PI',
          status: 'pending',
          bank_info: { pi_payment_id: body.paymentId, pi_user_uid: payment.user_uid ?? null, usd_per_pi: usdPerPi, price_usd: pkg.price_usd, recovered: true },
        });
        if (insErr) throw insErr;
      }
      return await completeAndCredit(body.paymentId, txid);
    }

    if (body.action === 'cancel') {
      await admin.from('payment_transactions').update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('bank_info->>pi_payment_id', body.paymentId).eq('user_id', user.id).eq('status', 'pending');
      return json({ success: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('[pi-payment]', e);
    return json({ error: e instanceof Error ? e.message : 'Lỗi không xác định' }, 500);
  }
});
