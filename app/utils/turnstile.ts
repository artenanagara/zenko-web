/**
 * Loader for Cloudflare's Turnstile script, shared by every auth form.
 *
 * Explicit rendering, because the forms are Vue components that mount and
 * unmount: the implicit mode scans the page once and would miss a login modal
 * opened later. https://developers.cloudflare.com/turnstile/
 */

export interface TurnstileOptions {
  'sitekey': string
  'action': string
  'theme': 'light' | 'dark' | 'auto'
  'language': string
  'size': 'flexible' | 'normal' | 'compact'
  'appearance': 'always' | 'execute' | 'interaction-only'
  'refresh-expired': 'auto' | 'manual' | 'never'
  'response-field': boolean
  'callback': (token: string) => void
  /** Returning true tells Turnstile the error is handled, so it stays out of the console. */
  'error-callback': (code: string) => boolean
  'expired-callback': () => void
  'unsupported-callback': () => void
  'before-interactive-callback': () => void
}

export interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileOptions) => string | undefined
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/** Some blockers leave the request hanging instead of failing it. */
const LOAD_TIMEOUT_MS = 10_000

let pendingLoad: Promise<TurnstileApi> | null = null

/** Loads the script once per tab. A failed load is forgotten, so calling again retries. */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)

  pendingLoad ??= insertScript().finally(() => {
    pendingLoad = null
  })
  return pendingLoad
}

function insertScript(): Promise<TurnstileApi> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')

    const fail = () => {
      clearTimeout(timeout)
      script.remove()
      reject(new Error('Turnstile script did not load'))
    }
    const timeout = setTimeout(fail, LOAD_TIMEOUT_MS)

    script.onerror = fail
    script.onload = () => {
      if (!window.turnstile) return fail()
      clearTimeout(timeout)
      resolve(window.turnstile)
    }
    script.async = true
    script.src = SCRIPT_URL
    document.head.appendChild(script)
  })
}
