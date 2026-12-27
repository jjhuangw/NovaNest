import Link from 'next/link'
import type { Messages } from '@/lib/i18n/messages'

// 課表頁與運動頁上方的切換；底色和標題區相同，接在標題區上面
export default function TrainingTabs({ current, t }: { current: 'strength' | 'sports'; t: Messages }) {
  const tabs = t.sportPlans.tabs
  return (
    <nav aria-label={tabs.label} className="bg-stone">
      <ul className="mx-auto flex max-w-6xl px-6 pt-5 sm:pt-6">
        {([
          ['strength', '/training'],
          ['sports', '/training/sports'],
        ] as const).map(([key, href]) => (
          <li key={key} className="flex-1 sm:flex-none">
            <Link
              href={href}
              aria-current={current === key ? 'page' : undefined}
              className={`block border border-foreground px-8 py-2.5 text-center text-sm font-semibold transition-colors ${
                current === key ? 'bg-foreground text-background' : 'hover:bg-background'
              }`}
            >
              {tabs[key]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
