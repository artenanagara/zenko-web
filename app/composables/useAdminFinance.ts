import type {
  FinanceBimbelRow,
  FinanceExportReport,
  FinanceUnpaidOrderRow,
  FinanceBuyerRow,
  FinancePackageRow,
  FinanceRangeQuery,
  FinanceSellerRow,
  FinanceSummary,
} from '#shared/types/admin-finance'

/**
 * Laporan keuangan admin — GET /admin/finance/*.
 *
 * Client-only, same as every admin composable: the session cookie is HttpOnly
 * on the API origin. All arithmetic lives in zenko-api; this only fetches.
 */

export type FinancePreset = 'this-month' | 'last-month' | 'last-30' | 'this-year' | 'custom'

/** Today's WIB calendar date as YYYY-MM-DD. */
function wibDate(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

/** The inclusive WIB date range a preset stands for, as of now. */
export function financePresetRange(preset: Exclude<FinancePreset, 'custom'>, now = new Date()): FinanceRangeQuery {
  const today = wibDate(now)
  const [y, m] = today.split('-').map(Number) as [number, number]
  const pad = (n: number) => String(n).padStart(2, '0')

  switch (preset) {
    case 'this-month':
      return { from: `${y}-${pad(m)}-01`, to: today }
    case 'last-month': {
      const ly = m === 1 ? y - 1 : y
      const lm = m === 1 ? 12 : m - 1
      // Day 0 of the current month is the last day of the previous one.
      const lastDay = new Date(Date.UTC(y, m - 1, 0)).getUTCDate()
      return { from: `${ly}-${pad(lm)}-01`, to: `${ly}-${pad(lm)}-${pad(lastDay)}` }
    }
    case 'last-30':
      return { from: wibDate(new Date(now.getTime() - 29 * 86_400_000)), to: today }
    case 'this-year':
      return { from: `${y}-01-01`, to: today }
  }
}

function useFinanceResource<T>(path: () => string | null, initial: T, fallback: string) {
  const { public: config } = useRuntimeConfig()
  const data = ref(initial) as Ref<T>
  const pending = ref(false)
  const error = ref('')

  async function load(range: FinanceRangeQuery) {
    const target = path()
    if (!target) return
    pending.value = true
    error.value = ''
    try {
      data.value = await useApiFetch<T>(target, {
        baseURL: config.apiBase,
        credentials: 'include',
        query: { from: range.from, to: range.to },
      })
    }
    catch (cause) {
      error.value = tutorApiMessage(cause, fallback)
    }
    finally {
      pending.value = false
    }
  }

  return { data, pending, error, load }
}

export function useAdminFinanceSummary() {
  return useFinanceResource<FinanceSummary | null>(
    () => '/admin/finance/summary', null, 'Ringkasan keuangan belum berhasil dimuat.')
}

export function useAdminFinancePackages() {
  return useFinanceResource<FinancePackageRow[]>(
    () => '/admin/finance/packages', [], 'Penjualan per paket belum berhasil dimuat.')
}

export function useAdminFinanceSellers() {
  return useFinanceResource<FinanceSellerRow[]>(
    () => '/admin/finance/sellers', [], 'Saldo penjual belum berhasil dimuat.')
}

export function useAdminFinanceBimbel() {
  return useFinanceResource<FinanceBimbelRow[]>(
    () => '/admin/finance/bimbel', [], 'Langganan bimbel belum berhasil dimuat.')
}

/** Buyers of one package; `slug` is reactive so the modal can switch packages. */
export function useAdminFinanceBuyers(slug: Ref<string>) {
  return useFinanceResource<FinanceBuyerRow[]>(
    () => (slug.value ? `/admin/finance/packages/${encodeURIComponent(slug.value)}/buyers` : null),
    [],
    'Daftar pembeli belum berhasil dimuat.',
  )
}

export function useAdminFinanceUnpaid() {
  return useFinanceResource<FinanceUnpaidOrderRow[]>(
    () => '/admin/finance/unpaid', [], 'Order belum lunas belum berhasil dimuat.')
}

/** Display names for payment_channel values; unknown ones show raw. */
export const FINANCE_CHANNEL_LABEL: Record<string, string> = {
  doku_qris: 'QRIS otomatis (DOKU)',
  manual_qris: 'QRIS manual',
}

/**
 * Downloads one report as CSV. Fetched rather than linked: the session
 * cookie lives on the API origin, and a fetch with credentials is the one
 * path that carries it the same way every other admin call does.
 */
export async function downloadFinanceCsv(report: FinanceExportReport, range: FinanceRangeQuery): Promise<void> {
  const { public: config } = useRuntimeConfig()
  // Plain $fetch: useApiFetch is typed for JSON responses, and a GET needs
  // none of the CSRF handling it adds.
  const blob = await $fetch<Blob>('/admin/finance/export', {
    baseURL: config.apiBase,
    credentials: 'include',
    query: { report, from: range.from, to: range.to },
    responseType: 'blob',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `zenko-${report}-${range.from}_${range.to}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
