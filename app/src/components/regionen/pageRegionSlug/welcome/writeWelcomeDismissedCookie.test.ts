/** @vitest-environment jsdom */
import Cookies from 'js-cookie'
import { afterEach, describe, expect, test } from 'vitest'
import { WELCOME_DISMISSED_COOKIE_NAME } from '@/shared/regionen/welcomeDismissCookie'
import { writeWelcomeDismissedCookie } from './writeWelcomeDismissedCookie'

describe('writeWelcomeDismissedCookie', () => {
  afterEach(() => {
    Cookies.remove(WELCOME_DISMISSED_COOKIE_NAME, { path: '/' })
  })

  test('adds the region slug to the cookie, once', () => {
    writeWelcomeDismissedCookie('berlin')
    writeWelcomeDismissedCookie('bibi')
    writeWelcomeDismissedCookie('berlin')

    expect(Cookies.get(WELCOME_DISMISSED_COOKIE_NAME)).toBe('bibi,berlin')
  })
})
