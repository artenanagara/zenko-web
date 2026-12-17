import type {
  AdminAuditAction,
  AdminAuditEvent,
  AdminOrderDetail,
  AdminOrderRow,
  AdminOrderStatus,
  AdminReviewRow,
  AdminStudentDetail,
  AdminTryoutStats,
} from '#shared/types/admin-insights'

/**
 * Layar baca admin: riwayat tindakan admin, detail siswa, pencarian order,
 * antrean ulasan, dan statistik tryout per paket. Semua angka dari API;
 * di sini hanya pemanggilan dan label tampilan.
 *
 * Pola client-only yang sama dengan composable admin lain: cookie sesi
 * HttpOnly di origin API, jadi panggil setelah mount.
 */

function adminGet<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T> {
  const { public: config } = useRuntimeConfig()
  const clean: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') clean[key] = value
  }
  return useApiFetch<T>(path, {
    baseURL: config.apiBase,
    credentials: 'include',
    query: clean,
  })
}

export function fetchAdminStudentDetail(accountId: string) {
  return adminGet<AdminStudentDetail>(`/admin/students/${encodeURIComponent(accountId)}`)
}

export function searchAdminOrders(q: string, status: '' | AdminOrderStatus) {
  return adminGet<AdminOrderRow[]>('/admin/orders', { q: q.trim(), status })
}

export function fetchAdminOrder(invoice: string) {
  return adminGet<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(invoice)}`)
}

export function fetchAdminReviews(filter: { status: '' | 'published' | 'hidden', rating: number, q: string }) {
  return adminGet<AdminReviewRow[]>('/admin/reviews', {
    status: filter.status,
    rating: filter.rating || undefined,
    q: filter.q.trim(),
  })
}

/** PATCH /admin/reviews/:id — tampilkan atau sembunyikan ulasan dari publik. */
export async function setAdminReviewPublished(reviewId: string, published: boolean) {
  const { public: config } = useRuntimeConfig()
  return await useApiFetch(`/admin/reviews/${encodeURIComponent(reviewId)}`, {
    baseURL: config.apiBase,
    credentials: 'include',
    method: 'PATCH',
    body: { published },
  })
}

export function fetchAdminTryoutStats(productId: string) {
  return adminGet<AdminTryoutStats>(`/admin/products/${encodeURIComponent(productId)}/tryout-stats`)
}

export function fetchAdminAudit(filter: { q?: string, actor?: string, route?: string, before?: number, beforeId?: string, limit?: number }) {
  return adminGet<AdminAuditEvent[]>('/admin/audit', filter)
}

export function fetchAdminAuditActions() {
  return adminGet<AdminAuditAction[]>('/admin/audit/actions')
}

export const ORDER_STATUS_LABEL: Record<AdminOrderStatus, { label: string, tone: 'warning' | 'brand' | 'danger' | 'success' | 'neutral' }> = {
  pending: { label: 'Menunggu bayar', tone: 'warning' },
  verifying: { label: 'Menunggu verifikasi', tone: 'brand' },
  paid: { label: 'Lunas', tone: 'success' },
  expired: { label: 'Kedaluwarsa', tone: 'danger' },
}

/** Label status order; menerima string mentah dari slot tabel yang tidak bertipe. */
export function orderStatusLabel(status: string) {
  return ORDER_STATUS_LABEL[status as AdminOrderStatus] ?? { label: status, tone: 'neutral' as const }
}

export const PAYMENT_CHANNEL_LABEL: Record<string, string> = {
  doku_qris: 'QRIS otomatis (DOKU)',
  manual_qris: 'QRIS manual',
}

/** "1 j 5 m" / "12 m 3 d" — durasi pengerjaan yang ringkas. */
export function formatDurationShort(seconds?: number): string {
  if (!seconds || seconds <= 0) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h} j ${m} m`
  if (m > 0) return `${m} m ${s} d`
  return `${s} d`
}

/** Label nilai detail audit agar admin tidak membaca nama field mentah. */
export const AUDIT_DETAIL_LABEL: Record<string, string> = {
  approve: 'Disetujui',
  action: 'Keputusan',
  status: 'Status',
  reason: 'Alasan',
  reference: 'Referensi',
  published: 'Ditampilkan',
  email: 'Email',
  percent: 'Persentase',
  startsAt: 'Mulai',
  endsAt: 'Selesai',
  internalReason: 'Alasan internal',
  noteForTutor: 'Catatan untuk tutor',
  toAccountId: 'Akun tujuan',
}
