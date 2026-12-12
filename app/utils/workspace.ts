export type Workspace = 'marketing' | 'admin' | 'public'

const MARKETING_HOSTS = new Set([
  'marketing.zenkoedu.id',
  'marketing-staging.zenkoedu.id',
])

const ADMIN_HOSTS = new Set([
  'admin.zenkoedu.id',
  'admin-staging.zenkoedu.id',
])

export function workspaceForHost(hostname: string): Workspace {
  if (MARKETING_HOSTS.has(hostname)) return 'marketing'
  if (ADMIN_HOSTS.has(hostname)) return 'admin'
  return 'public'
}

export function workspaceHome(workspace: Workspace): string {
  if (workspace === 'marketing') return '/dashboard/marketing'
  if (workspace === 'admin') return '/dashboard/admin'
  return '/'
}

/** Host ruang kerja pasangan per environment: prod ke prod, staging ke staging. */
const WORKSPACE_HOST: Record<string, Record<'marketing' | 'admin', string>> = {
  'marketing.zenkoedu.id': { marketing: 'marketing.zenkoedu.id', admin: 'admin.zenkoedu.id' },
  'admin.zenkoedu.id': { marketing: 'marketing.zenkoedu.id', admin: 'admin.zenkoedu.id' },
  'marketing-staging.zenkoedu.id': { marketing: 'marketing-staging.zenkoedu.id', admin: 'admin-staging.zenkoedu.id' },
  'admin-staging.zenkoedu.id': { marketing: 'marketing-staging.zenkoedu.id', admin: 'admin-staging.zenkoedu.id' },
}

/**
 * Tautan ke beranda ruang kerja lain dari host saat ini.
 *
 * Di domain publik cukup path-nya. Di subdomain ruang kerja path saja tidak
 * cukup: marketing-scope.global.ts mengembalikan setiap path di luar ruang
 * kerja host itu ke berandanya sendiri, jadi `/dashboard/marketing` dari
 * admin.zenkoedu.id hanya memantul ke `/dashboard/admin`. Di sana tautannya
 * harus pindah host. Sesinya tetap sama — cookie sesi milik origin API, bukan
 * milik subdomain.
 */
export function workspaceHref(target: 'marketing' | 'admin', hostname: string, protocol = 'https:'): string {
  const path = workspaceHome(target)
  const host = WORKSPACE_HOST[hostname]?.[target]
  if (!host || host === hostname) return path
  return `${protocol}//${host}${path}`
}

export function workspaceTitle(workspace: Workspace): string {
  if (workspace === 'marketing') return 'Marketing Hub'
  if (workspace === 'admin') return 'Dashboard Admin'
  return 'Zenko'
}
