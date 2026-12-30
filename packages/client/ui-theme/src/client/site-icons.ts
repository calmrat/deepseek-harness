/** The declared site icon set of this client build (`DSH_CLIENT_SITE`). */
import type { IconReplacements } from './icon-sprite.ts'
import { SITE_ICON_SETS, SITE_ICON_SET_BY_SITE } from './site-icons.generated.ts'

/** The build-time deployment site, or undefined for a neutral build. */
const site: string | undefined = process.env.DSH_CLIENT_SITE

/**
 * The icon replacements of the site theme this build carries.
 * @param name - deployment site name (`devlocal` | `devhetz`).
 * @returns the declared icon set's replacements, or undefined for a neutral build.
 */
export function siteIconReplacements(name: string | undefined = site): IconReplacements | undefined {
  if (name === undefined) return undefined
  const iconSet = SITE_ICON_SET_BY_SITE[name]
  return iconSet === undefined ? undefined : SITE_ICON_SETS[iconSet]
}
