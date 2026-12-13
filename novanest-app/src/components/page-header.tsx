// 各頁共用的標題區。手機上壓低高度，讓主要操作（記錄、新增）出現在第一個畫面。
export default function PageHeader({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string
  title: React.ReactNode
  intro?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section className="bg-stone">
      <div className="mx-auto max-w-6xl px-6 py-6 sm:py-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-muted">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-bold sm:mt-3 sm:text-4xl">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">{intro}</p>}
        {children}
      </div>
    </section>
  )
}

// 標題區的數字摘要
export function HeaderStats({ children, className = 'grid-cols-3' }: { children: React.ReactNode; className?: string }) {
  return <dl className={`mt-5 grid max-w-2xl gap-4 sm:mt-6 sm:gap-6 ${className}`}>{children}</dl>
}

export function HeaderStat({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: string; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1">
        <span className={`text-xl font-bold tabular-nums sm:text-2xl ${accent ? 'text-accent' : ''}`}>{value}</span>
        {sub && <span className="block text-xs text-muted sm:ml-1 sm:inline">{sub}</span>}
      </dd>
    </div>
  )
}
