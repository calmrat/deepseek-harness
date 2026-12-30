/** Deployment-site identity of this client build (`DSH_CLIENT_SITE`). */
import devhetzLogo from './assets/site-devhetz.svg'
import devlocalLogo from './assets/site-devlocal.svg'

/** The site identities this build can carry, each with its assigned LaxinDS logo variant. */
export const SITE_LOGOS: Readonly<Record<string, string>> = {
  devlocal: devlocalLogo,
  devhetz: devhetzLogo,
}

/**
 * The deployment site of this build, or undefined for a neutral build. The
 * build attribute is inlined by the bundler (`DSH_CLIENT_SITE`).
 * @returns the site name when this build names one of the assigned sites.
 */
export function clientSite(): string | undefined {
  const site: string | undefined = process.env.DSH_CLIENT_SITE
  return site !== undefined && Object.hasOwn(SITE_LOGOS, site) ? site : undefined
}

/**
 * The LaxinDS logo variant assigned to this build's site.
 * @returns the asset URL, or undefined for a neutral build.
 */
export function clientSiteLogo(): string | undefined {
  const site = clientSite()
  return site === undefined ? undefined : SITE_LOGOS[site]
}
