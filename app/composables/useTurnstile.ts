/**
 * Connects a form to its `<TurnstileWidget ref="turnstile" />`: waits for a
 * token, hands it to the request, and resets the widget afterwards, because a
 * token works only once.
 *
 * With no site key configured the request simply goes out without a token.
 */

/** What <TurnstileWidget> exposes to the form around it. */
export interface TurnstileWidgetHandle {
  /** The token to send, or null once the widget has told the user what is wrong. */
  requestToken: () => Promise<string | null>
  reset: () => void
}

/**
 * The form was not sent. `message` is empty on purpose: the widget is already
 * showing the reason next to its own retry button, and repeating it in the
 * form's error box would announce it twice.
 */
export interface TurnstileFailure {
  ok: false
  reason: 'security'
  message: ''
}

const NOT_SENT: TurnstileFailure = { ok: false, reason: 'security', message: '' }

export function useTurnstile() {
  const { public: config } = useRuntimeConfig()
  const widget = useTemplateRef<TurnstileWidgetHandle>('turnstile')

  async function submitWithToken<Result>(
    send: (turnstileToken?: string) => Promise<Result>,
  ): Promise<Result | TurnstileFailure> {
    if (!config.turnstileSiteKey) return send()

    const token = await widget.value?.requestToken()
    if (!token) return NOT_SENT

    try {
      return await send(token)
    }
    finally {
      widget.value?.reset()
    }
  }

  return { submitWithToken }
}
