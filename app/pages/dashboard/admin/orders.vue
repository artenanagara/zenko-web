<script setup lang="ts">
import type { AdminOrderDetail, AdminOrderRow, AdminOrderStatus } from '#shared/types/admin-insights'

/**
 * Cari order — ketik nomor invoice, nama, atau email pembeli, lalu buka
 * detailnya: status, item, nominal, bagi hasil yang tercatat di ledger, dan
 * dari mana pembelinya datang. Untuk menjawab "saya sudah bayar tapi paketnya
 * tidak muncul" tanpa harus menunggu antrean verifikasi. Baca saja:
 * keputusan bukti bayar tetap di halaman Verifikasi pembayaran.
 */
definePageMeta({
  layout: 'dashboard',
  middleware: 'auth',
  roles: ['admin'],
})

useHead({
  title: 'Cari Order | Zenko',
  meta: [{ name: 'robots', content: 'noindex' }],
})

const route = useRoute()
const router = useRouter()

const query = ref(String(route.query.q ?? ''))
const status = ref<'' | AdminOrderStatus>('')
const rows = ref<AdminOrderRow[]>([])
const pending = ref(false)
const error = ref('')
const loaded = ref(false)

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'paid', label: 'Lunas' },
  { value: 'pending', label: 'Menunggu bayar' },
  { value: 'verifying', label: 'Menunggu verifikasi' },
  { value: 'expired', label: 'Kedaluwarsa' },
]

async function search() {
  pending.value = true
  error.value = ''
  try {
    rows.value = await searchAdminOrders(query.value, status.value)
    const q = query.value.trim()
    if (q !== String(route.query.q ?? '')) {
      router.replace({ query: q ? { q } : {} })
    }
    // Datang dari tautan invoice (detail siswa): langsung buka detailnya.
    const exact = rows.value.find(r => r.invoice.toLowerCase() === q.toLowerCase())
    if (exact && rows.value.length === 1) openDetail(exact.invoice)
  }
  catch (cause) {
    error.value = tutorApiMessage(cause, 'Order belum berhasil dicari.')
  }
  finally {
    pending.value = false
    loaded.value = true
  }
}
onMounted(search)
watch(status, search)

const columns = [
  { key: 'invoice', label: 'Invoice' },
  { key: 'buyerName', label: 'Pembeli' },
  { key: 'items', label: 'Paket' },
  { key: 'createdAt', label: 'Dibuat' },
  { key: 'status', label: 'Status' },
  { key: 'amount', label: 'Nominal', align: 'right' as const },
  { key: 'actions', label: 'Aksi', align: 'right' as const },
]

/* --------------------------------------------------------------------------
 * Detail
 * ------------------------------------------------------------------------ */

const detailOpen = ref(false)
const detail = ref<AdminOrderDetail | null>(null)
const detailPending = ref(false)
const detailError = ref('')

async function openDetail(invoice: string) {
  detailOpen.value = true
  detail.value = null
  detailError.value = ''
  detailPending.value = true
  try {
    detail.value = await fetchAdminOrder(invoice)
  }
  catch (cause) {
    detailError.value = tutorApiMessage(cause, 'Detail order belum berhasil dimuat.')
  }
  finally {
    detailPending.value = false
  }
}

const attribution = computed(() => {
  const d = detail.value
  if (!d || !d.attributionSource) return ''
  if (d.attributionCampaign === 'bagikan_paket' && d.attributionSource === 'share') {
    return `Link Bagikan paket (${d.attributionMedium || 'lainnya'})`
  }
  return [d.attributionSource, d.attributionMedium, d.attributionCampaign].filter(Boolean).join(' · ')
})

/** Order lunas tanpa baris bagi hasil untuk paket tutor/bimbel = perlu dicek. */
const sharesNote = computed(() => {
  const d = detail.value
  if (!d || d.order.status !== 'paid') return ''
  if (d.shares.length === 0) return 'Belum ada bagi hasil tercatat. Wajar untuk paket milik Zenko; untuk paket tutor atau bimbel, ini perlu dicek.'
  return ''
})
</script>

