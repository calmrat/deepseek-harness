// Emit the deployment-site identity assets and theme declarations.
//
// Each site in `scripts/client-site.ts` declares its theme: one paused LaxinDS
// logo-loader frame (`design/site-logos/parallax-<logo>-still.svg`, copied
// verbatim from Parallax's `web/public/logo-loaders`), one icon set
// (`design/site-icons/<iconSet>`), the compact density and its palette. This
// script derives, per site:
//   apps/web/public/site/<site>/logo.svg          tight-cropped, site accent
//   apps/web/public/site/<site>/favicon.svg       favicon on the light plate
//   apps/web/public/site/<site>/favicon-dark.svg  favicon on the dark plate
//   apps/web/public/site/<site>/manifest.webmanifest  manifest with the site colours and icons
//   packages/client/ui-brand-official/src/client/assets/site-<site>.svg  the badge mark
// and, once for the declared icon sets and site themes:
//   packages/client/ui-theme/src/client/site-icons.generated.ts  icon-sprite replacements
//   packages/client/ui-theme/src/styles/site-tokens.generated.css  per-site token sheet
// `--check` fails when a committed copy has drifted; `node scripts/client-site-assets.ts`
// rewrites them. The app never reads `design/**` directly.
import { readFileSync, writeFileSync } from 'node:fs'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CLIENT_SITES, type ClientSite, type ClientSiteIconSet } from './client-site.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** The paused LaxinDS stills share this 768-unit frame with the mark at 62%. */
const STILL_VIEWBOX = 'viewBox="-384 -384 768 768"'

/** Tight crop: the mark fills ~62% of the box, its glow still fits. */
export const SITE_VIEWBOX = '-256 -256 512 512'

/** The LaxinDS brand blue the stills are authored in; replaced by the site accent. */
const STILL_ACCENT = '#369CFB'

/** The stroke width the vendored LaxinDS icons are authored with. */
const ICON_SOURCE_STROKE = 'stroke-width="1.8"'

/** Site icon stroke widths matching the ui-primitives icon weights (viewBox 24). */
export const ICON_STROKE_WIDTHS = { regular: 1.5, medium: 1.8 } as const

/**
 * The ui-primitives product glyphs the LaxinDS icon set replaces, with the
 * `design/site-icons/laxinds` source file each draws (`currentColor` stroke).
 * Only glyphs whose meaning the LaxinDS icon carries exactly are mapped.
 */
export const ICON_GLYPH_SOURCES = {
  'check-outline': 'actions/check.svg',
  'close-outline': 'actions/close.svg',
  'copy-outline': 'actions/copy.svg',
  'download-outline': 'actions/download.svg',
  'edit-outline': 'actions/edit.svg',
  'plus-outline': 'actions/plus.svg',
  'refresh-outline': 'actions/refresh.svg',
  'trash-outline': 'actions/trash.svg',
  'pause-outline': 'bots-and-ai/pause.svg',
  'play-outline': 'bots-and-ai/play.svg',
  'sparkle': 'bots-and-ai/sparkle.svg',
  'terminal-outline': 'bots-and-ai/terminal.svg',
  'mail-read-outline': 'communication/mail.svg',
  'mail-unread-outline': 'communication/mail.svg',
  'send-outline': 'communication/send.svg',
  'user-outline': 'communication/user.svg',
  'users-outline': 'communication/users.svg',
  'link-outline': 'crypto-and-chain/chain.svg',
  'chevron-down-outline': 'navigation/chevron-down.svg',
  'chevron-left-outline': 'navigation/arrow-left.svg',
  'chevron-right-outline': 'navigation/arrow-right.svg',
  'panel-left-outline': 'navigation/menu.svg',
  'search-outline': 'navigation/search.svg',
  'clock-outline': 'system/clock.svg',
  'eye-outline': 'system/eye.svg',
  'settings-outline': 'system/settings.svg',
  'shield-outline': 'system/shield.svg',
  'warning-outline': 'system/warning.svg',
  'warning-triangle-outline': 'system/warning.svg',
  'gauge-outline': 'trading/gauge.svg',
  'goal-outline': 'trading/target.svg',
} as const satisfies Record<string, string>

