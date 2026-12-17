<script setup lang="ts">
import type { AdminStudentDetail } from '#shared/types/admin-insights'

/**
 * Detail siswa (admin) — satu halaman untuk menjawab komplain siswa: semua
 * order apa pun statusnya, paket yang dimiliki lewat order lunas, riwayat
 * tryout, dan ulasan yang pernah ditulis. Baca saja; keputusan tetap lewat
 * halaman yang memilikinya (verifikasi pembayaran, moderasi ulasan).
 */
definePageMeta({
  layout: 'dashboard',
  middleware: 'auth',
  roles: ['admin'],
})

const route = useRoute()
const accountId = computed(() => String(route.params.id ?? ''))

const detail = ref<AdminStudentDetail | null>(null)
const pending = ref(true)
const error = ref('')

useHead({
  title: () => detail.value ? `${detail.value.user.name || detail.value.user.email} | Zenko` : 'Detail Siswa | Zenko',
  meta: [{ name: 'robots', content: 'noindex' }],
})

async function load() {
  pending.value = true
  error.value = ''
  try {
    detail.value = await fetchAdminStudentDetail(accountId.value)
  }
  catch (cause) {
    error.value = tutorApiMessage(cause, 'Siswa tidak ditemukan atau belum berhasil dimuat.')
  }
  finally {
    pending.value = false
  }
}
onMounted(load)

const breadcrumbs = computed(() => [
  { label: 'Siswa', to: '/dashboard/admin/students' },
  { label: detail.value?.user.name || 'Detail siswa', truncate: true },
])

const stats = computed(() => {
  const d = detail.value
  if (!d) return []
  const paid = d.orders.filter(o => o.status === 'paid')
  return [
    { label: 'Total belanja', value: formatRupiah(paid.reduce((sum, o) => sum + o.amount, 0)) },
    { label: 'Order lunas', value: `${paid.length} dari ${d.orders.length}` },
    { label: 'Paket dimiliki', value: String(d.owned.length) },
    { label: 'Tryout dikerjakan', value: String(d.attempts.length) },
  ]
})

const orderColumns = [
  { key: 'invoice', label: 'Invoice' },
  { key: 'items', label: 'Paket' },
  { key: 'createdAt', label: 'Dibuat' },
  { key: 'status', label: 'Status' },
  { key: 'amount', label: 'Nominal', align: 'right' as const },
]

const attemptColumns = [
  { key: 'packageTitle', label: 'Paket' },
  { key: 'number', label: 'Percobaan', align: 'right' as const },
  { key: 'score', label: 'Skor', align: 'right' as const },
  { key: 'durationSeconds', label: 'Durasi', align: 'right' as const },
  { key: 'finishedAt', label: 'Selesai' },
]

const ownedColumns = [
  { key: 'title', label: 'Paket' },
  { key: 'invoice', label: 'Dari invoice' },
  { key: 'paidAt', label: 'Dibayar' },
  { key: 'price', label: 'Harga', align: 'right' as const },
]

function scorePercent(score: number, max: number) {
  return max > 0 ? Math.round((score / max) * 100) : 0
}

function orderLink(invoice: string) {
  return { path: '/dashboard/admin/orders', query: { q: invoice } }
}
</script>

