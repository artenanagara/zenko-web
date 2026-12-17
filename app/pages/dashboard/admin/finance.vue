<script setup lang="ts">
import type { LinePoint } from '~/components/dashboard/DashboardLineChart.vue'
import type { FinanceExportReport, FinancePackageRow, FinanceRangeQuery, FinanceUnpaidOrderRow } from '#shared/types/admin-finance'
import type { FinancePreset } from '~/composables/useAdminFinance'

/**
 * Laporan keuangan — ringkasan uang masuk dan keluar Zenko untuk satu
 * periode: penjualan paket (dan siapa pembelinya), saldo yang masih
 * terutang ke tutor/bimbel, pencairan, dan langganan bimbel.
 *
 * Hanya membaca; semua angka dihitung zenko-api (handler/admin_finance.go)
 * dari order, ledger, payout, dan faktur bimbel yang sama dengan yang ditulis
 * jalur checkout — halaman ini tidak menghitung ulang apa pun selain
 * menyusun titik grafik per hari.
 */
definePageMeta({
  layout: 'dashboard',
  middleware: 'auth',
  roles: ['admin'],
})

useHead({
  title: 'Laporan Keuangan | Zenko',
  meta: [{ name: 'robots', content: 'noindex' }],
})

/* --------------------------------------------------------------------------
 * Periode
 * ------------------------------------------------------------------------ */

const PRESET_OPTIONS = [
  { value: 'this-month', label: 'Bulan ini' },
  { value: 'last-month', label: 'Bulan lalu' },
  { value: 'last-30', label: '30 hari terakhir' },
  { value: 'this-year', label: 'Tahun ini' },
  { value: 'custom', label: 'Pilih tanggal' },
]

const preset = ref<FinancePreset>('this-month')
const initial = financePresetRange('this-month')
const customFrom = ref(initial.from)
const customTo = ref(initial.to)

const DATE_FIELDS = [
  { id: 'finance-from', label: 'Dari tanggal', model: customFrom },
  { id: 'finance-to', label: 'Sampai tanggal', model: customTo },
]

const range = computed<FinanceRangeQuery>(() =>
  preset.value === 'custom'
    ? { from: customFrom.value, to: customTo.value }
    : financePresetRange(preset.value),
)

const rangeInvalid = computed(() =>
  !range.value.from || !range.value.to || range.value.from > range.value.to,
)

const rangeLabel = computed(() => {
  const fmt = (iso: string) => new Date(`${iso}T00:00:00+07:00`).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  })
  return range.value.from === range.value.to
    ? fmt(range.value.from)
    : `${fmt(range.value.from)} – ${fmt(range.value.to)}`
})

/* --------------------------------------------------------------------------
 * Data
 * ------------------------------------------------------------------------ */

const summary = useAdminFinanceSummary()
const packages = useAdminFinancePackages()
const sellers = useAdminFinanceSellers()
const bimbel = useAdminFinanceBimbel()
const unpaid = useAdminFinanceUnpaid()
const toast = useToast()

const loaded = ref(false)

async function loadAll() {
  if (rangeInvalid.value) return
  await Promise.all([
    summary.load(range.value),
    packages.load(range.value),
    sellers.load(range.value),
    bimbel.load(range.value),
    unpaid.load(range.value),
  ])
  loaded.value = true
}

onMounted(loadAll)
watch(range, loadAll)

const s = computed(() => summary.data.value)

const TABS = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'paket', label: 'Penjualan per paket' },
  { id: 'belum-lunas', label: 'Order belum lunas' },
  { id: 'penjual', label: 'Saldo tutor & bimbel' },
  { id: 'bimbel', label: 'Langganan bimbel' },
]
const activeTab = ref('ringkasan')

/* --------------------------------------------------------------------------
 * Ringkasan
 * ------------------------------------------------------------------------ */

