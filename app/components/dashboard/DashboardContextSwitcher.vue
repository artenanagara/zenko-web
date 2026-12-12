<script setup lang="ts">
import type { BimbelRole } from '#shared/types/bimbel'
import { workspaceHref } from '~/utils/workspace'

/**
 * Kartu konteks di puncak sidebar: ruang kerja mana yang sedang dibuka —
 * akun siswa, dashboard tutor, admin, Marketing Hub, atau salah satu bimbel —
 * dibaca dari route, bukan dari state tersimpan.
 *
 * Untuk kebanyakan akun kartu ini statis: ProfileMenu di header sudah
 * menautkan setiap dashboard yang boleh dibuka, dan pemilih kedua di sidebar
 * hanya membuat "aku sedang di mana" terbaca seperti "mau ke mana".
 *
 * Pengecualiannya admin. Admin memegang dua ruang kerja dengan akun yang sama
 * (Dashboard Admin dan Marketing Hub), dan di dalam dashboard admin tidak ada
 * ProfileMenu (dashboard.vue sengaja menyembunyikannya). Tanpa pemilih di sini,
 * pindah ruang kerja berarti keluar ke situs publik dulu. Jadi untuk admin di
 * kedua ruang itu, kartu ini menjadi menu: ruang yang aktif ditandai, ruang
 * lainnya satu klik.
 */
const props = defineProps<{ collapsed?: boolean }>()

const route = useRoute()
const { user } = useAuth()
const { data: memberships } = useBimbelMemberships()

const ROLE_LABEL: Record<BimbelRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  teacher: 'Pengajar',
  student: 'Siswa',
}

const activeBimbelId = computed(() =>
  route.path.startsWith('/dashboard/bimbel/') && typeof route.params.bimbelId === 'string'
    ? route.params.bimbelId
    : '',
)

const onMarketingPath = computed(() => route.path.startsWith('/dashboard/marketing'))
const onAdminPath = computed(() => route.path.startsWith('/dashboard/admin'))

/** Marketing/editor hanya punya satu ruang kerja; kartunya tidak menambah apa pun. */
const hideCard = computed(() =>
  (user.value?.role === 'marketing' || user.value?.role === 'editor') && onMarketingPath.value,
)

const WORKSPACES = {
  admin: { name: 'Admin Zenko', detail: 'Operasional', icon: 'seal-check' },
  marketing: { name: 'Marketing Hub', detail: 'Konten & pertumbuhan', icon: 'trend-up' },
} as const

type AdminWorkspace = keyof typeof WORKSPACES

const adminWorkspace = computed<AdminWorkspace | null>(() => {
  if (user.value?.role !== 'admin') return null
  if (onMarketingPath.value) return 'marketing'
  if (onAdminPath.value) return 'admin'
  return null
})

const current = computed(() => {
  const bimbel = memberships.value.find(item => item.bimbelId === activeBimbelId.value && item.status === 'active')
  if (bimbel) return { name: bimbel.bimbelName, detail: ROLE_LABEL[bimbel.role], icon: 'buildings' }
  if (adminWorkspace.value) return WORKSPACES[adminWorkspace.value]
  if (onAdminPath.value) return WORKSPACES.admin
  if (route.path.startsWith('/dashboard/tutor')) return { name: 'Tutor', detail: 'Akun saya', icon: 'briefcase' }
  return { name: user.value?.name || 'Akun saya', detail: 'Siswa', icon: 'graduation-cap' }
})

/** Dihitung di klien saja: komponen ini selalu dirender di dalam ClientOnly. */
const options = computed(() =>
  (Object.keys(WORKSPACES) as AdminWorkspace[]).map(key => ({
    key,
    ...WORKSPACES[key],
    href: import.meta.client ? workspaceHref(key, window.location.hostname, window.location.protocol) : '',
    active: key === adminWorkspace.value,
  })),
)

/* --------------------------------------------------------------------------
 * Menu — pola yang sama dengan ProfileMenu: role="menuitem", fokus masuk ke
 * panel saat dibuka dan kembali ke trigger saat ditutup lewat keyboard.
 * ------------------------------------------------------------------------ */

const open = ref(false)
const root = useTemplateRef('root')
const trigger = useTemplateRef('trigger')
const menu = useTemplateRef('menu')
const menuId = useId()

