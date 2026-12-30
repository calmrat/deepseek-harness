/**
 * The deployment site identities a Web client build can carry as its
 * `DSH_CLIENT_SITE` build attribute. There are two hosts — `devlocal` on the
 * laptop and `devhetz` on the remote deployment — and each permanently owns one
 * LaxinDS logo-loader variant (`design/site-logos/parallax-<logo>-still.svg`)
 * plus one accent/background palette. The theme (`design-platform.css`), the
 * badge (`ui-brand-official`), the favicon and the manifest all read these
 * values; `scripts/client-site-assets.ts` emits the public copies.
 */

/** Public build variable naming the deployment site (`devlocal` | `devhetz`). */
export const CLIENT_SITE_VARIABLE = 'DSH_CLIENT_SITE'

/** Public build variable naming the site's assigned LaxinDS logo variant. */
export const CLIENT_SITE_LOGO_VARIABLE = 'DSH_CLIENT_SITE_LOGO'

/** The deployment site identities and their permanent identity assets. */
export const CLIENT_SITES = {
  devlocal: {
    label: 'devlocal',
    logo: 'backlight',
    /** LaxinDS `--swatch-teal` dark end. */
    accent: '#39C5CF',
    background: '#06181A',
    surface: '#0B2428',
  },
  devhetz: {
    label: 'devhetz',
    logo: 'neon',
    /** LaxinDS `--swatch-violet` dark end. */
    accent: '#BC8CFF',
    background: '#0F0B1E',
    surface: '#161029',
  },
} as const

/** One deployment site identity. */
export type ClientSite = keyof typeof CLIENT_SITES

/** @param value - candidate site name. @returns whether it names a deployment site. */
export function isClientSite(value: string | undefined): value is ClientSite {
  return value !== undefined && Object.hasOwn(CLIENT_SITES, value)
}
