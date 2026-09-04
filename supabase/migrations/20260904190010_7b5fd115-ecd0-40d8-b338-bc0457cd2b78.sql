-- Pi Network integration
CREATE TABLE public.pi_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  pi_uid text NOT NULL UNIQUE,
  pi_username text,
  linked_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pi_accounts TO authenticated;
GRANT ALL ON public.pi_accounts TO service_role;
ALTER TABLE public.pi_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own pi account" ON public.pi_accounts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.pi_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  network text NOT NULL DEFAULT 'sandbox',
  usd_per_pi numeric NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pi_settings TO anon, authenticated;
GRANT ALL ON public.pi_settings TO service_role;
ALTER TABLE public.pi_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read pi settings" ON public.pi_settings FOR SELECT USING (true);
CREATE POLICY "Admins can update pi settings" ON public.pi_settings
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.pi_settings (id, network, usd_per_pi) VALUES (1, 'sandbox', 1);

ALTER TABLE public.payment_settings DROP CONSTRAINT payment_settings_payment_method_check;
ALTER TABLE public.payment_settings ADD CONSTRAINT payment_settings_payment_method_check
  CHECK (payment_method = ANY (ARRAY['bank_transfer','crypto','vnpay','vietqr','payos','pi']));
INSERT INTO public.payment_settings (payment_method, is_enabled)
SELECT 'pi', true WHERE NOT EXISTS (SELECT 1 FROM public.payment_settings WHERE payment_method = 'pi');