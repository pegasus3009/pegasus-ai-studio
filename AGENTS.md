# Architecture rules

- Pass invite codes from Auth to pi-auth and invoke the existing referral reward RPC only for newly created Pi accounts; existing logins and account-link recovery must not duplicate signup rewards.

- Keep the image-processing OpenAI fallbacks server-side on the AI Gateway SDK image-edit surface with generated Deno contracts, preserving source-image references and using the managed Gateway credential instead of a provider secret.
- Preserve the email provider internally for Pi's server-issued magic-link verification; disable public signup instead, because Pi account creation uses the admin API and its session exchange still depends on email OTP verification.- Refresh the Pi exchange rate lazily inside the Pi payment function's quote step (at most once per max-age window, keeping the old rate on fetch failure) rather than with a scheduled job, so no recurring job runs when nobody pays and the rate never changes mid-approval.

- Write only values the payment_transactions check constraints allow (read the constraints before adding a status or payment method); a failed or cancelled payment is `rejected`, never `failed`. Why: a rejected write leaves the payment stuck pending without an error the user sees.
- Total and format payment amounts through `src/lib/money.ts` (`sumByCurrency`, `formatMoney`), one total per currency, in the UI and in SQL. Why: amounts are stored in their own currency, so a cross-currency sum is meaningless.
