<script setup lang="ts">
/**
 * Cloudflare Turnstile inside an auth form. It sits above the submit button and
 * is always visible, so the order reads: fill in, verify, submit. The form
 * keeps its button disabled until `isVerified`; see useTurnstile().
 *
 * Renders nothing without a site key.
 */
import type { TurnstileApi } from '~/utils/turnstile'

const props = defineProps<{
  /** Names the form in Cloudflare's analytics, e.g. "login". */
  action: string
}>()

type Problem = 'load-failed' | 'challenge-failed'

const MESSAGES: Record<Problem, string> = {
  'load-failed': 'Verifikasi keamanan gagal dimuat. Periksa koneksi internetmu atau matikan pemblokir iklan, lalu coba lagi.',
  'challenge-failed': 'Verifikasi keamanan belum berhasil. Coba lagi sebentar lagi.',
}

/**
 * Just under Cloudflare's 300 seconds. The expiry callback normally gets there
 * first, but a laptop waking from sleep can submit before its timers catch up.
 */
const TOKEN_LIFETIME_MS = 290_000

/** `flexible` refuses to go narrower than this; `compact` fits below it. */
const FLEXIBLE_MIN_WIDTH = 300

const { public: config } = useRuntimeConfig()

const root = ref<HTMLElement | null>(null)
const container = ref<HTMLElement | null>(null)
const token = ref<{ value: string, receivedAt: number } | null>(null)
const problem = ref<Problem | ''>('')
const isVerified = computed(() => token.value !== null)

let api: TurnstileApi | null = null
let widgetId: string | undefined
let isStarting = false
let isUnmounted = false

onMounted(() => {
  if (config.turnstileSiteKey) start()
})

onBeforeUnmount(() => {
  isUnmounted = true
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
    problem.value = 'load-failed'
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
    'size': container.value.clientWidth < FLEXIBLE_MIN_WIDTH ? 'compact' : 'flexible',
    'appearance': 'always',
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
  })
}

function acceptToken(value: string) {
  token.value = { value, receivedAt: Date.now() }
  problem.value = ''
}

function reportFailedChallenge() {
  token.value = null
  problem.value = 'challenge-failed'
}

function reset() {
  token.value = null
  problem.value = ''
  if (widgetId) api?.reset(widgetId)
}

/** The token to send, or null when it went stale and has to be earned again. */
function takeToken(): string | null {
  if (!token.value) return null
  if (Date.now() - token.value.receivedAt < TOKEN_LIFETIME_MS) return token.value.value
  reset()
  return null
}

function retry() {
  // The button goes away with its message; keep the keyboard in the form.
  root.value?.focus({ preventScroll: true })
  reset()
  if (!widgetId) start()
}

defineExpose({ isVerified, takeToken, reset })
</script>

<template>
  <div
    v-if="config.turnstileSiteKey"
    ref="root"
    role="group"
    aria-label="Verifikasi keamanan"
    tabindex="-1"
    class="grid gap-3 focus:outline-none"
  >
    <!-- Cloudflare's widget is 65px tall; reserving it keeps the button from jumping. -->
    <div v-show="problem !== 'load-failed'" ref="container" class="min-h-[65px]" />

    <AuthNotice v-if="problem" tone="warning">
      {{ MESSAGES[problem] }}
      <button
        type="button"
        class="cursor-pointer font-semibold underline underline-offset-2"
        @click="retry"
      >
        Coba lagi
      </button>
    </AuthNotice>
  </div>
</template>
