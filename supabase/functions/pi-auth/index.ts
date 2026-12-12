import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const PI_API = 'https://api.minepi.com/v2';

export const BodySchema = z.object({
  accessToken: z.string().min(10).max(2000),
  mode: z.enum(['login', 'link']),
  referralCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/).optional(),
});

export function shouldApplyReferral(isNew: boolean, mode: 'login' | 'link', referralCode?: string): boolean {
  return isNew && mode === 'login' && !!referralCode;
}

interface PiMe { uid: string; username?: string }

async function verifyPiToken(accessToken: string): Promise<PiMe | null> {
  const res = await fetch(`${PI_API}/me`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) return null;
  return (await res.json()) as PiMe;
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Invalid request', details: parsed.error.flatten().fieldErrors }, 400);
    const { accessToken, mode, referralCode } = parsed.data;

    const me = await verifyPiToken(accessToken);
    if (!me?.uid) return json({ error: 'Pi access token không hợp lệ' }, 401);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    if (mode === 'link') {
      const authHeader = req.headers.get('Authorization') ?? '';
      const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error } = await userClient.auth.getUser();
      if (error || !user) return json({ error: 'Bạn cần đăng nhập trước khi liên kết ví Pi' }, 401);

      const { data: existing } = await admin.from('pi_accounts').select('user_id').eq('pi_uid', me.uid).maybeSingle();
      if (existing && existing.user_id !== user.id) {
        return json({ error: 'Tài khoản Pi này đã được liên kết với một tài khoản khác' }, 409);
      }
      const { error: upErr } = await admin.from('pi_accounts').upsert(
        { user_id: user.id, pi_uid: me.uid, pi_username: me.username ?? null },
        { onConflict: 'user_id' },
      );
      if (upErr) throw upErr;
      return json({ success: true, pi_username: me.username });
    }

    // mode === 'login'
    const { data: link } = await admin.from('pi_accounts').select('user_id').eq('pi_uid', me.uid).maybeSingle();
    let userId = link?.user_id as string | undefined;
    let email: string;
    let isNew = false;
    let referralApplied = false;
    let referralError = false;

    if (userId) {
      const { data: u, error } = await admin.auth.admin.getUserById(userId);
      if (error || !u.user?.email) return json({ error: 'Không tìm thấy tài khoản liên kết' }, 404);
      email = u.user.email;
    } else {
      email = `pi_${me.uid.toLowerCase()}@pi.pegasus.io.vn`;
      const password = crypto.randomUUID() + crypto.randomUUID();
      const { data: created, error: cErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: me.username ? `@${me.username}` : 'Pi User', pi_username: me.username, provider: 'pi' },
      });
      if (cErr || !created.user) {
        // Account may already exist from a previous partial attempt
        const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
        const found = list?.users.find((x) => x.email === email);
        if (!found) throw cErr ?? new Error('Không thể tạo tài khoản');
        userId = found.id;
      } else {
        userId = created.user.id;
        isNew = true;
      }
      // Only a genuinely new Pi account can earn a signup reward. Repeated
      // logins and recovery from a partial account creation must not regrant it.
      if (shouldApplyReferral(isNew, mode, referralCode)) {
        const { data: referrer, error: lookupError } = await admin.from('profiles')
          .select('id').eq('referral_code', referralCode!).maybeSingle();
        if (lookupError) {
          console.error('[pi-auth] referral lookup failed', lookupError);
          referralError = true;
        } else if (referrer && referrer.id !== userId) {
          const { error: bonusError } = await admin.rpc('process_referral_bonus', {
            _referred_user_id: userId!, _referral_code: referralCode!,
          });
          referralApplied = !bonusError;
          referralError = !!bonusError;
          if (bonusError) console.error('[pi-auth] referral reward failed', bonusError);
        }
      }
      const { error: linkErr } = await admin.from('pi_accounts').upsert(
        { user_id: userId, pi_uid: me.uid, pi_username: me.username ?? null },
        { onConflict: 'pi_uid' },
      );
      if (linkErr) throw linkErr;
    }

    const { data: linkData, error: lErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (lErr || !linkData?.properties?.hashed_token) throw lErr ?? new Error('Không thể tạo phiên đăng nhập');

    return json({ success: true, token_hash: linkData.properties.hashed_token, pi_username: me.username, is_new: isNew, referral_applied: referralApplied, referral_error: referralError });
  } catch (e) {
    console.error('[pi-auth]', e);
    return json({ error: e instanceof Error ? e.message : 'Lỗi không xác định' }, 500);
  }
});
