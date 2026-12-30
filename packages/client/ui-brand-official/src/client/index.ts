/** Parallax brand occupants: sidebar mark and wordmark (with the host site badge), hero mark, and the blank-home backdrop. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { ParallaxBrandName, ParallaxHome, SiteBrandMark } from './Brand.tsx'

/** Required services: the UI slot registry. */
export const inject = ['slots']

/**
 * Fill the sidebar and hero brand seats with Parallax artwork (the host site's
 * assigned LaxinDS variant on a site build), the host badge beside the wordmark
 * and frame the blank home with a quiet Parallax backdrop.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.slots.inject('conversation.hero.frame', () => ctx.slots.register({
    name: 'conversation.hero.frame',
    id: 'parallax-home',
  }, ParallaxHome))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
    name: 'conversation.hero.brand.mark',
  }, SiteBrandMark))
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, SiteBrandMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name' }, ParallaxBrandName)
    }))
}
