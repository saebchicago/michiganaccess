# Continuity: AccessMI

What someone else needs to keep AccessMI running, or to freeze it safely, if the founder is unavailable. Names and procedures only; no secret values.

## Status

Maintenance mode: quarterly data refresh, corrections acknowledged in 7 days and fixed in 30, feature freeze except safety, accuracy and breakage fixes.

## Where it runs

| Item | Value |
|---|---|
| Public address | https://accessmi.org |
| Hosting | Netlify site `accessmi`. Backend functions are Netlify Functions in `netlify/functions/` and deploy with the site. Two Supabase functions that write to tables (`resource-submission`, `send-contact-email`) still deploy separately; their only source is `.migration-backup/`, which must not be deleted. Database tables and auth remain on Supabase. |
| Source | GitHub `saebchicago/michiganaccess` |
| Analytics | Analytics Hub (Lovable project `f8e0d78c`). The tracker script is vendored at `artifacts/access-mi/public/analytics-tracker.js` (served as `/_ah/t.js`, sha256 pinned in `claims-anchor-guard.test.ts`); only the `/_ah/c` collector is proxied. |

## How production changes

Production publishes through the GitHub Actions workflow "Publish production release", which tests the tree, makes a `chore(release):` commit and then verifies what production serves (see `docs/RELEASE.md`). Package manager is pnpm only. Before merging: `pnpm check:tests`, `pnpm typecheck` and `pnpm build` from `artifacts/access-mi/`.

## Recurring upkeep

- Data refresh workflows in `.github/workflows/` (dataset, facility, SNAP, opportunity data, source-link check).
- Data-integrity guards run in `pnpm build`; never edit the sacrosanct files listed in CLAUDE.md except through their scripts.

## Secrets (names only)

Set in the hosting provider's environment settings. Rotate any that leak; see the hosting provider's environment settings, then redeploy.

`AIRNOW_API_KEY`, `CENSUS_API_KEY` (GitHub Actions, and Netlify for `census-acs-proxy`, `chna-data-proxy` and `dual-eligible-exposure`; returned "Invalid Key" on 2026-11-16, rotate), `MI_FEDERAL_DATA_TOKEN` (GitHub Actions, optional, read-only access to the private mi-federal-data repo), `EIA_API_KEY`, `SAM_API_KEY`, `MISTRAL_API_KEY` (Netlify, server-side only), `RATE_LIMIT_HMAC_KEY` (Netlify, optional, keys the AI rate-limit hashes; falls back to `MISTRAL_API_KEY`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_ANON_KEY`, `DATABASE_URL`

Non-secret setting: `AI_DAILY_REQUEST_BUDGET` (Netlify, optional, default 300): site-wide cap on AI requests per UTC day across `civic-copilot` and `appeal-generator`. Requests over it get HTTP 429.

## Cleanup note

`VITE_MISTRAL_API_KEY` appears only in the archived `.migration-backup/` sources. If it is still set in any host's environment, delete it: variables prefixed `VITE_` are compiled into public JavaScript when code references them.

## Ops note: AI and backend functions moved to Netlify (2026-12-03)

The AI endpoints (`civic-copilot`, `appeal-generator`) and the data proxies now run as Netlify Functions. The AI features stay off until the owner flips `AI_CHAT_ENABLED` in `artifacts/access-mi/src/config/aiChat.ts` (and updates Section 4 of the privacy page in the same change). Before that, the owner must:

1. Set `MISTRAL_API_KEY` in the Netlify site's environment variables (scope: Functions). The functions read only that name and answer 503 without it.
2. Delete `VITE_MISTRAL_API_KEY` everywhere it exists: Netlify, Supabase function secrets, Lovable, local `.env` files, CI.
3. Rotate the Mistral key (the old one may have been exposed through a `VITE_` variable), then put only the new key in Netlify.
4. Set a monthly spend cap or budget alert in the Mistral console. `AI_DAILY_REQUEST_BUDGET` bounds request count, not cost; the provider cap is the backstop.
5. Set `CENSUS_API_KEY` in Netlify (a working key; see the rotation note above).
6. Enable Netlify Blobs for the site if it is not on by default. The AI limiter stores its counters there and refuses requests when Blobs is unavailable (fail closed).

Once the Netlify endpoints are confirmed live in production, retire the old Supabase functions the app no longer calls (`civic-copilot`, `appeal-generator`, `arcgis-proxy`, `airnow-proxy`, `cdc-proxy`, `npi-proxy`, `gtfs-rt-proxy`, `census-acs-proxy`, `chna-data-proxy`, `dual-eligible-exposure`, `outage-proxy`) by redeploying each as a 410 Gone stub, then deleting it after a quiet period. Keep `.migration-backup/` in the repo regardless: it is the provenance record for every port.

## If the founder is unavailable

| Days of silence | Action by the trusted contact |
|---|---|
| 30 | Turn on a site-wide notice: "This site is frozen as of <date>. Content is not being updated." No other changes. |
| 90 | Replace the site with a static snapshot of the last production build, keep the domain renewing, and link to the Internet Archive copy. |
| 365 | Decide with the founder's family whether to transfer the project to a named steward or let the domain lapse after archiving. |

The trusted contact needs delegated (not shared) access to the domain registrar, the hosting account and the GitHub organization. Who that person is, and how to reach them, lives in the owner's password manager, not in this public file.

## Owner fill-in (keep private values out of this file)

- [ ] Domain registrar and renewal date: record in the password manager; confirm auto-renew is on.
- [ ] Trusted contact named and given delegated access to registrar, hosting and GitHub.
- [ ] Secret values stored only in the hosting provider and the password manager. This file lists names only.

Last reviewed: 2026-12-03. Review again whenever hosting, deploy rules or secrets change.
