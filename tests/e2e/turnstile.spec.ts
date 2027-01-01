import type { Page } from '@playwright/test'
import { expect, gotoHydrated, test } from './support/fixtures'
import { mockSignedOut } from './support/auth'
import { PACKAGE_DETAILS } from './support/catalog'
import {
  activeWidgets,
  blockTurnstileScript,
  enableTurnstile,
  expireToken,
  renderedActions,
  solveChallenge,
  stubTurnstileScript,
  unblockTurnstileScript,
} from './support/turnstile'

const REJECTED_MESSAGE = 'Verifikasi keamanan gagal. Muat ulang halaman lalu coba lagi.'
const LOAD_FAILED_MESSAGE = 'Verifikasi keamanan gagal dimuat.'
const UNFINISHED_MESSAGE = 'Verifikasi keamanan belum selesai.'
const NEEDS_INTERACTION_MESSAGE = 'Selesaikan verifikasi keamanan dulu, lalu kirim lagi.'

interface FakeAnswer { status: number, body: unknown }

/** Answers one auth endpoint and records every body it receives. */
async function recordRequests(page: Page, path: string, answer: FakeAnswer) {
  const bodies: Record<string, unknown>[] = []
  await page.route(`**${path}`, async (route) => {
    bodies.push(route.request().postDataJSON())
    await route.fulfill({
      status: answer.status,
      contentType: 'application/json',
      body: JSON.stringify(answer.body),
    })
  })
  return bodies
}

const WRONG_PASSWORD: FakeAnswer = { status: 401, body: { error: 'invalid credentials' } }
const TOKEN_REJECTED: FakeAnswer = { status: 400, body: { error: REJECTED_MESSAGE } }

async function submitLogin(page: Page) {
  await page.getByLabel('Email').fill('siswa@example.com')
  await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
}

interface FormCase {
  path: string
  action: string
  endpoint: string
  submit: (page: Page) => Promise<void>
}

const FORMS: FormCase[] = [
  { path: '/masuk', action: 'login', endpoint: '/auth/login', submit: submitLogin },
  {
    path: '/daftar',
    action: 'register',
    endpoint: '/auth/register',
    submit: async (page) => {
      await page.getByLabel('Nama lengkap').fill('Budi Santoso')
      await page.getByLabel('Email').fill('budi@example.com')
      await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
      await page.getByLabel(/Saya setuju dengan/).check()
      await page.getByRole('button', { name: 'Buat akun', exact: true }).click()
    },
  },
  {
    path: '/lupa-password',
    action: 'forgot-password',
    endpoint: '/auth/password/forgot',
    submit: async (page) => {
      await page.getByLabel('Email').fill('siswa@example.com')
      await page.getByRole('button', { name: 'Kirim tautan reset' }).click()
    },
  },
  {
    path: '/password-baru?token=reset-link',
    action: 'reset-password',
    endpoint: '/auth/password/reset',
    submit: async (page) => {
      await page.getByLabel('Kata sandi baru', { exact: true }).fill('password123')
      await page.getByLabel('Ulangi kata sandi baru').fill('password123')
      await page.getByRole('button', { name: 'Simpan kata sandi' }).click()
    },
  },
  {
    path: '/verifikasi-email?email=siswa@example.com',
    action: 'resend-verification',
    endpoint: '/auth/email/resend',
    submit: (page) => page.getByRole('button', { name: 'Kirim ulang kode' }).click(),
  },
]

