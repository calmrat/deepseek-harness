/** The deployment-site badge: the host identity beside the Parallax wordmark. */
import { clientSite, clientSiteLogo } from './site.ts'
import css from './SiteBadge.module.css'

/**
 * Render the host badge of a build that carries a deployment site
 * (`DSH_CLIENT_SITE`): the site's assigned LaxinDS logo variant and its label,
 * painted with the site's accent/glow/texture tokens (`html[data-dsh-site]` in
 * ui-theme). A neutral build renders nothing.
 * @returns the badge, or null when the build names no site.
 */
export function SiteBadge() {
  const site = clientSite()
  const logo = clientSiteLogo()
  if (site === undefined || logo === undefined) return null
  return (
    <span className={css.badge} data-dsh-site-badge={site} title={`Parallax host: ${site}`}>
      <img className={css.logo} src={logo} alt="" width={14} height={14} draggable={false} />
      <span className={css.label}>{site}</span>
    </span>
  )
}
