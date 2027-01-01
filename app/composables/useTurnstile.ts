/**
 * Connects a form to its `<TurnstileWidget ref="turnstile" />`: says when the
 * form may be submitted, hands the token to the request, and resets the widget
 * afterwards, because a token works only once.
 *
 * With no site key configured the form is never held back and the request goes
 * out without a token.
 */

/** What <TurnstileWidget> exposes to the form around it. */
interface TurnstileWidgetHandle {
  isVerified: boolean
  takeToken: () => string | null
  reset: () => void
}

export interface TurnstileFailure {
  ok: false
  reason: 'security'
  message: string
}

const NOT_VERIFIED: TurnstileFailure = {
  ok: false,
  reason: 'security',
  message: 'Selesaikan verifikasi keamanan dulu, lalu kirim lagi.',
}

export function useTurnstile() {
  const { public: config } = useRuntimeConfig()
  const widget = useTemplateRef<TurnstileWidgetHandle>('turnstile')

  // Known only in the browser, so the server and the first client render agree.
  const isMounted = ref(false)
  onMounted(() => { isMounted.value = true })

  /** Bind to the submit button's `disabled`. */
  const isUnverified = computed(() =>
    isMounted.value && config.turnstileSiteKey !== '' && !widget.value?.isVerified)

  async function submitWithToken<Result>(
    send: (turnstileToken?: string) => Promise<Result>,
  ): Promise<Result | TurnstileFailure> {
    if (!config.turnstileSiteKey) return send()

    const token = widget.value?.takeToken()
    if (!token) return NOT_VERIFIED

    try {
      return await send(token)
    }
    finally {
      widget.value?.reset()
    }
  }

  return { isUnverified, submitWithToken }
}
