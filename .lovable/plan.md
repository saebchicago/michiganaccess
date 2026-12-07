# Edge function inventory (read-only)

## Deployed set
- I cannot see the list of deployed functions. My tools show the backend is active but give no deployed-function list, JWT setting, or deploy dates.
- The owner can see it in Lovable: open the project, click View Backend (Cloud), then Edge Functions.

## Function folders in the repository (supabase/functions)
- appeal-generator
- arcgis-proxy
- census-acs-proxy
- chna-data-proxy
- civic-copilot
- dual-eligible-exposure
- medicaid-coverage-at-risk

## JWT setting in the repo
- supabase/config.toml has no per-function verify_jwt entries, so all seven use the platform default (JWT check off). This is the repo setting, not confirmed on the live backend.

## Folders not deployed
- Cannot determine without the deployed list.

## Known from earlier work (not a full inventory)
- Earlier sessions deployed census-acs-proxy, arcgis-proxy and chna-data-proxy.
- The app also calls airnow-proxy, cdc-proxy, gtfs-rt-proxy and npi-proxy. Their source is only in .migration-backup/, so they may be deployed with no folder under supabase/functions.

No files, deploys or settings were changed.
