/** Parallax brand occupants: the sidebar mark and wordmark, the hero mark, and the blank-home backdrop. */
import type { ReactNode } from 'react'
import type { HeroFrameOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { SiteBadge } from './SiteBadge.tsx'
import { clientSiteLogo } from './site.ts'
import css from './ParallaxHome.module.css'

/** Parallax's filled squircle mark, the same geometry the favicon and app icons use. */
export const PARALLAX_MARK_PATH = 'M 256.00 0.00 L 188.95 0.14 L 164.81 0.55 L 146.91 1.24 L 132.18 2.20 L 119.49 3.44 L 108.26 4.96 L 98.15 6.76 L 88.95 8.85 L 80.52 11.23 L 72.74 13.90 L 65.53 16.88 L 58.85 20.16 L 52.65 23.76 L 46.88 27.68 L 41.52 31.94 L 36.55 36.55 L 31.94 41.52 L 27.68 46.88 L 23.76 52.65 L 20.16 58.85 L 16.88 65.53 L 13.90 72.74 L 11.23 80.52 L 8.85 88.95 L 6.76 98.15 L 4.96 108.26 L 3.44 119.49 L 2.20 132.18 L 1.24 146.91 L 0.55 164.81 L 0.14 188.95 L 0.00 256.00 L 0.14 323.05 L 0.55 347.19 L 1.24 365.09 L 2.20 379.82 L 3.44 392.51 L 4.96 403.74 L 6.76 413.85 L 8.85 423.05 L 11.23 431.48 L 13.90 439.26 L 16.88 446.47 L 20.16 453.15 L 23.76 459.35 L 27.68 465.12 L 31.94 470.48 L 36.55 475.45 L 41.52 480.06 L 46.88 484.32 L 52.65 488.24 L 58.85 491.84 L 65.53 495.12 L 72.74 498.10 L 80.52 500.77 L 88.95 503.15 L 98.15 505.24 L 108.26 507.04 L 119.49 508.56 L 132.18 509.80 L 146.91 510.76 L 164.81 511.45 L 188.95 511.86 L 256.00 512.00 L 323.05 511.86 L 347.19 511.45 L 365.09 510.76 L 379.82 509.80 L 392.51 508.56 L 403.74 507.04 L 413.85 505.24 L 423.05 503.15 L 431.48 500.77 L 439.26 498.10 L 446.47 495.12 L 453.15 491.84 L 459.35 488.24 L 465.12 484.32 L 470.48 480.06 L 475.45 475.45 L 480.06 470.48 L 484.32 465.12 L 488.24 459.35 L 491.84 453.15 L 495.12 446.47 L 498.10 439.26 L 500.77 431.48 L 503.15 423.05 L 505.24 413.85 L 507.04 403.74 L 508.56 392.51 L 509.80 379.82 L 510.76 365.09 L 511.45 347.19 L 511.86 323.05 L 512.00 256.00 L 511.86 188.95 L 511.45 164.81 L 510.76 146.91 L 509.80 132.18 L 508.56 119.49 L 507.04 108.26 L 505.24 98.15 L 503.15 88.95 L 500.77 80.52 L 498.10 72.74 L 495.12 65.53 L 491.84 58.85 L 488.24 52.65 L 484.32 46.88 L 480.06 41.52 L 475.45 36.55 L 470.48 31.94 L 465.12 27.68 L 459.35 23.76 L 453.15 20.16 L 446.47 16.88 L 439.26 13.90 L 431.48 11.23 L 423.05 8.85 L 413.85 6.76 L 403.74 4.96 L 392.51 3.44 L 379.82 2.20 L 365.09 1.24 L 347.19 0.55 L 323.05 0.14 Z'

/** Props shared by the Parallax mark occupants. */
export interface ParallaxBrandMarkProps {
  /** Requested square edge in pixels; defaults to 24. */
  size?: number
  /** Extra class for placement. */
  className?: string | undefined
}

/**
 * Render the Parallax brand mark.
 * @param props - requested edge and optional class.
 * @returns the Parallax mark svg (decorative; the surrounding brand row names it).
 */
export function OfficialBrandMark({ size = 24, className }: ParallaxBrandMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden="true">
      <path d={PARALLAX_MARK_PATH} fill="#369CFB" />
    </svg>
  )
}

/** Props for the Parallax wordmark occupant. */
export interface ParallaxBrandNameProps {
  /** Height in pixels; the width follows the artwork; defaults to 24. */
  size?: number
  /** Extra class for placement. */
  className?: string | undefined
}

/**
 * Render the PARALLAX wordmark without its independently slotted mark.
 * @param props - requested height and optional class.
 * @returns the wordmark svg (decorative brand art).
 */
export function OfficialBrandName({ size = 24, className }: ParallaxBrandNameProps) {
  return (
    <svg
      width={(size * 1030) / 256}
      height={size}
      viewBox="300 0 1030 256"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <text
        x="312"
        y="188"
        fontFamily="Inter, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif"
        fontSize="168"
        fontWeight="600"
        letterSpacing="23.5"
      >PARALLAX</text>
    </svg>
  )
}

/**
 * The brand mark seat: the site's assigned LaxinDS logo variant for a build
 * that carries a deployment site (`DSH_CLIENT_SITE`), else the plain mark.
 * @param props - requested edge and optional class.
 * @returns the site logo image or the Parallax mark svg.
 */
export function SiteBrandMark({ size = 24, className }: ParallaxBrandMarkProps) {
  const logo = clientSiteLogo()
  if (logo === undefined) return <OfficialBrandMark size={size} className={className} />
  return <img className={className} src={logo} width={size} height={size} alt="" draggable={false} />
}

/**
 * The sidebar wordmark followed by the deployment-site badge (site builds only).
 * @param props - requested height and optional class for the wordmark.
 * @returns the wordmark and, on a site build, its host badge.
 */
export function ParallaxBrandName({ size = 24, className }: ParallaxBrandNameProps) {
  return (
    <>
      <OfficialBrandName size={size} className={className} />
      <SiteBadge />
    </>
  )
}

/**
 * Wrap the Conversation scroll body with a quiet Parallax backdrop while the blank home is shown.
 * The backdrop stays below the Conversation content and accepts no pointer events.
 * @param props - the home state and the wrapped scroll body.
 * @returns a layout-neutral frame around the children.
 */
export function ParallaxHome({ hero, children }: HeroFrameOwnerProps & { children: ReactNode }) {
  return (
    <div className={css.layer}>
      {hero && (
        <div className={css.backdrop} aria-hidden="true">
          <OfficialBrandMark size={720} className={css.mark} />
          <OfficialBrandMark size={300} className={css.markFar} />
        </div>
      )}
      {children}
    </div>
  )
}
