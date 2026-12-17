<script setup lang="ts">
import type { AdminReviewRow } from '#shared/types/admin-insights'

/**
 * Moderasi ulasan — setiap ulasan paket dari siswa, terbaru di atas. Admin
 * bisa menyembunyikan ulasan spam atau kasar dari halaman publik dan
 * menampilkannya kembali. Penulis ulasan anonim tetap terlihat di sini agar
 * penyalahgunaan bisa ditelusuri; publik tetap melihatnya sebagai anonim.
 */
definePageMeta({
  layout: 'dashboard',
  middleware: 'auth',
  roles: ['admin'],
})

useHead({
  title: 'Moderasi Ulasan | Zenko',
  meta: [{ name: 'robots', content: 'noindex' }],
})

const toast = useToast()

const status = ref<'' | 'published' | 'hidden'>('')
const rating = ref(0)
const query = ref('')
const rows = ref<AdminReviewRow[]>([])
const pending = ref(false)
const loaded = ref(false)
const error = ref('')

const STATUS_OPTIONS = [
  { value: '', label: 'Semua ulasan' },
  { value: 'published', label: 'Tampil di publik' },
  { value: 'hidden', label: 'Disembunyikan' },
]
const RATING_OPTIONS = [
  { value: 0, label: 'Semua rating' },
  ...[1, 2, 3, 4, 5].map(n => ({ value: n, label: `${n} bintang` })),
]

async function load() {
  pending.value = true
  error.value = ''
  try {
    rows.value = await fetchAdminReviews({ status: status.value, rating: rating.value, q: query.value })
  }
  catch (cause) {
    error.value = tutorApiMessage(cause, 'Ulasan belum berhasil dimuat.')
  }
  finally {
    pending.value = false
    loaded.value = true
  }
}
onMounted(load)
watch([status, rating], load)

const lowRatingCount = computed(() => rows.value.filter(r => r.rating <= 2 && r.isPublished).length)

const busyId = ref('')
async function togglePublished(review: AdminReviewRow) {
  if (busyId.value) return
  busyId.value = review.id
  const next = !review.isPublished
  try {
    await setAdminReviewPublished(review.id, next)
    review.isPublished = next
    toast.success(
      next ? 'Ulasan ditampilkan lagi.' : 'Ulasan disembunyikan.',
      next ? 'Ulasan kembali terlihat di halaman paket.' : 'Ulasan tidak lagi terlihat di halaman paket dan tidak dihitung di rating publik.',
    )
  }
  catch (cause) {
    toast.error('Status ulasan belum berubah.', tutorApiMessage(cause, 'Coba lagi sebentar lagi.'))
  }
  finally {
    busyId.value = ''
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-6">
    <AppPageHeader
      title="Moderasi Ulasan"
      description="Sembunyikan ulasan spam, kasar, atau berisi data pribadi dari halaman paket. Ulasan yang disembunyikan bisa ditampilkan lagi kapan saja."
    />

    <DashboardPanel>
      <div class="grid gap-4">
        <form class="grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-end" role="search" @submit.prevent="load">
          <AppInput id="admin-review-search" v-model="query" label="Cari" placeholder="Isi ulasan, paket, nama, atau email…" />
          <AppSelect id="admin-review-status" v-model="status" label="Status" :options="STATUS_OPTIONS" />
          <AppSelect id="admin-review-rating" v-model="rating" label="Rating" :options="RATING_OPTIONS" />
          <AppButton type="submit" :loading="pending">Cari</AppButton>
        </form>

        <p v-if="loaded && !error && rows.length" class="text-[0.86rem] text-muted">
          {{ rows.length }} ulasan<span v-if="lowRatingCount"> · {{ lowRatingCount }} ulasan bintang 1–2 sedang tampil</span>
        </p>

        <AppInlineMessage v-if="error" type="error">{{ error }}</AppInlineMessage>
        <DashboardSkeleton v-else-if="pending && !loaded" :count="4" label="Memuat ulasan..." />
        <AppEmptyState v-else-if="rows.length === 0" title="Tidak ada ulasan" description="Belum ada ulasan yang cocok dengan filter ini." />

        <ul v-else class="grid gap-3">
          <li
            v-for="r in rows"
            :key="r.id"
            class="grid gap-2 rounded-lg border p-4"
            :class="r.isPublished ? 'border-hairline' : 'border-dashed border-line bg-surface-alt'"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="grid min-w-0 gap-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-warning" :aria-label="`${r.rating} dari 5 bintang`">{{ '★'.repeat(r.rating) }}<span class="text-hairline">{{ '★'.repeat(5 - r.rating) }}</span></span>
                  <DashboardBadge :tone="r.isPublished ? 'success' : 'neutral'">{{ r.isPublished ? 'Tampil' : 'Disembunyikan' }}</DashboardBadge>
                  <span v-if="r.isAnonymous" class="text-[0.8rem] text-muted">Anonim di publik</span>
                </div>
                <NuxtLink v-if="r.productSlug" :to="`/paket/${r.productSlug}`" class="truncate font-semibold text-ink hover:underline">{{ r.productTitle }}</NuxtLink>
                <span v-else class="font-semibold text-muted">Produk terhapus</span>
              </div>
              <AppButton
                :variant="r.isPublished ? 'outline' : 'secondary'"
                size="xs"
                :loading="busyId === r.id"
                :disabled="Boolean(busyId) && busyId !== r.id"
                @click="togglePublished(r)"
              >
                {{ r.isPublished ? 'Sembunyikan' : 'Tampilkan lagi' }}
              </AppButton>
            </div>

            <p v-if="r.reviewText" class="text-[0.92rem] break-words">{{ r.reviewText }}</p>
            <p v-else class="text-[0.86rem] text-muted">Tanpa teks, hanya rating.</p>
            <div v-if="r.tags.length" class="flex flex-wrap gap-1.5">
              <span v-for="tag in r.tags" :key="tag" class="rounded-pill bg-surface-alt px-2.5 py-0.5 text-[0.78rem] text-muted">{{ tag }}</span>
            </div>
            <p v-if="r.tutorReplyText" class="border-l-2 border-hairline pl-3 text-[0.86rem] text-muted">
              Balasan tutor: {{ r.tutorReplyText }}
            </p>

            <div class="flex flex-wrap items-center gap-x-2 text-[0.8rem] text-muted">
              <NuxtLink v-if="r.authorEmail" :to="`/dashboard/admin/students/${r.accountId}`" class="font-semibold text-ink hover:text-primary hover:underline">{{ r.authorName || r.authorEmail }}</NuxtLink>
              <span v-else>Akun terhapus</span>
              <span v-if="r.authorEmail">{{ r.authorEmail }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ formatDateTime(r.createdAt) }}</span>
            </div>
          </li>
        </ul>
      </div>
    </DashboardPanel>
  </div>
</template>