const headlineStats = computed(() => {
  const v = s.value
  if (!v) return []
  return [
    { label: 'Pendapatan Zenko', value: formatRupiah(v.revenue) },
    { label: 'Penjualan paket (bruto)', value: formatRupiah(v.marketplace.gross) },
    { label: 'Langganan bimbel', value: formatRupiah(v.bimbel.amount) },
    { label: 'Order lunas', value: v.marketplace.orders.toLocaleString('id-ID') },
  ]
})

/**
 * Rincian dari mana angka "Pendapatan Zenko" berasal, baris per baris, supaya
 * admin bisa mencocokkannya dengan mutasi rekening.
 */
const breakdown = computed(() => {
  const v = s.value
  if (!v) return []
  const m = v.marketplace
  return [
    { label: 'Penjualan paket (bruto)', value: m.gross, hint: `${m.items} item dari ${m.orders} order, ${m.buyers} pembeli` },
    { label: 'Bagian tutor & bimbel', value: -m.sellerShare, hint: 'Dicatat di ledger saat order lunas' },
    { label: 'Bagian Zenko dari penjualan paket', value: m.platformShare, strong: true },
    { label: 'Biaya layanan', value: m.serviceFees },
    { label: 'Kode unik transfer', value: m.uniqueCodes },
    { label: 'Langganan bimbel', value: v.bimbel.amount, hint: `${v.bimbel.invoices} faktur lunas` },
    { label: 'Pendapatan Zenko', value: v.revenue, strong: true },
  ]
})

const cashStats = computed(() => {
  const v = s.value
  if (!v) return []
  return [
    { label: 'Uang masuk dari pembeli', value: formatRupiah(v.marketplace.collected + v.bimbel.amount) },
    { label: 'Dicairkan ke tutor (periode ini)', value: formatRupiah(v.payouts.transferredAmount) },
    { label: 'Saldo tutor tertahan (H+3)', value: formatRupiah(v.liabilities.held) },
    { label: 'Saldo tutor siap dicairkan', value: formatRupiah(v.liabilities.available) },
  ]
})

/** One point per WIB day in the range, zero-filled, package + bimbel income. */
const dailyPoints = computed<LinePoint[]>(() => {
  const v = s.value
  if (!v) return []
  const byDay = new Map(v.daily.map(d => [d.date, d.gross + d.bimbelAmount]))
  const points: LinePoint[] = []
  const start = new Date(`${range.value.from}T00:00:00+07:00`).getTime()
  const end = new Date(`${range.value.to}T00:00:00+07:00`).getTime()
  for (let t = start; t <= end; t += 86_400_000) {
    const d = new Date(t)
    const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    points.push({
      key,
      label: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }),
      value: byDay.get(key) ?? 0,
    })
  }
  return points
})

function formatRupiahShort(value: number): string {
  if (value >= 1_000_000) return `Rp${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`
  if (value >= 1_000) return `Rp${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })}rb`
  return `Rp${value.toLocaleString('id-ID')}`
}

/* --------------------------------------------------------------------------
 * Export CSV
 * ------------------------------------------------------------------------ */

const exporting = ref<FinanceExportReport | ''>('')

async function exportCsv(report: FinanceExportReport) {
  if (rangeInvalid.value || exporting.value) return
  exporting.value = report
  try {
    await downloadFinanceCsv(report, range.value)
  }
  catch (cause) {
    toast.show({
      title: 'CSV belum berhasil diunduh',
      description: tutorApiMessage(cause, 'Coba lagi sebentar lagi.'),
      appearance: 'error',
    })
  }
  finally {
    exporting.value = ''
  }
}

/* --------------------------------------------------------------------------
 * Kanal bayar & order belum lunas
 * ------------------------------------------------------------------------ */

const channelRows = computed(() => {
  const v = s.value
  if (!v) return []
  const total = v.channels.reduce((sum, c) => sum + c.collected, 0)
  return v.channels.map(c => ({
    ...c,
    label: CHANNEL_LABEL[c.channel] ?? c.channel,
    percent: total > 0 ? Math.round((c.collected / total) * 100) : 0,
  }))
})

