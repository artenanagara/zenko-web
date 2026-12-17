<script setup lang="ts">
/**
 * Tombol "Bagikan" di halaman detail paket.
 *
 * Membuka modal berisi WhatsApp, Telegram, X, Facebook, dan salin tautan,
 * ditambah "Aplikasi lain" yang memanggil share sheet bawaan perangkat bila
 * browser mendukung Web Share API (umumnya di HP).
 *
 * Setiap tautan membawa utm_source=share&utm_medium=<kanal>, yang sudah
 * ditangkap MarketingPageviewBeacon dan ikut ke order sebagai atribusi —
 * jadi Marketing Hub bisa melihat berapa pembelian yang datang dari paket
 * yang dibagikan, dan lewat kanal apa.
 *
 * Preview kartu saat tautan ditempel (judul, deskripsi, sampul) sudah diurus
 * useSeoMeta di halaman paket.
 */
const props = defineProps<{
  slug: string
  title: string
  productId?: string
  price: number
}>()

type Channel = 'whatsapp' | 'telegram' | 'x' | 'facebook' | 'copy' | 'native'

const open = ref(false)
const copied = ref(false)
const canNativeShare = ref(false)
const toast = useToast()

onMounted(() => {
  canNativeShare.value = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
})

function shareUrl(channel: Channel): string {
  const url = new URL(`/paket/${props.slug}`, window.location.origin)
  url.searchParams.set('utm_source', 'share')
  url.searchParams.set('utm_medium', channel)
  url.searchParams.set('utm_campaign', 'bagikan_paket')
  return url.toString()
}

const message = computed(() => {
  const price = props.price > 0 ? ` — ${formatRupiah(props.price)}` : ' — gratis'
  return `Latihan bareng yuk! ${props.title}${price} di Zenko`
})

function track(channel: Channel) {
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'share', {
      method: channel,
      content_type: 'package',
      item_id: props.productId || props.slug,
    })
  }
}

const links = computed(() => {
  if (!open.value || !import.meta.client) return []
  const text = message.value
  return [
    {
      channel: 'whatsapp' as const,
      label: 'WhatsApp',
      icon: 'whatsapp-logo',
      href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${shareUrl('whatsapp')}`)}`,
    },
    {
      channel: 'telegram' as const,
      label: 'Telegram',
      icon: 'telegram-logo',
      href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl('telegram'))}&text=${encodeURIComponent(text)}`,
    },
    {
      channel: 'x' as const,
      label: 'X',
      icon: 'x-logo',
      href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl('x'))}`,
    },
    {
      channel: 'facebook' as const,
      label: 'Facebook',
      icon: 'facebook-logo',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl('facebook'))}`,
    },
  ]
})

/**
 * Fallback for browsers (and in-app webviews) that refuse the async
 * Clipboard API: a hidden textarea and the legacy copy command, which still
 * works from inside a click handler.
 */
function legacyCopy(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  }
  catch {
    ok = false
  }
  area.remove()
  return ok
}

async function copyLink() {
  const url = shareUrl('copy')
  let ok = false
  try {
    await navigator.clipboard.writeText(url)
    ok = true
  }
  catch {
    ok = legacyCopy(url)
  }
  if (!ok) {
    toast.show({ title: 'Tautan belum tersalin', description: url, appearance: 'warning' })
    return
  }
  copied.value = true
  track('copy')
  setTimeout(() => { copied.value = false }, 2000)
}

async function nativeShare() {
  try {
    await navigator.share({ title: props.title, text: message.value, url: shareUrl('native') })
    track('native')
    open.value = false
  }
  catch {
    // Dibatalkan pengguna (AbortError) atau ditolak browser — modal tetap
    // terbuka dengan pilihan lain, tidak perlu pesan galat.
  }
}
</script>

<template>
  <AppButton
    variant="ghost"
    size="md"
    class="w-full"
    @click="open = true"
  >
    <AppIcon name="share-network" :size="18" aria-hidden="true" />
    Bagikan
  </AppButton>

  <AppModal v-model="open" title="Bagikan paket ini" :description="title">
    <!-- flex-col, not grid: an implicit grid track sizes to the long URL's
         min-content and pushes the modal wider than a phone screen. -->
    <div class="flex min-w-0 flex-col gap-5">
      <ul class="grid grid-cols-4 gap-1 sm:gap-3">
        <li v-for="link in links" :key="link.channel" class="min-w-0">
          <a
            :href="link.href"
            target="_blank"
            rel="noopener noreferrer"
            class="flex flex-col items-center gap-2 rounded-md p-1.5 text-[0.78rem] sm:p-2 sm:text-[0.82rem] font-medium text-ink transition-colors hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-primary"
            @click="track(link.channel)"
          >
            <span class="grid size-12 place-items-center rounded-full border border-hairline bg-surface">
              <AppIcon :name="link.icon" :size="22" aria-hidden="true" />
            </span>
            {{ link.label }}
          </a>
        </li>
      </ul>

      <div class="flex items-center gap-2 rounded-md border border-hairline bg-surface-alt p-1.5 pl-3">
        <span class="min-w-0 flex-1 truncate text-[0.86rem] text-muted">{{ `zenkoedu.id/paket/${slug}` }}</span>
        <AppButton size="sm" :variant="copied ? 'light' : 'primary'" @click="copyLink">
          <AppIcon :name="copied ? 'check' : 'copy'" :size="16" aria-hidden="true" />
          {{ copied ? 'Tersalin' : 'Salin tautan' }}
        </AppButton>
      </div>
      <p class="sr-only" aria-live="polite">{{ copied ? 'Tautan paket tersalin' : '' }}</p>

      <AppButton
        v-if="canNativeShare"
        variant="outline"
        class="w-full"
        @click="nativeShare"
      >
        <AppIcon name="share-network" :size="16" aria-hidden="true" />
        Aplikasi lain…
      </AppButton>
    </div>
  </AppModal>
</template>
