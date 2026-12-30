// Emit the deployment-site identity assets from the LaxinDS logo-loader stills.
//
// Each site in `scripts/client-site.ts` owns one paused LaxinDS logo-loader
// frame (`design/site-logos/parallax-<logo>-still.svg`, copied verbatim from
// Parallax's `web/public/logo-loaders`). This script derives, per site:
//   apps/web/public/site/<site>/logo.svg          tight-cropped, site accent
//   apps/web/public/site/<site>/favicon.svg       favicon on the light plate
//   apps/web/public/site/<site>/favicon-dark.svg  favicon on the dark plate
//   apps/web/public/site/<site>/manifest.webmanifest  manifest with the site colours
//   packages/client/ui-brand-official/src/client/assets/site-<site>.svg  the badge mark
// `--check` fails when a committed copy has drifted; `node scripts/client-site-assets.ts`
// rewrites them. The app never reads `design/**` directly.
import { readFileSync, writeFileSync } from 'node:fs'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CLIENT_SITES, type ClientSite } from './client-site.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** The paused LaxinDS stills share this 768-unit frame with the mark at 62%. */
const STILL_VIEWBOX = 'viewBox="-384 -384 768 768"'

/** Tight crop: the mark fills ~62% of the box, its glow still fits. */
export const SITE_VIEWBOX = '-256 -256 512 512'

/** The LaxinDS brand blue the stills are authored in; replaced by the site accent. */
const STILL_ACCENT = '#369CFB'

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

/** The site manifest: the shared icons, the site name and the host colours (absolute paths). */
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
    icons: (base.icons ?? []).map(icon => ({ ...icon, src: `/${icon.src.replace(/^\//, '')}` })),
  }
  return `${JSON.stringify(manifest, null, 2)}\n`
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
