import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { drift, outputs, SITE_VIEWBOX } from './client-site-assets.ts'
import { CLIENT_SITES, type ClientSite } from './client-site.ts'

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
    }
  })
})
