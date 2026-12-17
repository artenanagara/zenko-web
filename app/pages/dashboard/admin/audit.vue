<script setup lang="ts">
import type { AdminAuditAction, AdminAuditEvent } from '#shared/types/admin-insights'

/**
 * Riwayat tindakan admin — siapa melakukan apa, kapan. API mencatat setiap
 * permintaan admin yang mengubah sesuatu dan berhasil, termasuk route admin
 * yang ditambahkan kelak. Hanya keputusan dan alasannya yang disimpan, bukan
 * seluruh isi permintaan (verifikasi ulang membawa kata sandi).
 *
 * Catatan dimulai sejak fitur ini terpasang; tindakan sebelum itu tidak ada.
 */
definePageMeta({
  layout: 'dashboard',
  middleware: 'auth',
  roles: ['admin'],
})

useHead({
  title: 'Riwayat Tindakan Admin | Zenko',
  meta: [{ name: 'robots', content: 'noindex' }],
})

const PAGE = 50

const query = ref('')
const route = ref('')
const events = ref<AdminAuditEvent[]>([])
const actions = ref<AdminAuditAction[]>([])
const pending = ref(false)
const loadingMore = ref(false)
const loaded = ref(false)
const hasMore = ref(false)
const error = ref('')

const actionOptions = computed(() => [
  { value: '', label: 'Semua tindakan' },
  ...[...actions.value]
    .sort((a, b) => a.action.localeCompare(b.action, 'id'))
    .map(a => ({ value: a.route, label: a.action })),
])

async function load(more = false) {
  const last = events.value.at(-1)
  if (more) loadingMore.value = true
  else pending.value = true
  error.value = ''
  try {
    const page = await fetchAdminAudit({
      q: query.value.trim(),
      route: route.value,
      limit: PAGE,
      before: more && last ? last.createdAt : undefined,
      beforeId: more && last ? last.id : undefined,
    })
    events.value = more ? [...events.value, ...page] : page
    hasMore.value = page.length === PAGE
  }
  catch (cause) {
    error.value = tutorApiMessage(cause, 'Riwayat belum berhasil dimuat.')
  }
  finally {
    pending.value = false
    loadingMore.value = false
    loaded.value = true
  }
}

onMounted(async () => {
  load()
  try {
    actions.value = await fetchAdminAuditActions()
  }
  catch {
    // Filter tindakan hanya pelengkap; daftarnya tetap jalan tanpa ini.
  }
})
watch(route, () => load())

/** Tautan ke objek yang ditindak, bila ada halamannya. */
function targetLink(e: AdminAuditEvent): { label: string, to?: string } | null {
  const p = e.params
  if (p.accountId && e.route.startsWith('/admin/students')) return { label: 'Lihat siswa', to: `/dashboard/admin/students/${p.accountId}` }
  if (p.accountId && e.route.startsWith('/admin/tutors')) return { label: 'Lihat tutor', to: `/dashboard/admin/tutors/${p.accountId}` }
  if (p.id && e.route.startsWith('/admin/products/')) return { label: 'Lihat produk', to: `/dashboard/admin/products/${p.id}` }
  if (p.id && e.route.startsWith('/admin/bimbels/')) return { label: 'Lihat bimbel', to: `/dashboard/admin/bimbels/${p.id}` }
  const id = p.id || p.reviewId || p.orderId || p.accountId || p.changeId
  return id ? { label: `ID ${id}` } : null
}

function detailEntries(e: AdminAuditEvent) {
  return Object.entries(e.detail).map(([key, value]) => ({
    key,
    label: AUDIT_DETAIL_LABEL[key] ?? key,
    value: typeof value === 'boolean' ? (value ? 'Ya' : 'Tidak') : String(value),
  }))
}

const METHOD_TONE: Record<string, 'danger' | 'brand' | 'neutral'> = {
  DELETE: 'danger',
  POST: 'brand',
  PATCH: 'brand',
}
</script>

<template>
  <div class="grid min-w-0 gap-6">
    <AppPageHeader
      title="Riwayat Tindakan Admin"
      description="Setiap tindakan admin yang mengubah data: moderasi, verifikasi pembayaran, pencairan, penghapusan, perubahan bagi hasil, dan lainnya. Tercatat otomatis sejak fitur ini aktif."
    />

    <DashboardPanel>
      <div class="grid gap-4">
        <form class="grid gap-3 sm:grid-cols-[1fr_16rem_auto] sm:items-end" role="search" @submit.prevent="load()">
          <AppInput id="admin-audit-search" v-model="query" label="Cari" placeholder="Email admin, ID, atau isi alasan…" />
          <AppSelect id="admin-audit-action" v-model="route" label="Tindakan" :options="actionOptions" />
          <AppButton type="submit" :loading="pending">Cari</AppButton>
        </form>

        <AppInlineMessage v-if="error" type="error">{{ error }}</AppInlineMessage>
        <DashboardSkeleton v-else-if="pending && !loaded" :count="5" label="Memuat riwayat..." />
        <AppEmptyState
          v-else-if="events.length === 0"
          title="Belum ada tindakan tercatat"
          description="Tindakan admin akan muncul di sini begitu ada yang menyetujui, menolak, memverifikasi, atau menghapus sesuatu."
        />

        <ol v-else class="grid">
          <li
            v-for="e in events"
            :key="e.id"
            class="grid gap-1.5 border-b border-hairline py-4 first:pt-0 last:border-b-0"
          >
            <div class="flex flex-wrap items-center gap-2">
              <DashboardBadge :tone="METHOD_TONE[e.method] ?? 'neutral'">{{ e.target || e.method }}</DashboardBadge>
              <span class="font-semibold text-ink">{{ e.action }}</span>
              <template v-if="targetLink(e)">
                <NuxtLink v-if="targetLink(e)?.to" :to="targetLink(e)!.to!" class="text-[0.86rem] font-semibold text-primary hover:underline">{{ targetLink(e)!.label }}</NuxtLink>
                <span v-else class="text-[0.8rem] text-muted tabular-nums break-all">{{ targetLink(e)!.label }}</span>
              </template>
            </div>
            <dl v-if="detailEntries(e).length" class="flex flex-wrap gap-x-4 gap-y-1 text-[0.86rem]">
              <div v-for="d in detailEntries(e)" :key="d.key" class="flex min-w-0 gap-1.5">
                <dt class="text-muted">{{ d.label }}:</dt>
                <dd class="min-w-0 break-words text-ink">{{ d.value }}</dd>
              </div>
            </dl>
            <p class="text-[0.8rem] text-muted">
              {{ e.actorName || e.actorEmail || e.actorId }}<span v-if="e.actorName && e.actorEmail"> ({{ e.actorEmail }})</span>
              · {{ formatDateTime(e.createdAt) }}
            </p>
          </li>
        </ol>

        <div v-if="hasMore && !error" class="flex justify-center">
          <AppButton variant="outline" size="sm" :loading="loadingMore" @click="load(true)">Muat lebih lama</AppButton>
        </div>
      </div>
    </DashboardPanel>
  </div>
</template>