const UNPAID_STATUS: Record<FinanceUnpaidOrderRow['status'], { label: string, tone: 'warning' | 'brand' | 'danger' }> = {
  pending: { label: 'Menunggu bayar', tone: 'warning' },
  verifying: { label: 'Menunggu verifikasi', tone: 'brand' },
  expired: { label: 'Kedaluwarsa', tone: 'danger' },
}

const unpaidRowsSummary = computed(() => {
  const u = s.value?.unpaid
  if (!u) return []
  return [
    { key: 'pending' as const, count: u.pendingCount, amount: u.pendingAmount },
    { key: 'verifying' as const, count: u.verifyingCount, amount: u.verifyingAmount },
    { key: 'expired' as const, count: u.expiredCount, amount: u.expiredAmount },
  ]
})

/**
 * Seberapa banyak order yang dibuat pada periode ini akhirnya lunas — order
 * lunas dihitung dari tanggal bayar dan yang belum lunas dari tanggal dibuat,
 * jadi ini perkiraan, cukup untuk melihat tren gagal bayar.
 */
const conversionLabel = computed(() => {
  const v = s.value
  if (!v) return ''
  const paid = v.marketplace.orders
  const total = paid + v.unpaid.pendingCount + v.unpaid.verifyingCount + v.unpaid.expiredCount
  if (total === 0) return ''
  return `${Math.round((paid / total) * 100)}% order lunas`
})

const unpaidStatusFilter = ref<'all' | FinanceUnpaidOrderRow['status']>('all')
const UNPAID_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua status' },
  { value: 'expired', label: 'Kedaluwarsa' },
  { value: 'pending', label: 'Menunggu bayar' },
  { value: 'verifying', label: 'Menunggu verifikasi' },
]
const unpaidRows = computed(() => unpaidStatusFilter.value === 'all'
  ? unpaid.data.value
  : unpaid.data.value.filter(o => o.status === unpaidStatusFilter.value))

const unpaidColumns = [
  { key: 'invoice', label: 'Invoice' },
  { key: 'buyerName', label: 'Pembeli' },
  { key: 'items', label: 'Paket' },
  { key: 'createdAt', label: 'Dibuat' },
  { key: 'status', label: 'Status' },
  { key: 'amount', label: 'Nominal', align: 'right' as const },
]

function unpaidStatus(status: FinanceUnpaidOrderRow['status']) {
  return UNPAID_STATUS[status]
}

/* --------------------------------------------------------------------------
 * Penjualan per paket + pembeli
 * ------------------------------------------------------------------------ */

const packageColumns = [
  { key: 'title', label: 'Paket' },
  { key: 'sellerName', label: 'Penjual' },
  { key: 'sold', label: 'Terjual', align: 'right' as const },
  { key: 'gross', label: 'Bruto', align: 'right' as const },
  { key: 'sellerShare', label: 'Bagian penjual', align: 'right' as const },
  { key: 'platformShare', label: 'Bagian Zenko', align: 'right' as const },
  { key: 'aksi', label: 'Pembeli', align: 'right' as const },
]

const packageSearch = ref('')
const packageRows = computed(() => {
  const q = packageSearch.value.trim().toLowerCase()
  if (!q) return packages.data.value
  return packages.data.value.filter(p =>
    [p.title, p.slug, p.sellerName, p.category].some(f => f.toLowerCase().includes(q)))
})

const buyerSlug = ref('')
const buyerPackage = ref<FinancePackageRow | null>(null)
const buyers = useAdminFinanceBuyers(buyerSlug)
const buyersOpen = computed({
  get: () => Boolean(buyerPackage.value),
  set: (open: boolean) => {
    if (!open) {
      buyerPackage.value = null
      buyerSlug.value = ''
    }
  },
})

function findPackage(slug: string) {
  return packages.data.value.find(p => p.slug === slug)
}

async function openBuyers(slug: string) {
  const pkg = findPackage(slug)
  if (!pkg) return
  buyerPackage.value = pkg
  buyerSlug.value = pkg.slug
  buyers.data.value = []
  await buyers.load(range.value)
}

const CHANNEL_LABEL = FINANCE_CHANNEL_LABEL

