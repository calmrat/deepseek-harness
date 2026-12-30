import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ICON_SYMBOLS } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { ICON_STROKE_WIDTHS, drift, outputs, SITE_VIEWBOX } from './client-site-assets.ts'
import {
  CLIENT_SITE_DENSITY,
  CLIENT_SITE_ICON_SETS,
  CLIENT_SITE_LOGOS,
  CLIENT_SITES,
  type ClientSite,
} from './client-site.ts'

const root = join(import.meta.dirname, '..')

describe('deployment site identity assets', () => {
  it('keeps the committed copies equal to the derived outputs', () => {
    expect(drift(outputs())).toEqual([])
  })

  it('derives each site logo from its permanently assigned LaxinDS still', () => {
    const items = new Map(outputs().map(item => [item.path, String(item.body)]))
    for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
      const theme = CLIENT_SITES[site]
      const source = readFileSync(join(root, `design/site-logos/parallax-${theme.logo}-still.svg`), 'utf8')
      expect(source).toContain('viewBox="-384 -384 768 768"')
      const logo = items.get(`apps/web/public/site/${site}/logo.svg`)
      expect(logo).toContain(`viewBox="${SITE_VIEWBOX}"`)
      expect(logo).toContain(`--c:${theme.accent}`)
      expect(logo).not.toContain('#369CFB')
      expect(logo).toContain('animation-play-state:paused')
      expect(items.get(`packages/client/ui-brand-official/src/client/assets/site-${site}.svg`)).toBe(logo)
    }
  })

  it('gives each site favicon a defined host plate and the site accent ring', () => {
    const items = new Map(outputs().map(item => [item.path, String(item.body)]))
    for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
      const theme = CLIENT_SITES[site]
      const light = items.get(`apps/web/public/site/${site}/favicon.svg`) ?? ''
      const dark = items.get(`apps/web/public/site/${site}/favicon-dark.svg`) ?? ''
      expect(light).toContain('viewBox="0 0 512 512"')
      expect(light).toContain(`fill="${theme.surface}"`)
      expect(dark).toContain(`fill="${theme.background}"`)
      expect(light).toContain(`stroke="${theme.accent}"`)
      expect(light).toContain(`aria-label="Parallax · ${site}"`)
      expect(light).toContain(`viewBox="${SITE_VIEWBOX}"`)
    }
  })

  it('writes each site manifest with the host colours and root-absolute icons', () => {
    const items = new Map(outputs().map(item => [item.path, String(item.body)]))
    for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
      const theme = CLIENT_SITES[site]
      const manifest = JSON.parse(items.get(`apps/web/public/site/${site}/manifest.webmanifest`) ?? '{}') as {
        name?: string
        start_url?: string
        scope?: string
        background_color?: string
        theme_color?: string
        icons?: { src: string }[]
      }
      expect(manifest.name).toBe(`Parallax · ${site}`)
      expect(manifest.start_url).toBe('/')
      expect(manifest.scope).toBe('/')
      expect(manifest.background_color).toBe(theme.background)
      expect(manifest.theme_color).toBe(theme.surface)
      expect(manifest.icons?.every(icon => icon.src.startsWith('/'))).toBe(true)
      expect(manifest.icons?.[0]).toEqual({
        src: `/site/${site}/favicon.svg`,
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      })
    }
  })

  it('declares a logo, icon set and the compact density on every site', () => {
    for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
      const theme = CLIENT_SITES[site]
      expect(CLIENT_SITE_LOGOS).toContain(theme.logo)
      expect(CLIENT_SITE_ICON_SETS).toContain(theme.iconSet)
      expect(theme.density).toBe(CLIENT_SITE_DENSITY)
      expect(theme.density).toBe('compact')
      for (const value of [theme.accent, theme.ink, theme.background, theme.surface]) {
        expect(value).toMatch(/^#[0-9A-F]{6}$/)
      }
    }
  })

  it('writes the site token sheet from the declared palettes', () => {
    const items = new Map(outputs().map(item => [item.path, String(item.body)]))
    const css = items.get('packages/client/ui-theme/src/styles/site-tokens.generated.css') ?? ''
    for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
      const theme = CLIENT_SITES[site]
      expect(css).toContain(`html[data-dsh-site='${site}']`)
      expect(css).toContain(`--dsh-site-accent: ${theme.accent.toLowerCase()};`)
      expect(css).toContain(`--dsh-site-ink: ${theme.ink.toLowerCase()};`)
      expect(css).toContain(`--dsh-site-background: ${theme.background.toLowerCase()};`)
      expect(css).toContain(`--dsh-site-surface: ${theme.surface.toLowerCase()};`)
    }
  })

  it('renders the declared icon set into ui-primitives symbol ids for both weights', () => {
    const items = new Map(outputs().map(item => [item.path, String(item.body)]))
    const module = items.get('packages/client/ui-theme/src/client/site-icons.generated.ts') ?? ''
    expect(module).toContain('export const SITE_ICON_SETS')
    expect(module).toContain('laxinds')
    for (const site of Object.keys(CLIENT_SITES) as ClientSite[]) {
      expect(module).toContain(`${site}: '${CLIENT_SITES[site].iconSet}'`)
    }
    for (const glyph of ['search-outline', 'settings-outline', 'terminal-outline']) {
      for (const weight of Object.keys(ICON_STROKE_WIDTHS)) {
        const id = `dsw-icon-${glyph}-${weight}`
        expect(Object.hasOwn(ICON_SYMBOLS, id), id).toBe(true)
        expect(module).toContain(`'${id}':`)
      }
    }
    expect(module).toContain(String.raw`stroke-width=\"${ICON_STROKE_WIDTHS.regular}\"`)
    expect(module).toContain(String.raw`stroke-width=\"${ICON_STROKE_WIDTHS.medium}\"`)
  })
})
