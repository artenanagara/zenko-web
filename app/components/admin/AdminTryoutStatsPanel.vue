<script setup lang="ts">
import type { AdminTryoutStats } from '#shared/types/admin-insights'

/**
 * Statistik tryout satu paket untuk admin: berapa yang mengerjakan, skor
 * rata-rata, berapa yang berhenti di tengah jalan, rata-rata per subtes, dan
 * soal yang paling sering salah. Soal yang hampir semua orang salah sering
 * berarti kunci jawabannya keliru atau kalimatnya membingungkan, jadi itu
 * yang ditonjolkan.
 *
 * Per subtes dan per soal memakai percobaan pertama saja, aturan yang sama
 * dengan leaderboard, supaya siswa yang mengulang berkali-kali tidak
 * menenggelamkan yang lain.
 */
const props = defineProps<{ productId: string }>()

const stats = ref<AdminTryoutStats | null>(null)
const pending = ref(true)
const error = ref('')

async function load() {
  pending.value = true
  error.value = ''
  try {
    stats.value = await fetchAdminTryoutStats(props.productId)
  }
  catch (cause) {
    error.value = tutorApiMessage(cause, 'Statistik tryout belum berhasil dimuat.')
  }
  finally {
    pending.value = false
  }
}
onMounted(load)

const pct = (n: number) => `${Math.round(n)}%`

const headline = computed(() => {
  const s = stats.value
  if (!s) return []
  const abandoned = Math.max(0, s.sittingsStarted - s.sittingsSubmitted)
  return [
    { label: 'Peserta', value: `${s.participants} siswa` },
    { label: 'Skor rata-rata', value: s.attempts ? pct(s.averagePercent) : '—' },
    { label: s.passRate !== undefined ? 'Lulus ambang batas' : 'Skor tertinggi', value: s.passRate !== undefined ? pct(s.passRate) : (s.attempts ? pct(s.bestPercent) : '—') },
    { label: 'Tidak diselesaikan', value: s.sittingsStarted ? `${abandoned} dari ${s.sittingsStarted}` : '—' },
  ]
})

/** Teks soal bisa berisi HTML dari editor; tampilkan sebagai teks biasa. */
function plain(text: string) {
  return text.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() || '(soal bergambar)'
}
</script>

<template>
  <DashboardPanel
    title="Statistik tryout"
    description="Dihitung dari hasil pengerjaan siswa. Per subtes dan per soal memakai percobaan pertama saja."
  >
    <DashboardSkeleton v-if="pending" :count="2" label="Memuat statistik..." />
    <AppInlineMessage v-else-if="error" type="error">{{ error }}</AppInlineMessage>
    <AppEmptyState
      v-else-if="!stats || stats.attempts === 0"
      title="Belum ada yang mengerjakan"
      description="Statistik muncul setelah siswa menyelesaikan tryout paket ini."
    />
    <div v-else class="grid min-w-0 gap-6">
      <DashboardStats :items="headline" />
      <p class="text-[0.86rem] text-muted">
        {{ stats.attempts }} pengerjaan ({{ stats.firstAttempts }} percobaan pertama) · rata-rata durasi {{ formatDurationShort(stats.averageDurationSeconds) }}
      </p>

      <div v-if="stats.sections.length" class="grid gap-3">
        <h3 class="text-[0.92rem] font-semibold text-ink">Per subtes</h3>
        <ul class="grid gap-3">
          <li v-for="sec in stats.sections" :key="sec.title" class="grid gap-1.5">
            <div class="flex items-baseline justify-between gap-4">
              <span class="min-w-0 font-semibold text-ink">{{ sec.title }}</span>
              <span class="whitespace-nowrap text-[0.86rem] tabular-nums">
                {{ pct(sec.averageCorrectPercent) }} benar<span v-if="sec.passRate !== undefined" class="text-muted"> · {{ pct(sec.passRate) }} lulus</span>
              </span>
            </div>
            <div class="h-2 overflow-hidden rounded-pill bg-surface-alt" aria-hidden="true">
              <div class="h-full rounded-pill bg-primary" :style="{ width: `${Math.min(100, sec.averageCorrectPercent)}%` }" />
            </div>
          </li>
        </ul>
      </div>

      <div v-if="stats.hardestQuestions.length" class="grid gap-3">
        <h3 class="text-[0.92rem] font-semibold text-ink">Soal paling sering salah</h3>
        <p class="text-[0.86rem] text-muted">Kalau hampir semua siswa salah di satu soal, cek lagi kunci jawaban dan kalimat soalnya.</p>
        <ol class="grid gap-2">
          <li v-for="q in stats.hardestQuestions" :key="q.questionId" class="grid gap-1 rounded-lg border border-hairline p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[0.8rem] text-muted">{{ q.sectionTitle }} · soal {{ q.number }}</span>
              <DashboardBadge :tone="q.wrongRate >= 80 ? 'danger' : q.wrongRate >= 50 ? 'warning' : 'neutral'">
                {{ pct(q.wrongRate) }} salah
              </DashboardBadge>
            </div>
            <p class="line-clamp-2 text-[0.9rem] break-words">{{ plain(q.text) }}</p>
            <span class="text-[0.8rem] text-muted">{{ q.correct }} benar dari {{ q.seen }}<span v-if="q.unanswered"> · {{ q.unanswered }} tidak dijawab</span></span>
          </li>
        </ol>
      </div>
    </div>
  </DashboardPanel>
</template>