export interface Output {
  readonly path: string
  readonly body: Buffer | string
}

/** Rewrite one paused still into the site's tight-cropped, accent-coloured logo. */
export function siteLogo(still: string, site: ClientSite): string {
  const theme = CLIENT_SITES[site]
  if (!still.includes(STILL_VIEWBOX)) {
    throw new Error(`site-logo source for ${site} is missing ${STILL_VIEWBOX}`)
  }
  if (!still.includes(STILL_ACCENT)) {
    throw new Error(`site-logo source for ${site} is missing ${STILL_ACCENT}`)
  }
  return still.replace(STILL_VIEWBOX, `viewBox="${SITE_VIEWBOX}"`).replaceAll(STILL_ACCENT, theme.accent)
}

/** Derive one site favicon: a rounded plate in the host colour carrying the site logo. */
export function siteFavicon(logo: string, site: ClientSite, mode: 'light' | 'dark'): string {
  const theme = CLIENT_SITES[site]
  const plate = mode === 'dark' ? theme.background : theme.surface
  const inner = logo.slice(logo.indexOf('>') + 1, logo.lastIndexOf('</svg>'))
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Parallax · '
    + `${site}">`
    + `<rect x="8" y="8" width="496" height="496" rx="116" fill="${plate}"/>`
    + `<rect x="8" y="8" width="496" height="496" rx="116" fill="none" stroke="${theme.accent}" stroke-opacity=".55" stroke-width="10"/>`
    + `<svg x="80" y="80" width="352" height="352" viewBox="${SITE_VIEWBOX}">${inner}</svg>`
    + '</svg>\n'
}

/** The parts of the shared web manifest each site manifest carries over. */
export interface SiteManifestBase {
  readonly name?: string
  readonly short_name?: string
  readonly display?: string
  readonly icons?: readonly { src: string; sizes?: string; type?: string; purpose?: string }[]
}

