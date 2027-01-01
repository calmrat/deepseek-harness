// @vitest-environment jsdom

import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { zh as commonZh } from '@deepseek-ai/dsh-client-locale/src/locales/zh.ts'
import { RunningStatus } from '../src/client/chat/RunningStatus.tsx'
import { zh } from '../src/client/locale.ts'

const t = makeTranslate(zh, commonZh)

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('RunningStatus', () => {
  it('shows one label for the whole run and allocates no timer', () => {
    const view = render(<RunningStatus t={t} />)
    const status = view.getByRole('status')
    const content = view.container.querySelector('[data-chat-running] > :last-child')
    expect(content?.textContent).toBe('深度求索中')
    expect(content?.querySelectorAll('[data-shimmer="true"]')).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)
    act(() => { vi.advanceTimersByTime(3_600_000) })
    expect(content?.textContent).toBe('深度求索中')
    expect(view.getByRole('status')).toBe(status)
    expect(status.textContent).toBe('深度求索中')
  })

  it('holds its slot hidden and silent once the Session stopped', () => {
    const view = render(<RunningStatus holding t={t} />)
    const slot = view.container.querySelector('[data-chat-running]')
    expect(slot?.getAttribute('aria-hidden')).toBe('true')
    expect(slot?.hasAttribute('data-holding')).toBe(true)
    expect(slot?.querySelector('[data-shimmer="true"]')).toBeNull()
    expect(view.queryByRole('status')).toBeNull()
  })
})
