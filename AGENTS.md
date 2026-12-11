# Architecture rules

- Keep the image-processing OpenAI fallbacks server-side on the AI Gateway SDK image-edit surface with generated Deno contracts, preserving source-image references and using the managed Gateway credential instead of a provider secret.
- Preserve the email provider internally for Pi's server-issued magic-link verification; disable public signup instead, because Pi account creation uses the admin API and its session exchange still depends on email OTP verification.