<script setup lang="ts">
/**
 * Cloudflare Turnstile inside an auth form. Most people never see it: the
 * challenge runs in the background, and the row only takes up space when
 * Cloudflare wants a click or when something went wrong.
 *
 * Drive it through useTurnstile(). Renders nothing without a site key.
 */
import type { TurnstileWidgetHandle } from '~/composables/useTurnstile'
import type { TurnstileApi } from '~/utils/turnstile'

const props = defineProps<{
  /** Names the form in Cloudflare's analytics, e.g. "login". */
  action: string
}>()

type Problem = 'load-failed' | 'unfinished' | 'needs-interaction'

const MESSAGES: Record<Problem, string> = {
  'load-failed': 'Verifikasi keamanan gagal dimuat. Periksa koneksi internetmu atau matikan pemblokir iklan, lalu coba lagi.',
  'unfinished': 'Verifikasi keamanan belum selesai. Tunggu sebentar, lalu coba lagi.',
  'needs-interaction': 'Selesaikan verifikasi keamanan dulu, lalu kirim lagi.',
}

/** How long a submit waits for a token before telling the user. */
const TOKEN_WAIT_MS = 10_000

/**
 * Just under Cloudflare's 300 seconds. The expiry callback normally gets there
 * first, but a laptop waking from sleep can submit before its timers catch up.
 */
const TOKEN_LIFETIME_MS = 290_000

/** `flexible` refuses to go narrower than this; `compact` fits below it. */
const FLEXIBLE_MIN_WIDTH = 300

const { public: config } = useRuntimeConfig()

// Client-only, so the server and the first client render agree on "nothing".
const isActive = ref(false)
const isChallengeVisible = ref(false)
const problem = ref<Problem | ''>('')
const isRowVisible = computed(() => isChallengeVisible.value || problem.value !== '')
const canRetry = computed(() => problem.value === 'load-failed' || problem.value === 'unfinished')

const root = ref<HTMLElement | null>(null)
const container = ref<HTMLElement | null>(null)

let api: TurnstileApi | null = null
let widgetId: string | undefined
let token: { value: string, receivedAt: number } | null = null
let hasFailed = false
let isStarting = false
let isUnmounted = false
let settleRequest: ((token: string | null) => void) | null = null

onMounted(async () => {
  if (!config.turnstileSiteKey) return
  isActive.value = true
  await nextTick()
  start()
})

onBeforeUnmount(() => {
  isUnmounted = true
  settleRequest?.(null)
  if (widgetId) api?.remove(widgetId)
  widgetId = undefined
})

async function start() {
  if (isStarting) return
  isStarting = true
  try {
    api = await loadTurnstile()
    if (!isUnmounted) render(api)
  }
  catch {
    if (!isUnmounted) fail('load-failed')
  }
  finally {
    isStarting = false
  }
}

function render(turnstile: TurnstileApi) {
  if (!container.value) return
  widgetId = turnstile.render(container.value, {
    'sitekey': config.turnstileSiteKey,
    'action': props.action,
    'theme': 'light',
    'language': 'id',
    'size': availableWidth() < FLEXIBLE_MIN_WIDTH ? 'compact' : 'flexible',
    'appearance': 'interaction-only',
    // Expiry resets the widget here, so Turnstile must not also do it itself.
    'refresh-expired': 'manual',
    // The token travels in the JSON body, not in a hidden form field.
    'response-field': false,
    'callback': acceptToken,
    'error-callback': () => {
      reportFailedChallenge()
      return true
    },
    'expired-callback': reset,
    'unsupported-callback': reportFailedChallenge,
    'before-interactive-callback': askForInteraction,
  })
}

/** Measured on the form: the row itself has no width while it is hidden. */
function availableWidth() {
  return root.value?.parentElement?.clientWidth ?? 0
}

function acceptToken(value: string) {
  token = { value, receivedAt: Date.now() }
  hasFailed = false
  problem.value = ''
  settleRequest?.(value)
}

/** Quiet unless someone is waiting: Turnstile retries on its own meanwhile. */
function reportFailedChallenge() {
  token = null
  hasFailed = true
  if (settleRequest) fail('unfinished')
}

function askForInteraction() {
  isChallengeVisible.value = true
  if (settleRequest) fail('needs-interaction')
}

function fail(reason: Problem) {
  problem.value = reason
  settleRequest?.(null)
}

function reset() {
  token = null
  hasFailed = false
  isChallengeVisible.value = false
  if (widgetId) api?.reset(widgetId)
}

function hasFreshToken() {
  return token !== null && Date.now() - token.receivedAt < TOKEN_LIFETIME_MS
}

async function requestToken(): Promise<string | null> {
  problem.value = ''
  if (token && hasFreshToken()) return token.value

  if (token || hasFailed) reset()
  else if (isChallengeVisible.value) {
    problem.value = 'needs-interaction'
    return null
  }
  else if (!widgetId) start()

  return waitForToken()
}

function waitForToken(): Promise<string | null> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => fail('unfinished'), TOKEN_WAIT_MS)
    settleRequest = (value) => {
      clearTimeout(timeout)
      settleRequest = null
      resolve(value)
    }
  })
}

function retry() {
  // The button goes away with its message; keep the keyboard in the form.
  root.value?.focus({ preventScroll: true })
  problem.value = ''
  if (widgetId) reset()
  else start()
}

defineExpose<TurnstileWidgetHandle>({ requestToken, reset })
</script>

<template>
  <!-- Hidden means out of the flow, not just empty: an empty grid item would
       still add the form's gap. -->
  <div
    v-if="isActive"
    ref="root"
    role="group"
    aria-label="Verifikasi keamanan"
    tabindex="-1"
    class="focus:outline-none"
    :class="isRowVisible ? 'grid gap-3' : 'absolute size-0 overflow-hidden'"
  >
    <div ref="container" :class="{ 'absolute size-0 overflow-hidden': !isChallengeVisible }" />

    <AuthNotice v-if="problem" tone="warning">
      {{ MESSAGES[problem] }}
      <button
        v-if="canRetry"
        type="button"
        class="cursor-pointer font-semibold underline underline-offset-2"
        @click="retry"
      >
        Coba lagi
      </button>
    </AuthNotice>
  </div>
</template>