/* --------------------------------------------------------------------------
 * Penjual
 * ------------------------------------------------------------------------ */

const sellerColumns = [
  { key: 'name', label: 'Tutor / pemilik bimbel' },
  { key: 'earnedInRange', label: 'Pendapatan periode ini', align: 'right' as const },
  { key: 'held', label: 'Tertahan', align: 'right' as const },
  { key: 'available', label: 'Siap dicairkan', align: 'right' as const },
  { key: 'pendingPayout', label: 'Sedang diajukan', align: 'right' as const },
  { key: 'paidOut', label: 'Total dicairkan', align: 'right' as const },
]

/* --------------------------------------------------------------------------
 * Bimbel
 * ------------------------------------------------------------------------ */

const bimbelColumns = [
  { key: 'bimbelName', label: 'Bimbel' },
  { key: 'invoice', label: 'Faktur' },
  { key: 'detail', label: 'Paket' },
  { key: 'paidAt', label: 'Dibayar' },
  { key: 'amount', label: 'Nominal', align: 'right' as const },
]

function bimbelKindLabel(kind: string, months: number, seats: number): string {
  const base = kind === 'subscription' ? `Langganan ${months} bln` : 'Tambahan kursi'
  return `${base} · ${seats} kursi`
}

const anyError = computed(() =>
  summary.error.value || packages.error.value || sellers.error.value || bimbel.error.value)
</script>

