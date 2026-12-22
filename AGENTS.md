# AGENTS.md

- One template, `throng-agent`, defined in `src/template.ts`.
- Run `npm run typecheck && npm test` after any change.
- CI publishes `throng-agent` on every tag push. `npm run build` publishes to the
  same name in the same E2B account and overwrites it, so only build by hand when
  you mean to.
- This repo is public. Never print template IDs, build IDs, team namespaces or
  sandbox hosts from the build or CI. Build output goes through the redacting
  logger in `src/redacting-logger.ts`; keep it that way.
- `npm run smoke` runs locally only, never from CI. Keep its expected versions in
  sync with the constants in `src/template.ts` (it imports them).
- Keep comments to the minimum: only where the code would otherwise mislead.
