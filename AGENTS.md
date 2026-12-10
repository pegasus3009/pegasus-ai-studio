# Architecture rules

- Keep the image-processing OpenAI fallbacks server-side on the AI Gateway SDK image-edit surface with generated Deno contracts, preserving source-image references and using the managed Gateway credential instead of a provider secret.