<template>
  <div class="grid gap-6">
    <AppPageHeader
      title="Laporan keuangan"
      description="Pendapatan, penjualan per paket, saldo tutor, dan langganan bimbel dalam satu periode."
    />

    <DashboardPanel>
      <div class="flex flex-wrap items-end gap-4">
        <div class="w-full sm:w-56">
          <AppSelect id="finance-period" v-model="preset" label="Periode" :options="PRESET_OPTIONS" />
        </div>
        <template v-if="preset === 'custom'">
          <!-- Native date inputs: AppInput has no date type, and the OS picker
               is the most familiar one on phones. Styled to sit beside AppSelect. -->
          <label v-for="field in DATE_FIELDS" :key="field.id" :for="field.id" class="grid w-full gap-1.5 sm:w-44">
            <span class="text-[0.86rem] font-semibold text-ink">{{ field.label }}</span>
            <input
              :id="field.id"
              v-model="field.model.value"
              type="date"
              class="h-11 rounded-md border border-line bg-surface px-3 text-[0.92rem] text-ink focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-primary/30"
            >
          </label>
        </template>
        <p class="pb-2 text-[0.86rem] text-muted">
          {{ rangeLabel }} · waktu WIB
        </p>
        <AppButton
          variant="outline"
          size="sm"
          class="mb-1 sm:ml-auto"
          :loading="exporting === 'orders'"
          :disabled="rangeInvalid || Boolean(exporting)"
          @click="exportCsv('orders')"
        >
          <AppIcon name="file-csv" :size="16" aria-hidden="true" />
          Unduh semua transaksi (CSV)
        </AppButton>
      </div>
      <AppInlineMessage v-if="rangeInvalid" type="error" class="mt-3">
        Tanggal akhir harus sama atau setelah tanggal awal.
      </AppInlineMessage>
    </DashboardPanel>

    <DashboardSkeleton v-if="!loaded && !anyError" :count="4" label="Memuat laporan keuangan..." />

    <div v-else-if="anyError && !s" class="py-8 text-center">
      <AppInlineMessage type="error">{{ anyError }}</AppInlineMessage>
      <button type="button" class="mt-3 font-semibold text-primary hover:underline" @click="loadAll">
        Muat ulang
      </button>
    </div>

    <template v-else-if="s">
      <DashboardStats :items="headlineStats" />

      <AppInlineMessage v-if="s.marketplace.unsettledShareItems > 0" type="warning">
        {{ s.marketplace.unsettledShareItems }} item terjual belum tercatat bagian penjualnya di ledger.
        Sampai tercatat, "Bagian Zenko" sedikit lebih besar dari seharusnya — biasanya beres sendiri saat
        pembayaran dicocokkan ulang.
      </AppInlineMessage>

      <AppTabs v-model="activeTab" :tabs="TABS" aria-label="Bagian laporan keuangan" />

      <!-- Ringkasan -->
      <div v-show="activeTab === 'ringkasan'" id="panel-ringkasan" role="tabpanel" aria-labelledby="tab-ringkasan" class="grid min-w-0 gap-6">
        <DashboardPanel title="Pemasukan harian" description="Penjualan paket (bruto) ditambah langganan bimbel per hari.">
          <p v-if="dailyPoints.every(p => p.value === 0)" class="py-6 text-center text-muted">
            Belum ada pemasukan pada periode ini.
          </p>
          <DashboardLineChart
            v-else
            :points="dailyPoints"
            :value-formatter="formatRupiah"
            :axis-formatter="formatRupiahShort"
            :ariaLabel="`Pemasukan harian, ${rangeLabel}`"
          />
        </DashboardPanel>

        <div class="grid gap-6 lg:grid-cols-2">
          <DashboardPanel title="Rincian pendapatan" description="Dari penjualan kotor sampai pendapatan bersih Zenko.">
            <dl class="grid">
              <div
                v-for="row in breakdown"
                :key="row.label"
                class="flex items-start justify-between gap-4 border-b border-hairline py-3 last:border-b-0"
                :class="row.strong ? 'font-bold text-ink' : ''"
              >
                <dt>
                  <span class="block">{{ row.label }}</span>
                  <span v-if="row.hint" class="block text-[0.8rem] font-normal text-muted">{{ row.hint }}</span>
                </dt>
                <dd class="tabular-nums whitespace-nowrap" :class="row.value < 0 ? 'text-danger-ink' : ''">
                  {{ row.value < 0 ? `−${formatRupiah(-row.value)}` : formatRupiah(row.value) }}
                </dd>
              </div>
            </dl>
          </DashboardPanel>

          <DashboardPanel title="Arus kas & kewajiban" description="Saldo tertahan dan siap dicairkan dihitung per hari ini.">
            <dl class="grid">
              <div
                v-for="row in cashStats"
                :key="row.label"
                class="flex items-start justify-between gap-4 border-b border-hairline py-3 last:border-b-0"
              >
                <dt>{{ row.label }}</dt>
                <dd class="font-semibold whitespace-nowrap tabular-nums">{{ row.value }}</dd>
              </div>
            </dl>
            <p class="mt-4 text-[0.86rem] text-muted">
              {{ s.payouts.pendingCount }} pengajuan pencairan sedang menunggu
              ({{ formatRupiah(s.payouts.pendingAmount) }}).
              <NuxtLink to="/dashboard/admin/payouts" class="font-semibold text-primary hover:underline">Buka antrean</NuxtLink>
            </p>
          </DashboardPanel>
        </div>

        <div class="grid gap-6 lg:grid-cols-2">
          <DashboardPanel title="Per kanal bayar" description="Order lunas pada periode ini, menurut cara pembeli membayar.">
            <p v-if="channelRows.length === 0" class="py-4 text-center text-muted">Belum ada order lunas.</p>
            <ul v-else class="grid gap-4">
              <li v-for="c in channelRows" :key="c.channel" class="grid gap-1.5">
                <div class="flex items-baseline justify-between gap-4">
                  <span class="font-semibold text-ink">{{ c.label }}</span>
                  <span class="font-semibold whitespace-nowrap tabular-nums">{{ formatRupiah(c.collected) }}</span>
                </div>
                <div class="h-2 overflow-hidden rounded-pill bg-surface-alt" aria-hidden="true">
                  <div class="h-full rounded-pill bg-primary" :style="{ width: `${c.percent}%` }" />
                </div>
                <span class="text-[0.8rem] text-muted">{{ c.orders }} order · {{ c.percent }}% dari uang masuk</span>
              </li>
            </ul>
          </DashboardPanel>

          <DashboardPanel title="Order belum lunas" :description="conversionLabel ? `Order yang dibuat pada periode ini · ${conversionLabel}` : 'Order yang dibuat pada periode ini.'">
            <dl class="grid">
              <div
                v-for="row in unpaidRowsSummary"
                :key="row.key"
                class="flex items-center justify-between gap-4 border-b border-hairline py-3 last:border-b-0"
              >
                <dt class="flex items-center gap-2">
                  <DashboardBadge :tone="unpaidStatus(row.key).tone">{{ unpaidStatus(row.key).label }}</DashboardBadge>
                  <span class="text-[0.86rem] text-muted">{{ row.count }} order</span>
                </dt>
                <dd class="font-semibold whitespace-nowrap tabular-nums">{{ formatRupiah(row.amount) }}</dd>
              </div>
            </dl>
            <button type="button" class="mt-3 text-[0.86rem] font-semibold text-primary hover:underline" @click="activeTab = 'belum-lunas'">
              Lihat daftarnya
            </button>
          </DashboardPanel>
        </div>
      </div>

      <!-- Per paket -->
      <div v-show="activeTab === 'paket'" id="panel-paket" role="tabpanel" aria-labelledby="tab-paket" class="min-w-0">
        <DashboardPanel title="Penjualan per paket" description="Klik “Lihat” untuk melihat siapa saja pembelinya.">
          <template #action>
            <AppButton variant="outline" size="sm" :loading="exporting === 'packages'" :disabled="rangeInvalid || Boolean(exporting)" @click="exportCsv('packages')">
              <AppIcon name="file-csv" :size="16" aria-hidden="true" />
              Unduh CSV
            </AppButton>
          </template>
          <div class="grid gap-4">
            <AppInput
              id="finance-package-search"
              v-model="packageSearch"
              label="Cari paket"
              placeholder="Cari judul, penjual, atau kategori…"
            />
            <AppInlineMessage v-if="packages.error.value" type="error">{{ packages.error.value }}</AppInlineMessage>
            <AppEmptyState
              v-else-if="packageRows.length === 0"
              title="Belum ada penjualan"
              :description="packageSearch ? 'Tidak ada paket yang cocok dengan pencarian.' : 'Belum ada paket yang terjual pada periode ini.'"
            />
            <DashboardTable v-else :columns="packageColumns" :data="packageRows" primary-key="title" action-key="aksi">
              <template #cell(title)="{ item }">
                <span class="block font-semibold text-ink">{{ item.title }}</span>
                <span class="block text-[0.82rem] text-muted">{{ item.category }}<template v-if="item.productType === 'bundle'"> · bundel</template></span>
              </template>
              <template #cell(sellerName)="{ value }">
                <span :class="value ? '' : 'text-muted'">{{ value || 'Zenko' }}</span>
              </template>
              <template #cell(sold)="{ value }"><span class="tabular-nums">{{ value }}</span></template>
              <template #cell(gross)="{ value }"><span class="font-semibold tabular-nums">{{ formatRupiah(value) }}</span></template>
              <template #cell(sellerShare)="{ value }"><span class="tabular-nums">{{ formatRupiah(value) }}</span></template>
              <template #cell(platformShare)="{ value }"><span class="tabular-nums">{{ formatRupiah(value) }}</span></template>
              <template #cell(aksi)="{ item }">
                <AppButton variant="outline" size="sm" @click="openBuyers(item.slug)">Lihat ({{ item.sold }})</AppButton>
              </template>
            </DashboardTable>
          </div>
        </DashboardPanel>
      </div>

      <!-- Order belum lunas -->
      <div v-show="activeTab === 'belum-lunas'" id="panel-belum-lunas" role="tabpanel" aria-labelledby="tab-belum-lunas" class="min-w-0">
        <DashboardPanel
          title="Order belum lunas"
          description="Order paket yang dibuat pada periode ini tapi belum dibayar, masih menunggu verifikasi, atau sudah kedaluwarsa."
        >
          <template #action>
            <AppButton variant="outline" size="sm" :loading="exporting === 'unpaid'" :disabled="rangeInvalid || Boolean(exporting)" @click="exportCsv('unpaid')">
              <AppIcon name="file-csv" :size="16" aria-hidden="true" />
              Unduh CSV
            </AppButton>
          </template>
          <div class="grid gap-4">
            <div class="w-full sm:w-56">
              <AppSelect id="finance-unpaid-status" v-model="unpaidStatusFilter" label="Status" :options="UNPAID_FILTER_OPTIONS" />
            </div>
            <AppInlineMessage v-if="unpaid.error.value" type="error">{{ unpaid.error.value }}</AppInlineMessage>
            <AppEmptyState
              v-else-if="unpaidRows.length === 0"
              title="Tidak ada order belum lunas"
              description="Semua order pada periode ini sudah dibayar."
            />
            <DashboardTable v-else :columns="unpaidColumns" :data="unpaidRows" primary-key="invoice">
              <template #cell(invoice)="{ item }">
                <span class="block font-semibold text-ink tabular-nums">{{ item.invoice }}</span>
                <span class="block text-[0.8rem] text-muted">{{ CHANNEL_LABEL[item.paymentChannel] ?? item.paymentChannel }}</span>
              </template>
              <template #cell(buyerName)="{ item }">
                <span class="block font-semibold text-ink">{{ item.buyerName || 'Tanpa nama' }}</span>
                <span class="block text-[0.82rem] text-muted">{{ item.buyerEmail || 'Akun terhapus' }}</span>
              </template>
              <template #cell(items)="{ value }"><span class="block max-w-64">{{ value }}</span></template>
              <template #cell(createdAt)="{ value }"><span class="whitespace-nowrap">{{ formatDateTime(value) }}</span></template>
              <template #cell(status)="{ item }">
                <DashboardBadge :tone="unpaidStatus(item.status).tone">{{ unpaidStatus(item.status).label }}</DashboardBadge>
              </template>
              <template #cell(amount)="{ value }"><span class="font-semibold tabular-nums">{{ formatRupiah(value) }}</span></template>
            </DashboardTable>
          </div>
        </DashboardPanel>
      </div>

      <!-- Penjual -->
      <div v-show="activeTab === 'penjual'" id="panel-penjual" role="tabpanel" aria-labelledby="tab-penjual" class="min-w-0">
        <DashboardPanel
          title="Saldo tutor & bimbel"
          description="Pendapatan dihitung untuk periode terpilih; kolom saldo menunjukkan posisi per hari ini."
        >
          <template #action>
            <AppButton variant="outline" size="sm" :loading="exporting === 'sellers'" :disabled="rangeInvalid || Boolean(exporting)" @click="exportCsv('sellers')">
              <AppIcon name="file-csv" :size="16" aria-hidden="true" />
              Unduh CSV
            </AppButton>
          </template>
          <AppInlineMessage v-if="sellers.error.value" type="error">{{ sellers.error.value }}</AppInlineMessage>
          <AppEmptyState
            v-else-if="sellers.data.value.length === 0"
            title="Belum ada saldo penjual"
            description="Tutor dan bimbel muncul di sini setelah paketnya terjual."
          />
          <DashboardTable v-else :columns="sellerColumns" :data="sellers.data.value" primary-key="name" compact>
            <template #cell(name)="{ item }">
              <span class="block font-semibold text-ink">{{ item.name || 'Akun terhapus' }}</span>
              <span class="block text-[0.82rem] text-muted">{{ item.email }}</span>
            </template>
            <template #cell(earnedInRange)="{ item }">
              <span class="block tabular-nums">{{ formatRupiah(item.earnedInRange) }}</span>
              <span class="block text-[0.8rem] text-muted">{{ item.salesInRange }} penjualan</span>
            </template>
            <template #cell(held)="{ value }"><span class="tabular-nums">{{ formatRupiah(value) }}</span></template>
            <template #cell(available)="{ value }"><span class="font-semibold tabular-nums">{{ formatRupiah(value) }}</span></template>
            <template #cell(pendingPayout)="{ value }"><span class="tabular-nums">{{ formatRupiah(value) }}</span></template>
            <template #cell(paidOut)="{ value }"><span class="tabular-nums">{{ formatRupiah(value) }}</span></template>
          </DashboardTable>
        </DashboardPanel>
      </div>

      <!-- Bimbel -->
      <div v-show="activeTab === 'bimbel'" id="panel-bimbel" role="tabpanel" aria-labelledby="tab-bimbel" class="min-w-0">
        <DashboardPanel title="Langganan bimbel" description="Faktur langganan SaaS bimbel yang lunas pada periode ini.">
          <template #action>
            <AppButton variant="outline" size="sm" :loading="exporting === 'bimbel'" :disabled="rangeInvalid || Boolean(exporting)" @click="exportCsv('bimbel')">
              <AppIcon name="file-csv" :size="16" aria-hidden="true" />
              Unduh CSV
            </AppButton>
          </template>
          <AppInlineMessage v-if="bimbel.error.value" type="error">{{ bimbel.error.value }}</AppInlineMessage>
          <AppEmptyState
            v-else-if="bimbel.data.value.length === 0"
            title="Belum ada faktur lunas"
            description="Pembayaran langganan bimbel pada periode ini akan muncul di sini."
          />
          <DashboardTable v-else :columns="bimbelColumns" :data="bimbel.data.value" primary-key="bimbelName">
            <template #cell(bimbelName)="{ item }">
              <NuxtLink :to="`/dashboard/admin/bimbels/${item.bimbelId}`" class="font-semibold text-ink hover:text-primary">
                {{ item.bimbelName || 'Bimbel terhapus' }}
              </NuxtLink>
            </template>
            <template #cell(invoice)="{ value }"><span class="tabular-nums">{{ value }}</span></template>
            <template #cell(detail)="{ item }">{{ bimbelKindLabel(item.kind, item.months, item.seatQuota) }}</template>
            <template #cell(paidAt)="{ value }"><span class="whitespace-nowrap">{{ formatDate(value) }}</span></template>
            <template #cell(amount)="{ value }"><span class="font-semibold tabular-nums">{{ formatRupiah(value) }}</span></template>
          </DashboardTable>
        </DashboardPanel>
      </div>
    </template>

    <AppModal
      v-model="buyersOpen"
      :title="buyerPackage ? `Pembeli · ${buyerPackage.title}` : 'Pembeli'"
      :description="buyerPackage ? `${buyerPackage.sold} pembelian · ${rangeLabel}` : ''"
    >
      <DashboardSkeleton v-if="buyers.pending.value" :count="3" label="Memuat pembeli..." />
      <AppInlineMessage v-else-if="buyers.error.value" type="error">{{ buyers.error.value }}</AppInlineMessage>
      <p v-else-if="buyers.data.value.length === 0" class="py-6 text-center text-muted">Tidak ada pembeli pada periode ini.</p>
      <ul v-else class="grid max-h-[60vh] divide-y divide-hairline overflow-y-auto">
        <li v-for="b in buyers.data.value" :key="b.invoice" class="flex items-start justify-between gap-4 py-3">
          <div class="min-w-0">
            <p class="truncate font-semibold text-ink">{{ b.buyerName || 'Tanpa nama' }}</p>
            <p class="truncate text-[0.82rem] text-muted">{{ b.buyerEmail || 'Akun terhapus' }}</p>
            <p class="text-[0.8rem] text-muted">
              {{ b.invoice }} · {{ formatDateTime(b.paidAt) }} · {{ CHANNEL_LABEL[b.paymentChannel] ?? b.paymentChannel }}
            </p>
          </div>
          <div class="shrink-0 text-right">
            <p class="font-semibold tabular-nums">{{ formatRupiah(b.price) }}</p>
            <p v-if="b.sellerShare" class="text-[0.8rem] text-muted tabular-nums">penjual {{ formatRupiah(b.sellerShare) }}</p>
          </div>
        </li>
      </ul>
    </AppModal>
  </div>
</template>