<template>
  <div class="grid min-w-0 gap-6">
    <AppPageHeader
      title="Cari Order"
      description="Cari dengan nomor invoice, nama, atau email pembeli untuk melihat status pembayaran dan isi ordernya."
    />

    <DashboardPanel>
      <div class="grid gap-4">
        <form class="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end" role="search" @submit.prevent="search">
          <AppInput id="admin-order-search" v-model="query" label="Invoice, nama, atau email" placeholder="Mis. ZK-2612-0042 atau sari@gmail.com" />
          <AppSelect id="admin-order-status" v-model="status" label="Status" :options="STATUS_OPTIONS" />
          <AppButton type="submit" :loading="pending">
            <AppIcon name="magnifying-glass" :size="16" aria-hidden="true" />
            Cari
          </AppButton>
        </form>

        <AppInlineMessage v-if="error" type="error">{{ error }}</AppInlineMessage>
        <DashboardSkeleton v-else-if="pending && !loaded" :count="4" label="Mencari order..." />
        <AppEmptyState
          v-else-if="rows.length === 0"
          title="Order tidak ditemukan"
          description="Periksa lagi nomor invoice atau email pembeli."
        />
        <template v-else>
          <p class="text-[0.86rem] text-muted">
            {{ query.trim() ? `${rows.length} order cocok` : `${rows.length} order terbaru` }}{{ rows.length >= 50 ? ' (maksimal 50 ditampilkan)' : '' }}
          </p>
          <DashboardTable :columns="columns" :data="rows" primary-key="invoice" action-key="actions">
            <template #cell(invoice)="{ item }">
              <span class="block font-semibold text-ink tabular-nums">{{ item.invoice }}</span>
              <span class="block text-[0.8rem] text-muted">{{ PAYMENT_CHANNEL_LABEL[item.paymentChannel] ?? item.paymentChannel }}</span>
            </template>
            <template #cell(buyerName)="{ item }">
              <NuxtLink v-if="item.buyerEmail" :to="`/dashboard/admin/students/${item.accountId}`" class="block font-semibold text-ink hover:text-primary hover:underline">{{ item.buyerName || 'Tanpa nama' }}</NuxtLink>
              <span v-else class="block font-semibold text-ink">{{ item.buyerName || 'Tanpa nama' }}</span>
              <span class="block text-[0.82rem] text-muted">{{ item.buyerEmail || 'Akun terhapus' }}</span>
            </template>
            <template #cell(items)="{ value }"><span class="block max-w-64">{{ value }}</span></template>
            <template #cell(createdAt)="{ value }"><span class="whitespace-nowrap">{{ formatDateTime(value) }}</span></template>
            <template #cell(status)="{ item }">
              <DashboardBadge :tone="orderStatusLabel(item.status).tone">{{ orderStatusLabel(item.status).label }}</DashboardBadge>
            </template>
            <template #cell(amount)="{ value }"><span class="font-semibold tabular-nums">{{ formatRupiah(value) }}</span></template>
            <template #cell(actions)="{ item }">
              <AppButton variant="outline" size="xs" @click="openDetail(item.invoice)">Detail</AppButton>
            </template>
          </DashboardTable>
        </template>
      </div>
    </DashboardPanel>

    <AppModal v-model="detailOpen" :title="detail ? `Order ${detail.order.invoice}` : 'Detail order'">
      <DashboardSkeleton v-if="detailPending" :count="3" label="Memuat order..." />
      <AppInlineMessage v-else-if="detailError" type="error">{{ detailError }}</AppInlineMessage>
      <div v-else-if="detail" class="grid min-w-0 gap-5">
        <div class="flex flex-wrap items-center gap-2">
          <DashboardBadge :tone="ORDER_STATUS_LABEL[detail.order.status].tone">{{ ORDER_STATUS_LABEL[detail.order.status].label }}</DashboardBadge>
          <span class="text-[0.86rem] text-muted">{{ PAYMENT_CHANNEL_LABEL[detail.order.paymentChannel] ?? detail.order.paymentChannel }}</span>
        </div>

        <dl class="grid gap-x-6 gap-y-3 text-[0.9rem] sm:grid-cols-2">
          <div class="min-w-0">
            <dt class="text-[0.8rem] text-muted">Pembeli</dt>
            <dd class="font-semibold text-ink">
              <NuxtLink v-if="detail.buyerEmail" :to="`/dashboard/admin/students/${detail.accountId}`" class="hover:text-primary hover:underline">{{ detail.buyerName || 'Tanpa nama' }}</NuxtLink>
              <span v-else>{{ detail.buyerName || 'Tanpa nama' }}</span>
            </dd>
            <dd class="truncate text-muted">{{ detail.buyerEmail || 'Akun terhapus' }}</dd>
          </div>
          <div>
            <dt class="text-[0.8rem] text-muted">Dibuat</dt>
            <dd>{{ formatDateTime(detail.order.date) }}</dd>
          </div>
          <div>
            <dt class="text-[0.8rem] text-muted">Dibayar</dt>
            <dd>{{ detail.order.paidAt ? formatDateTime(detail.order.paidAt) : '—' }}</dd>
          </div>
          <div v-if="!detail.order.paidAt && detail.order.expiresAt">
            <dt class="text-[0.8rem] text-muted">Batas bayar</dt>
            <dd>{{ formatDateTime(detail.order.expiresAt) }}</dd>
          </div>
          <div v-if="detail.order.reference" class="min-w-0">
            <dt class="text-[0.8rem] text-muted">Referensi pembayaran</dt>
            <dd class="truncate tabular-nums">{{ detail.order.reference }}</dd>
          </div>
          <div v-if="attribution" class="min-w-0">
            <dt class="text-[0.8rem] text-muted">Sumber kunjungan</dt>
            <dd class="truncate">{{ attribution }}</dd>
          </div>
        </dl>

        <div class="grid gap-2">
          <h3 class="text-[0.92rem] font-semibold text-ink">Rincian</h3>
          <ul class="grid gap-2 text-[0.9rem]">
            <li v-for="item in detail.order.items" :key="item.slug" class="flex items-baseline justify-between gap-4">
              <span class="min-w-0">{{ item.title }} <span class="text-muted">· {{ item.category }}</span></span>
              <span class="whitespace-nowrap tabular-nums">{{ formatRupiah(item.price) }}</span>
            </li>
            <li v-if="detail.order.serviceFee" class="flex justify-between gap-4 text-muted">
              <span>Biaya layanan</span><span class="tabular-nums">{{ formatRupiah(detail.order.serviceFee) }}</span>
            </li>
            <li v-if="detail.order.uniqueCode" class="flex justify-between gap-4 text-muted">
              <span>Kode unik</span><span class="tabular-nums">{{ formatRupiah(detail.order.uniqueCode) }}</span>
            </li>
            <li class="flex justify-between gap-4 border-t border-hairline pt-2 font-semibold text-ink">
              <span>Total</span><span class="tabular-nums">{{ formatRupiah(detail.amount) }}</span>
            </li>
          </ul>
        </div>

        <div v-if="detail.order.status === 'paid'" class="grid gap-2">
          <h3 class="text-[0.92rem] font-semibold text-ink">Bagi hasil tercatat</h3>
          <p v-if="sharesNote" class="text-[0.86rem] text-muted">{{ sharesNote }}</p>
          <ul v-else class="grid gap-2 text-[0.9rem]">
            <li v-for="sh in detail.shares" :key="sh.productId" class="flex items-baseline justify-between gap-4">
              <span class="min-w-0">{{ sh.recipientName || sh.recipientId }} <span class="text-muted">· {{ sh.sharePercent }}% · cair {{ formatDate(sh.availableAt) }}</span></span>
              <span class="whitespace-nowrap tabular-nums">{{ formatRupiah(sh.amount) }}</span>
            </li>
          </ul>
        </div>
        <p v-else-if="detail.order.status === 'verifying'" class="text-[0.86rem]">
          Bukti bayar sedang menunggu keputusan.
          <NuxtLink to="/dashboard/admin/payments" class="font-semibold text-primary hover:underline">Buka Verifikasi pembayaran</NuxtLink>
        </p>
      </div>
    </AppModal>
  </div>
</template>
