/**
 * The deployment site identities a Web client build can carry as its
 * `DSH_CLIENT_SITE` build attribute. There are two hosts — `devlocal` on the
 * laptop and `devhetz` on the remote deployment — and each permanently owns one
 * LaxinDS logo-loader variant (`design/site-logos/parallax-<logo>-still.svg`),
 * one declared icon set (`design/site-icons/<iconSet>`, rendered into the
 * client icon sprite) and one accent/ink/background/surface palette. Every site
 * uses the compact density (`CLIENT_SITE_DENSITY`) — the design system's only
 * density. The theme (`site-theme.css`), the badge (`ui-brand-official`), the
 * favicon and the manifest all read these values; `scripts/client-site-assets.ts`
 * emits the public copies and the generated token CSS / icon module.
 */

/** Public build variable naming the deployment site (`devlocal` | `devhetz`). */
export const CLIENT_SITE_VARIABLE = 'DSH_CLIENT_SITE'

/** Public build variable naming the site's assigned LaxinDS logo variant. */
export const CLIENT_SITE_LOGO_VARIABLE = 'DSH_CLIENT_SITE_LOGO'

/** The density every site theme uses; the design system supports no other. */
export const CLIENT_SITE_DENSITY = 'compact' as const

/** Icon sets a site theme may name (sources under `design/site-icons/<set>`). */
export const CLIENT_SITE_ICON_SETS = ['laxinds'] as const

/** One declared icon set name. */
export type ClientSiteIconSet = (typeof CLIENT_SITE_ICON_SETS)[number]

/** LaxinDS logo-loader variants a site may own (stills under `design/site-logos`). */
export const CLIENT_SITE_LOGOS = ['backlight', 'neon'] as const

/** One LaxinDS logo-loader variant. */
export type ClientSiteLogo = (typeof CLIENT_SITE_LOGOS)[number]

/** One deployment site's declared theme. */
export interface ClientSiteTheme {
  readonly label: string
  /** The LaxinDS logo-loader variant this host permanently owns. */
  readonly logo: ClientSiteLogo
  /** The icon set the host theme draws from. */
  readonly iconSet: ClientSiteIconSet
  /** The design-system density; always compact. */
  readonly density: typeof CLIENT_SITE_DENSITY
  /** LaxinDS `--swatch-*` dark end. */
  readonly accent: string
  readonly ink: string
  readonly background: string
  readonly surface: string
}

/** The deployment site identities and their declared themes. */
export const CLIENT_SITES = {
  devlocal: {
    label: 'devlocal',
    logo: 'backlight',
    iconSet: 'laxinds',
    density: CLIENT_SITE_DENSITY,
    accent: '#39C5CF',
    ink: '#E9FDFF',
    background: '#06181A',
    surface: '#0B2428',
  },
  devhetz: {
    label: 'devhetz',
    logo: 'neon',
    iconSet: 'laxinds',
    density: CLIENT_SITE_DENSITY,
    accent: '#BC8CFF',
    ink: '#F4EDFF',
    background: '#0F0B1E',
    surface: '#161029',
  },
} as const satisfies Record<string, ClientSiteTheme>

/** One deployment site identity. */
export type ClientSite = keyof typeof CLIENT_SITES

/** @param value - candidate site name. @returns whether it names a deployment site. */
export function isClientSite(value: string | undefined): value is ClientSite {
  return value !== undefined && Object.hasOwn(CLIENT_SITES, value)
}
