import type { Metadata } from 'next'
import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import LogoutButton from '@/components/auth/LogoutButton'
import LanguageToggle from '@/components/language-toggle'
import NavLink from '@/components/nav-link'
import WhatsNew from '@/components/whats-new'
import { CHANGELOG, LATEST_ANNOUNCEMENT } from '@/lib/changelog'
import { I18nProvider } from '@/lib/i18n/client'
import { getI18n } from '@/lib/i18n/server'

export const instant = false

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { description: t.meta.description }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/login')
  const { locale, t } = await getI18n()

  const links = [
    { href: '/training', label: t.nav.plan },
    { href: '/training/log', label: t.nav.log },
    { href: '/nutrition', label: t.nav.nutrition },
    { href: '/progress', label: t.nav.progress },
  ]

  return (
    <I18nProvider locale={locale}>
      <div className="min-h-screen bg-background">
        {/* 桌機：整列固定在頂部。手機：標誌列隨頁面捲走，只固定下面的分頁列，少占一點畫面 */}
        <header className="border-b border-line bg-background sm:sticky sm:top-0 sm:z-10 sm:bg-background/95 sm:backdrop-blur">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
            <Link href="/dashboard" className="inline-flex shrink-0 items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-accent" />
              <span className="text-base font-black uppercase tracking-[0.15em] sm:text-lg sm:tracking-[0.2em]">NovaNest</span>
            </Link>
            <div className="flex items-center gap-4 whitespace-nowrap text-sm sm:gap-6">
              <nav aria-label={t.nav.main} className="hidden items-center gap-6 sm:flex">
                {links.map((l) => (
                  <NavLink key={l.href} href={l.href} variant="inline">
                    {l.label}
                  </NavLink>
                ))}
              </nav>
              {session.role === 'admin' && (
                <NavLink href="/admin" variant="inline">
                  {t.nav.admin}
                </NavLink>
              )}
              <NavLink href="/settings" variant="inline" label={t.nav.settingsLabel}>
                <span className="hidden sm:inline">{session.username}</span>
                <GearIcon />
              </NavLink>
              <LanguageToggle />
              <LogoutButton />
            </div>
          </div>
        </header>
        <nav aria-label={t.nav.main} className="sticky top-0 z-10 grid grid-cols-4 border-b border-line bg-background/95 text-sm backdrop-blur sm:hidden">
          {links.map((l) => (
            <NavLink key={l.href} href={l.href} variant="tab">
              {l.label}
            </NavLink>
          ))}
        </nav>
        {LATEST_ANNOUNCEMENT && <WhatsNew version={LATEST_ANNOUNCEMENT.version} items={LATEST_ANNOUNCEMENT.items[locale]} />}
        <main>{children}</main>
        {/* 頁尾：版本與更新紀錄，關掉新功能通知後仍可以隨時查看 */}
        <footer className="border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-6 text-xs text-muted">
            <Link href="/changelog" title={t.changelog.link} className="underline-offset-4 hover:text-foreground hover:underline">
              NovaNest v{CHANGELOG[0].version}
            </Link>
          </div>
        </footer>
      </div>
    </I18nProvider>
  )
}

function GearIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  )
}