<template>
  <div class="grid min-w-0 gap-6">
    <AppPageHeader
      :title="detail?.user.name || 'Detail siswa'"
      :description="detail ? detail.user.email : 'Memuat data siswa…'"
    >
      <template #breadcrumbs>
        <AppBreadcrumbs :items="breadcrumbs" />
      </template>
    </AppPageHeader>

    <DashboardSkeleton v-if="pending && !detail" :count="4" label="Memuat siswa..." />

    <div v-else-if="error" class="flex flex-wrap items-center gap-3">
      <AppInlineMessage type="error">{{ error }}</AppInlineMessage>
      <NuxtLink to="/dashboard/admin/students" class="font-semibold text-primary hover:underline">Kembali ke daftar siswa</NuxtLink>
    </div>

    <template v-else-if="detail">
      <div class="flex flex-wrap items-center gap-2 text-[0.86rem] text-muted">
        <DashboardBadge :tone="detail.user.verified ? 'success' : 'warning'">
          {{ detail.user.verified ? 'Email terverifikasi' : 'Belum verifikasi' }}
        </DashboardBadge>
        <template v-if="detail.user.createdAt">
          <span>Bergabung {{ formatDate(detail.user.createdAt) }}</span>
          <span aria-hidden="true">·</span>
        </template>
        <span>Peran: {{ detail.user.role }}</span>
      </div>

      <DashboardStats :items="stats" />

      <DashboardPanel title="Order" description="Semua order siswa ini, termasuk yang belum dibayar dan yang kedaluwarsa.">
        <AppEmptyState v-if="detail.orders.length === 0" title="Belum ada order" description="Siswa ini belum pernah membuat order." />
        <DashboardTable v-else :columns="orderColumns" :data="detail.orders" primary-key="invoice">
          <template #cell(invoice)="{ item }">
            <NuxtLink :to="orderLink(item.invoice)" class="font-semibold text-primary tabular-nums hover:underline">{{ item.invoice }}</NuxtLink>
            <span class="block text-[0.8rem] text-muted">{{ PAYMENT_CHANNEL_LABEL[item.paymentChannel] ?? item.paymentChannel }}</span>
          </template>
          <template #cell(items)="{ value }"><span class="block max-w-64">{{ value }}</span></template>
          <template #cell(createdAt)="{ value }"><span class="whitespace-nowrap">{{ formatDateTime(value) }}</span></template>
          <template #cell(status)="{ item }">
            <DashboardBadge :tone="orderStatusLabel(item.status).tone">{{ orderStatusLabel(item.status).label }}</DashboardBadge>
          </template>
          <template #cell(amount)="{ value }"><span class="font-semibold tabular-nums">{{ formatRupiah(value) }}</span></template>
        </DashboardTable>
      </DashboardPanel>

      <DashboardPanel title="Paket dimiliki" description="Didapat dari order yang lunas. Paket bundel tercantum sebagai bundel; isinya ikut dimiliki.">
        <AppEmptyState v-if="detail.owned.length === 0" title="Belum memiliki paket" description="Paket muncul di sini setelah ordernya lunas." />
        <DashboardTable v-else :columns="ownedColumns" :data="detail.owned" primary-key="title">
          <template #cell(title)="{ item }">
            <NuxtLink :to="`/paket/${item.slug}`" class="font-semibold text-ink hover:underline">{{ item.title }}</NuxtLink>
            <span class="block text-[0.8rem] text-muted">{{ item.category }}</span>
          </template>
          <template #cell(invoice)="{ value }">
            <NuxtLink :to="orderLink(value)" class="tabular-nums text-primary hover:underline">{{ value }}</NuxtLink>
          </template>
          <template #cell(paidAt)="{ value }"><span class="whitespace-nowrap">{{ formatDateTime(value) }}</span></template>
          <template #cell(price)="{ value }"><span class="tabular-nums">{{ formatRupiah(value) }}</span></template>
        </DashboardTable>
      </DashboardPanel>

      <DashboardPanel title="Riwayat tryout" description="Setiap percobaan, terbaru di atas.">
        <AppEmptyState v-if="detail.attempts.length === 0" title="Belum ada tryout" description="Siswa ini belum menyelesaikan tryout apa pun." />
        <DashboardTable v-else :columns="attemptColumns" :data="detail.attempts" primary-key="packageTitle">
          <template #cell(packageTitle)="{ value }"><span class="font-semibold text-ink">{{ value }}</span></template>
          <template #cell(number)="{ value }"><span class="tabular-nums">ke-{{ value }}</span></template>
          <template #cell(score)="{ item }">
            <span class="font-semibold tabular-nums">{{ item.score }}</span>
            <span class="text-muted tabular-nums"> / {{ item.maxScore }} ({{ scorePercent(item.score, item.maxScore) }}%)</span>
            <DashboardBadge v-if="item.passed !== undefined" class="ml-2" :tone="item.passed ? 'success' : 'danger'">
              {{ item.passed ? 'Lulus' : 'Belum lulus' }}
            </DashboardBadge>
          </template>
          <template #cell(durationSeconds)="{ value }"><span class="tabular-nums">{{ formatDurationShort(value) }}</span></template>
          <template #cell(finishedAt)="{ value }"><span class="whitespace-nowrap">{{ formatDateTime(value) }}</span></template>
        </DashboardTable>
      </DashboardPanel>

      <DashboardPanel title="Ulasan yang ditulis">
        <template #action>
          <NuxtLink to="/dashboard/admin/reviews" class="text-[0.86rem] font-semibold text-primary hover:underline">Moderasi ulasan</NuxtLink>
        </template>
        <AppEmptyState v-if="detail.reviews.length === 0" title="Belum menulis ulasan" description="Ulasan paket dari siswa ini akan muncul di sini." />
        <ul v-else class="grid gap-3">
          <li v-for="r in detail.reviews" :key="r.id" class="grid gap-1 rounded-lg border border-hairline p-4">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-semibold text-ink">{{ r.productTitle || 'Produk terhapus' }}</span>
              <span class="text-warning" :aria-label="`${r.rating} dari 5 bintang`">{{ '★'.repeat(r.rating) }}<span class="text-hairline">{{ '★'.repeat(5 - r.rating) }}</span></span>
              <DashboardBadge :tone="r.isPublished ? 'success' : 'neutral'">{{ r.isPublished ? 'Tampil' : 'Disembunyikan' }}</DashboardBadge>
              <span v-if="r.isAnonymous" class="text-[0.8rem] text-muted">Anonim di publik</span>
            </div>
            <p v-if="r.reviewText" class="text-[0.92rem]">{{ r.reviewText }}</p>
            <span class="text-[0.8rem] text-muted">{{ formatDateTime(r.createdAt) }}</span>
          </li>
        </ul>
      </DashboardPanel>
    </template>
  </div>
</template>
