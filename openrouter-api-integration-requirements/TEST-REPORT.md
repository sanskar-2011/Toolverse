# Delivery verification

## Passed

- 25 Node tests: 11 text, numeric and developer utilities, invalid inputs, model compatibility, mocked key/model fallback, exhausted quotas, Worker authorization and four mocked binding request and image response paths.
- Managed production preview: home and PostgreSQL health passed. Missing text and image configuration returned 503, unknown tool returned 400. OpenRouter's **public** models catalog was reachable and 14 entries matched the filter at check time. Wrangler dry run confirmed the AI binding.
- Chromium: search, navigation, favorites, recents, AI filter, theme, view toggles, JSON failure, word count, file validation, real compression, resize, conversion, RDN inference and downloads. The 500 × 480 test image produced 1000 × 960 PNG output. Checked overflow and navigation at 360, 390, 768, 1024 and 1366 pixels; inspected 1440 desktop rendering.
- Lint, TypeScript and production build. Production npm audit: zero findings at check time.

## Failures and limitations

- Public access check: the managed preview returned HTTP 403 without the workspace traffic token. This is not an independently public deployment.
- Development audit: four moderate findings in the Drizzle Kit / esbuild toolchain. The suggested forced downgrade is incompatible. Do not expose development servers publicly.
- Preliminary Chromium issues (missing runtime libraries, ambiguous test selector, WebGL texture limit and threaded WASM startup timeout) were fixed before the passing run.

## Blocked or unverified

No OpenRouter credentials, Cloudflare deployment authorization, deployed Worker URL/shared secret or Vercel account authorization were available. Authenticated text generation, real Cloudflare inference, live rate limits and external hosting remain unverified. Provider fixtures only test code behavior. No cross-browser, accessibility certification, load or subjective model quality benchmarks were performed.
