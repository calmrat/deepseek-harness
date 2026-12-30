// @vitest-environment jsdom
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply, inject } from '../src/client/index.ts'
import { OfficialBrandMark, OfficialBrandName, ParallaxBrandName, ParallaxHome, SiteBrandMark } from '../src/client/Brand.tsx'
import { apply as hostApply } from '../src/index.ts'

afterEach(() => {
  cleanup()
})

const HOLES = [
  'sidebar.brand.mark',
  'sidebar.brand.name',
  'conversation.hero.frame',
  'conversation.hero.brand.mark',
] as const

async function bench(declare = true) {
  const ctx = new Context()
  await ctx.use(SlotRegistry).await()
  const slots = ctx.get('slots') as SlotRegistry
  const declareHoles = () => slots.register({
    name: 'root',
    children: Object.fromEntries(HOLES.map(name => [name, {
      kind: name === 'conversation.hero.frame' ? 'hoc' : 'single',
      scope: 'root',
    }])),
  } as never, () => null)
  const disposeHoles = declare ? declareHoles() : undefined
  return { ctx, slots, declareHoles, disposeHoles }
}

describe('Parallax browser-brand plugin', () => {
  it('keeps the host Loader entry inert', () => {
    expect(hostApply).not.toThrow()
  })

  it('injects only the slot registry', () => {
    expect(inject).toEqual(['slots'])
  })

  it('fills the sidebar and hero seats plus the home backdrop in every build profile', async () => {
    const subject = await bench()
    await subject.ctx.use({ inject: [...inject], apply }).await()
    for (const hole of HOLES) expect(subject.slots.entries(hole)).toHaveLength(1)
    expect(subject.slots.entries('conversation.hero.frame')[0]?.options.id).toBe('parallax-home')
  })

  it('fills declarations before or after apply and removes every occupant on teardown', async () => {
    const before = await bench()
    const fiber = before.ctx.use({ inject: [...inject], apply })
    await fiber.await()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(1)

    before.disposeHoles?.()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(0)
    before.declareHoles()
    await Promise.resolve()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(1)

    await fiber.dispose()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(0)

    const after = await bench(false)
    await after.ctx.use({ inject: [...inject], apply }).await()
    for (const hole of HOLES) expect(after.slots.entries(hole)).toHaveLength(0)
    after.declareHoles()
    await Promise.resolve()
    for (const hole of HOLES) expect(after.slots.entries(hole)).toHaveLength(1)
  })

  it('renders the Parallax mark and PARALLAX wordmark', () => {
    const mark = render(<OfficialBrandMark size={34} />)
    const markSvg = mark.container.querySelector('svg')
    expect(markSvg?.getAttribute('width')).toBe('34')
    expect(markSvg?.getAttribute('viewBox')).toBe('0 0 512 512')
    expect(markSvg?.querySelector('path')?.getAttribute('fill')).toBe('#369CFB')
    mark.rerender(<OfficialBrandMark size={24} />)
    expect(mark.container.querySelector('svg')?.getAttribute('width')).toBe('24')
    mark.unmount()

    const name = render(<OfficialBrandName />)
    expect(name.container.querySelector('svg')?.getAttribute('viewBox')).toBe('300 0 1030 256')
    expect(name.container.textContent).toBe('PARALLAX')
  })

  it('paints the Parallax backdrop only on the blank home', () => {
    const hero = render(<ParallaxHome hero>content</ParallaxHome>)
    expect(hero.container.querySelectorAll('svg')).toHaveLength(2)
    expect(hero.container.textContent).toContain('content')
    hero.unmount()

    const active = render(<ParallaxHome hero={false}>content</ParallaxHome>)
    expect(active.container.querySelectorAll('svg')).toHaveLength(0)
    expect(active.container.textContent).toContain('content')
  })

  it('renders the deployment-site logo and badge when the build names a site', () => {
    process.env.DSH_CLIENT_SITE = 'devlocal'
    try {
      const mark = render(<SiteBrandMark size={24} />)
      const image = mark.container.querySelector('img')
      expect(image?.getAttribute('width')).toBe('24')
      expect(image?.getAttribute('height')).toBe('24')
      expect(image?.getAttribute('src')).toContain('site-devlocal')
      mark.unmount()

      const name = render(<ParallaxBrandName />)
      expect(name.container.textContent).toBe('PARALLAXdevlocal')
      const badge = name.container.querySelector('[data-dsh-site-badge="devlocal"]')
      expect(badge).not.toBeNull()
      expect(badge?.querySelector('img')?.getAttribute('src')).toContain('site-devlocal')
      name.unmount()
    } finally {
      delete process.env.DSH_CLIENT_SITE
    }
  })

  it('renders the plain mark and no badge for a neutral build', () => {
    const mark = render(<SiteBrandMark size={24} />)
    expect(mark.container.querySelector('img')).toBeNull()
    expect(mark.container.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 512 512')
    mark.unmount()

    const name = render(<ParallaxBrandName />)
    expect(name.container.querySelector('[data-dsh-site-badge]')).toBeNull()
    expect(name.container.textContent).toBe('PARALLAX')
    name.unmount()
  })
})