function items(): HTMLElement[] {
  return [...(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
}

function focusItem(index: number) {
  const all = items()
  if (all.length === 0) return
  all[((index % all.length) + all.length) % all.length]?.focus()
}

/**
 * Pada rail yang diciutkan, nav sidebar (overflow-auto) hanya selebar ikon
 * dan memotong panel yang diposisikan absolute. Di mode itu panel dipasang
 * `fixed` tepat di bawah trigger, jadi ia keluar dari kotak nav.
 */
const panelStyle = ref<Record<string, string>>({})

function placePanel() {
  const rect = trigger.value?.getBoundingClientRect()
  panelStyle.value = props.collapsed && rect
    ? { position: 'fixed', top: `${rect.bottom}px`, left: `${rect.left}px` }
    : {}
}

async function openMenu(index = 0) {
  placePanel()
  open.value = true
  await nextTick()
  focusItem(index)
}

function close(returnFocus = true) {
  if (!open.value) return
  open.value = false
  if (returnFocus) trigger.value?.focus()
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  if (open.value) focusItem(event.key === 'ArrowDown' ? 0 : -1)
  else openMenu(event.key === 'ArrowDown' ? 0 : -1)
}

function onMenuKeydown(event: KeyboardEvent) {
  const index = items().indexOf(document.activeElement as HTMLElement)
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      focusItem(index + 1)
      break
    case 'ArrowUp':
      event.preventDefault()
      focusItem(index - 1)
      break
    case 'Home':
      event.preventDefault()
      focusItem(0)
      break
    case 'End':
      event.preventDefault()
      focusItem(-1)
      break
    case 'Escape':
      event.preventDefault()
      close()
      break
    case 'Tab':
      close(false)
      break
  }
}

function onPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) close(false)
}

watch(open, (isOpen) => {
  if (isOpen) document.addEventListener('pointerdown', onPointerDown)
  else document.removeEventListener('pointerdown', onPointerDown)
})

watch(() => route.fullPath, () => close(false))

// Panel fixed tidak ikut bergeser bersama sidebar; tutup saat rail berubah.
watch(() => props.collapsed, () => close(false))

onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown))
</script>

<template>
  <!-- Admin di Dashboard Admin / Marketing Hub: kartu yang sama, tapi jadi menu. -->
  <div v-if="adminWorkspace" ref="root" class="relative">
    <button
      ref="trigger"
      type="button"
      class="flex w-full items-center gap-2.5 rounded-md border border-hairline bg-surface-alt px-2.5 py-2 text-left transition-colors duration-200 ease-smooth hover:border-primary/30 hover:bg-primary-soft/40"
      :title="props.collapsed ? current.name : undefined"
      :aria-expanded="open"
      :aria-controls="menuId"
      aria-haspopup="true"
      :aria-label="`Ruang kerja: ${current.name}. Ganti ruang kerja`"
      @click="open ? close() : openMenu()"
      @keydown="onTriggerKeydown"
    >
      <span class="grid h-7 w-7 shrink-0 place-items-center rounded-xs bg-primary-soft text-primary">
        <AppIcon :name="current.icon" :size="15" />
      </span>
      <span v-if="!props.collapsed" class="min-w-0 flex-1">
        <span class="block truncate text-[0.8rem] leading-tight font-semibold">{{ current.name }}</span>
        <span class="block truncate text-[0.7rem] leading-tight text-muted">{{ current.detail }}</span>
      </span>
      <AppIcon
        v-if="!props.collapsed"
        name="caret-down"
        :size="14"
        class="shrink-0 text-faint"
      />
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-smooth"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition duration-100 ease-smooth"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div
        v-show="open"
        :id="menuId"
        ref="menu"
        role="menu"
        aria-label="Ganti ruang kerja"
        class="absolute left-0 z-40 mt-1.5 w-60 rounded-md border border-hairline bg-surface p-1.5 shadow-float"
        :style="panelStyle"
        @keydown="onMenuKeydown"
      >
        <p class="px-2.5 pt-1.5 pb-1 text-[0.68rem] font-bold tracking-[0.1em] text-faint uppercase">
          Ruang kerja
        </p>
        <NuxtLink
          v-for="option in options"
          :key="option.key"
          :to="option.href"
          :external="option.href.startsWith('http')"
          role="menuitem"
          tabindex="-1"
          :aria-current="option.active ? 'page' : undefined"
          class="flex min-h-11 items-center gap-2.5 rounded-xs px-2.5 py-1.5 transition-colors duration-200 hover:bg-surface-alt"
          :class="option.active ? 'bg-primary-soft/60' : ''"
          @click="close(false)"
        >
          <span class="grid h-7 w-7 shrink-0 place-items-center rounded-xs bg-primary-soft text-primary">
            <AppIcon :name="option.icon" :size="15" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[0.82rem] leading-tight font-semibold text-ink">{{ option.name }}</span>
            <span class="block truncate text-[0.7rem] leading-tight text-muted">{{ option.detail }}</span>
          </span>
          <AppIcon v-if="option.active" name="check" :size="15" class="shrink-0 text-primary" />
        </NuxtLink>
      </div>
    </Transition>
  </div>

  <div
    v-else-if="!hideCard"
    class="flex w-full items-center gap-2.5 rounded-md border border-hairline bg-surface-alt px-2.5 py-2"
    :title="props.collapsed ? current.name : undefined"
  >
    <span class="grid h-7 w-7 shrink-0 place-items-center rounded-xs bg-primary-soft text-primary">
      <AppIcon :name="current.icon" :size="15" />
    </span>
    <span v-if="!props.collapsed" class="min-w-0 flex-1">
      <span class="block truncate text-[0.8rem] leading-tight font-semibold">{{ current.name }}</span>
      <span class="block truncate text-[0.7rem] leading-tight text-muted">{{ current.detail }}</span>
    </span>
  </div>
</template>