test.describe('Turnstile with a site key', () => {
  test.beforeEach(async ({ page }) => {
    await mockSignedOut(page)
    await enableTurnstile(page)
  })

  for (const form of FORMS) {
    test(`${form.path} sends its token and shows a rejected verification`, async ({ page }) => {
      await stubTurnstileScript(page)
      const bodies = await recordRequests(page, form.endpoint, TOKEN_REJECTED)
      await gotoHydrated(page, form.path)

      await form.submit(page)

      await expect(page.getByRole('alert').filter({ hasText: REJECTED_MESSAGE })).toBeVisible()
      expect(bodies[0]).toMatchObject({ turnstileToken: 'token-1' })
      expect(await renderedActions(page)).toEqual([form.action])
    })
  }

  test('a failed login resets the widget, so the next attempt sends a fresh token', async ({ page }) => {
    await stubTurnstileScript(page)
    const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
    await gotoHydrated(page, '/masuk')

    await submitLogin(page)
    await expect(page.getByText('Email atau kata sandi tidak cocok.')).toBeVisible()
    await submitLogin(page)

    await expect.poll(() => bodies.map((body) => body.turnstileToken)).toEqual(['token-1', 'token-2'])
  })

  test('resending the reset email sends its own token', async ({ page }) => {
    await stubTurnstileScript(page)
    await page.clock.install()
    const bodies = await recordRequests(page, '/auth/password/forgot', { status: 200, body: {} })
    await gotoHydrated(page, '/lupa-password')
    await page.getByLabel('Email').fill('siswa@example.com')
    await page.getByRole('button', { name: 'Kirim tautan reset' }).click()
    await expect(page.getByRole('heading', { name: 'Cek emailmu' })).toBeVisible()

    await page.clock.runFor(61_000)
    await page.getByRole('button', { name: 'Kirim ulang' }).click()

    await expect.poll(() => bodies.length).toBe(2)
    expect(bodies[1]!.turnstileToken).toBeTruthy()
    expect(bodies[1]!.turnstileToken).not.toBe(bodies[0]!.turnstileToken)
  })

  test('an expired token is replaced before submitting', async ({ page }) => {
    await stubTurnstileScript(page)
    const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
    await gotoHydrated(page, '/masuk')

    await expireToken(page)
    await submitLogin(page)

    await expect.poll(() => bodies[0]?.turnstileToken).toBe('token-2')
  })

  test('a blocked script shows why, and retrying recovers the form', async ({ page }) => {
    await blockTurnstileScript(page)
    const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
    await gotoHydrated(page, '/masuk')
    await submitLogin(page)

    await expect(page.getByRole('alert')).toContainText(LOAD_FAILED_MESSAGE)
    await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeEnabled()
    expect(bodies).toHaveLength(0)

    await unblockTurnstileScript(page)
    await page.getByRole('button', { name: 'Coba lagi' }).press('Enter')
    await expect(page.getByText(LOAD_FAILED_MESSAGE)).toBeHidden()
    await submitLogin(page)

    await expect.poll(() => bodies[0]?.turnstileToken).toBe('token-1')
  })

  test('an unanswered challenge keeps the button busy, then says what to do', async ({ page }) => {
    await stubTurnstileScript(page, 'silent')
    const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
    await gotoHydrated(page, '/masuk')

    await submitLogin(page)

    await expect(page.getByRole('button', { name: 'Menyiapkan akunmu…' })).toBeDisabled()
    await expect(page.getByRole('alert')).toContainText(UNFINISHED_MESSAGE, { timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeEnabled()
    expect(bodies).toHaveLength(0)
  })

  test('a failed challenge is reported without waiting for the timeout', async ({ page }) => {
    await stubTurnstileScript(page, 'error')
    await gotoHydrated(page, '/masuk')

    await submitLogin(page)

    await expect(page.getByRole('alert')).toContainText(UNFINISHED_MESSAGE)
  })

  test('a visible challenge has to be solved before the form is sent', async ({ page }) => {
    await stubTurnstileScript(page, 'interactive')
    const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
    await gotoHydrated(page, '/masuk')

    await submitLogin(page)
    await expect(page.getByRole('alert')).toContainText(NEEDS_INTERACTION_MESSAGE)
    expect(bodies).toHaveLength(0)

    await solveChallenge(page)
    await expect(page.getByText(NEEDS_INTERACTION_MESSAGE)).toBeHidden()
    await submitLogin(page)

    await expect.poll(() => bodies[0]?.turnstileToken).toBe('token-1')
  })

  test('the login modal renders the widget on open and removes it on close', async ({ page }) => {
    // Tall enough that the sticky header does not cover the modal's close button.
    await page.setViewportSize({ width: 1280, height: 1000 })
    await stubTurnstileScript(page)
    const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
    await gotoHydrated(page, `/checkout/${PACKAGE_DETAILS['paket-hemat-skd-kedinasan']!.slug}`)
    expect(await activeWidgets(page)).toBe(0)

    await page.getByRole('button', { name: 'Masuk untuk melanjutkan' }).click()
    await submitLogin(page)
    await expect(page.getByText('Email atau kata sandi tidak cocok.')).toBeVisible()
    expect(bodies[0]!.turnstileToken).toBe('token-1')
    expect(await activeWidgets(page)).toBe(1)

    await page.getByRole('button', { name: 'Tutup' }).click()
    await expect.poll(() => activeWidgets(page)).toBe(0)

    await page.getByRole('button', { name: 'Masuk untuk melanjutkan' }).click()
    await expect.poll(() => activeWidgets(page)).toBe(1)
  })

  test('only Cloudflare may be framed', async ({ page }) => {
    const response = await page.goto('/masuk')
    const policy = response!.headers()['content-security-policy']!

    expect(policy).toContain('frame-src https://challenges.cloudflare.com;')
    expect(policy).toMatch(/script-src [^;]*https:\/\/challenges\.cloudflare\.com/)
  })
})

test('without a site key the login form loads no widget and sends no token', async ({ page }) => {
  let scriptRequested = false
  page.on('request', (request) => {
    if (request.url().includes('challenges.cloudflare.com')) scriptRequested = true
  })
  await mockSignedOut(page)
  const bodies = await recordRequests(page, '/auth/login', WRONG_PASSWORD)
  await gotoHydrated(page, '/masuk')

  await submitLogin(page)
  await expect(page.getByText('Email atau kata sandi tidak cocok.')).toBeVisible()

  expect(bodies[0]).not.toHaveProperty('turnstileToken')
  expect(scriptRequested).toBe(false)
  await expect(page.getByRole('group', { name: 'Verifikasi keamanan' })).toHaveCount(0)
})
