# AGENTS.md

- Two templates, one recipe (`makeTemplate`) in `src/template.ts`: `throng-agent`
  (stable, pinned by `IMAGE_VERSION`) and `throng-agent-beta` (pinned by
  `BETA_IMAGE_VERSION`). `BETA_IMAGE_VERSION` is what soaks run; `IMAGE_VERSION` is
  what everyone runs, and it moves only by a deliberate promotion commit.
- Run `npm run typecheck && npm test` after any change.
- CI publishes both templates on every tag push. `npm run build` publishes both to
  the same names in the same E2B account and overwrites them; `npm run build beta`
  or `npm run build stable` builds one. Only build by hand when you mean to.
- This repo is public. Never print template IDs, build IDs, team namespaces or
  sandbox hosts from the build or CI. Build output goes through the redacting
  logger in `src/redacting-logger.ts`; keep it that way.
- `npm run smoke` runs locally only, never from CI. Keep its expected versions in
  sync with the constants in `src/template.ts` (it imports them).
- Keep comments to the minimum: only where the code would otherwise mislead.
