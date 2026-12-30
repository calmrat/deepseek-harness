# Site icon sets

Source SVGs for the deployment-site theme icons (`scripts/client-site.ts`,
`scripts/client-site-assets.ts`). Each set is a directory of 24-unit stroke
icons drawn in `currentColor`; `scripts/client-site-assets.ts` derives the
client's icon-sprite replacements (`dsw-icon-*` symbol documents) from the
selected files.

- `laxinds/` — the LaxinDS stroke icon set (64 icons across actions,
  bots-and-ai, communication, crypto-and-chain, finance, navigation, system and
  trading), copied from the Parallax LaxinDS design system (2026-12-30). The
  set is declared by every site theme (`CLIENT_SITES[site].iconSet`).
