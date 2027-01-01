import type { Page } from '@playwright/test'

/** Cloudflare's published always-pass test key — never a real one in here. */
export const TEST_SITE_KEY = '1x00000000000000000000AA'

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js*'

/**
 * `pass` issues a token on every render and reset; `interactive` waits for
 * `solveChallenge`; `silent` never answers; `error` reports a failed challenge.
 */
type ChallengeMode = 'pass' | 'interactive' | 'silent' | 'error'

interface WidgetOptions {
  'sitekey': string
  'action': string
  'callback': (token: string) => void
  'error-callback': (code: string) => void
  'expired-callback': () => void
  'before-interactive-callback': () => void
}

interface TurnstileStub {
  renderedActions: string[]
  activeWidgets: number
  solve: () => void
  expire: () => void
}

/**
 * The dev server runs with no site key, which is also the shipped default.
 * Setting the key as the page's inline config script runs turns the widget on
 * for one test without paying for a second Nuxt server.
 *
 * Not done by rewriting the HTML in page.route(): Chromium treats a fulfilled
 * document as coming from the public network and then blocks its requests to
 * the stub API on loopback.
 */
export async function enableTurnstile(page: Page): Promise<void> {
  await page.addInitScript((siteKey) => {
    const nuxt = {}
    let config: { public: { turnstileSiteKey: string } }
    Object.defineProperty(nuxt, 'config', {
      enumerable: true,
      get: () => config,
      set: (value) => {
        config = value
        config.public.turnstileSiteKey = siteKey
      },
    })
    Object.defineProperty(window, '__NUXT__', {
      // Nuxt deletes it once the payload is read.
      configurable: true,
      get: () => nuxt,
      set: (value) => Object.assign(nuxt, value),
    })
  }, TEST_SITE_KEY)
}

/** Serves a fake api.js, so no test depends on Cloudflare being reachable. */
export async function stubTurnstileScript(page: Page, mode: ChallengeMode = 'pass'): Promise<void> {
  await page.route(SCRIPT_URL, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `(${installStub.toString()})(${JSON.stringify(mode)})`,
    }))
}

export async function blockTurnstileScript(page: Page): Promise<void> {
  await page.route(SCRIPT_URL, (route) => route.abort())
}

export async function unblockTurnstileScript(page: Page): Promise<void> {
  await page.unroute(SCRIPT_URL)
  await stubTurnstileScript(page)
}

export function solveChallenge(page: Page): Promise<void> {
  return page.evaluate(() => (window as unknown as { __turnstileStub: TurnstileStub }).__turnstileStub.solve())
}

export function expireToken(page: Page): Promise<void> {
  return page.evaluate(() => (window as unknown as { __turnstileStub: TurnstileStub }).__turnstileStub.expire())
}

export function renderedActions(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { __turnstileStub?: TurnstileStub }).__turnstileStub?.renderedActions ?? [])
}

export function activeWidgets(page: Page): Promise<number> {
  return page.evaluate(() =>
    (window as unknown as { __turnstileStub?: TurnstileStub }).__turnstileStub?.activeWidgets ?? 0)
}

/** Runs in the browser, serialised into the fake script: no outer references. */
function installStub(mode: ChallengeMode) {
  const widgets = new Map<string, WidgetOptions>()
  let issuedTokens = 0
  let widgetCount = 0

  const issueToken = (options: WidgetOptions) => options.callback(`token-${++issuedTokens}`)
  const latestWidget = () => [...widgets.values()].at(-1)!

  function challenge(id: string) {
    setTimeout(() => {
      const options = widgets.get(id)
      if (!options) return
      if (mode === 'pass') issueToken(options)
      if (mode === 'interactive') options['before-interactive-callback']()
      if (mode === 'error') options['error-callback']('300030')
    }, 0)
  }

  const stub: TurnstileStub = {
    renderedActions: [],
    get activeWidgets() { return widgets.size },
    solve: () => issueToken(latestWidget()),
    expire: () => latestWidget()['expired-callback'](),
  }

  Object.assign(window, {
    __turnstileStub: stub,
    turnstile: {
      render(_container: HTMLElement, options: WidgetOptions) {
        const id = `widget-${++widgetCount}`
        widgets.set(id, options)
        stub.renderedActions.push(options.action)
        challenge(id)
        return id
      },
      reset: (id: string) => challenge(id),
      remove: (id: string) => widgets.delete(id),
    },
  })
}