/** The site manifest: the site icon first, the shared icons, the site name and host colours. */
export function siteManifest(base: SiteManifestBase, site: ClientSite): string {
  const theme = CLIENT_SITES[site]
  const manifest = {
    name: `Parallax · ${site}`,
    short_name: base.short_name ?? 'Parallax',
    start_url: '/',
    scope: '/',
    display: base.display ?? 'standalone',
    background_color: theme.background,
    theme_color: theme.surface,
    icons: [
      { src: `/site/${site}/favicon.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: `/site/${site}/favicon-dark.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      ...(base.icons ?? []).map(icon => ({ ...icon, src: `/${icon.src.replace(/^\//, '')}` })),
    ],
  }
  return `${JSON.stringify(manifest, null, 2)}\n`
}

/** The per-site token sheet: the host palette the theme CSS selects with `data-dsh-site`. */
export function siteTokensCss(): string {
  const blocks = (Object.keys(CLIENT_SITES) as ClientSite[]).map((site) => {
    const theme = CLIENT_SITES[site]
    return `html[data-dsh-site='${site}'] {
  --dsh-site-accent: ${theme.accent.toLowerCase()};
  --dsh-site-ink: ${theme.ink.toLowerCase()};
  --dsh-site-background: ${theme.background.toLowerCase()};
  --dsh-site-surface: ${theme.surface.toLowerCase()};
}
`
  })
  return `/* Generated by scripts/client-site-assets.ts from scripts/client-site.ts — do not edit. */\n\n${blocks.join('\n')}`
}

/** One icon-set document: the DSH symbol id (both weights) → LaxinDS SVG document. */
export function siteIconSet(iconSet: ClientSiteIconSet): Record<string, string> {
  const replacements: Record<string, string> = {}
  for (const [glyph, source] of Object.entries(ICON_GLYPH_SOURCES)) {
    const markup = readFileSync(join(root, 'design/site-icons', iconSet, source), 'utf8')
    if (!markup.includes(ICON_SOURCE_STROKE)) {
      throw new Error(`site icon ${iconSet}/${source} is missing ${ICON_SOURCE_STROKE}`)
    }
    for (const [weight, stroke] of Object.entries(ICON_STROKE_WIDTHS)) {
      replacements[`dsw-icon-${glyph}-${weight}`] = markup.replace(ICON_SOURCE_STROKE, `stroke-width="${stroke}"`)
    }
  }
  return replacements
}

/** The generated ui-theme module carrying the declared icon sets and site mapping. */
export function siteIconsModule(): string {
  const sets = [...new Set(
    (Object.keys(CLIENT_SITES) as ClientSite[]).map(site => CLIENT_SITES[site].iconSet),
  )]
  const setBlocks = sets.map((iconSet) => {
    const replacements = siteIconSet(iconSet)
    const rows = Object.entries(replacements)
      .map(([id, markup]) => `  '${id}': ${JSON.stringify(markup)},`)
      .join('\n')
    return `const ${iconSet}: IconSet = {\n${rows}\n}\n`
  })
  const mapping = (Object.keys(CLIENT_SITES) as ClientSite[])
    .map(site => `  ${site}: '${CLIENT_SITES[site].iconSet}',`)
    .join('\n')
  return [
    '// Generated by scripts/client-site-assets.ts from design/site-icons and',
    '// scripts/client-site.ts — do not edit; run `node scripts/client-site-assets.ts`.',
    "import type { IconSymbolId } from '@deepseek-ai/dsh-client-ui-primitives/client'",
    '',
    'type IconSet = Readonly<Partial<Record<IconSymbolId, string>>>',
    '',
    ...setBlocks,
    '/** Replacement icon documents by icon set name. */',
    'export const SITE_ICON_SETS: Readonly<Record<string, IconSet>> = {',
    ...sets.map(iconSet => `  ${iconSet},`),
    '}',
    '',
    '/** The icon set each deployment site theme declares. */',
    'export const SITE_ICON_SET_BY_SITE: Readonly<Record<string, string>> = {',
    mapping,
    '}',
    '',
  ].join('\n')
}

/** All derived outputs for every site. */
export function outputs(): Output[] {
  const baseManifest = JSON.parse(readFileSync(join(root, 'apps/web/public/manifest.webmanifest'), 'utf8')) as SiteManifestBase
  const result: Output[] = []
  for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
    const { logo } = CLIENT_SITES[site]
    const still = readFileSync(join(root, `design/site-logos/parallax-${logo}-still.svg`), 'utf8')
    const logoAsset = siteLogo(still, site)
    result.push(
      { path: `apps/web/public/site/${site}/logo.svg`, body: logoAsset },
      { path: `apps/web/public/site/${site}/favicon.svg`, body: siteFavicon(logoAsset, site, 'light') },
      { path: `apps/web/public/site/${site}/favicon-dark.svg`, body: siteFavicon(logoAsset, site, 'dark') },
      { path: `apps/web/public/site/${site}/manifest.webmanifest`, body: siteManifest(baseManifest, site) },
      { path: `packages/client/ui-brand-official/src/client/assets/site-${site}.svg`, body: logoAsset },
    )
  }
  result.push(
    { path: 'packages/client/ui-theme/src/styles/site-tokens.generated.css', body: siteTokensCss() },
    { path: 'packages/client/ui-theme/src/client/site-icons.generated.ts', body: siteIconsModule() },
  )
  return result
}

/** Paths whose committed copy differs from the derived bytes. */
export function drift(items: readonly Output[]): string[] {
  const stale: string[] = []
  for (const item of items) {
    let current: Buffer
    try {
      current = readFileSync(join(root, item.path))
    } catch {
      stale.push(item.path)
      continue
    }
    const expected = Buffer.isBuffer(item.body) ? item.body : Buffer.from(item.body)
    if (!current.equals(expected)) stale.push(item.path)
  }
  return stale
}

/** Write every output (creating parent directories). */
export function write(items: readonly Output[]): void {
  for (const item of items) {
    const path = join(root, item.path)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, item.body)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const items = outputs()
  if (process.argv.includes('--check')) {
    const stale = drift(items)
    if (stale.length > 0) {
      console.error(`site assets are stale (run node scripts/client-site-assets.ts): ${stale.join(', ')}`)
      process.exit(1)
    }
    console.log(`site assets are current (${items.length} files)`)
  } else {
    write(items)
    console.log(`wrote ${items.length} site asset files`)
  }
}
