import { useLiveQuery } from 'dexie-react-hooks'
import { HashRouter, NavLink, Outlet, Route, Routes, useLocation } from 'react-router'
import { useEffect } from 'react'
import { db } from './lib/db'
import { LessonPage } from './pages/Lesson'
import { BookPage, LibraryPage } from './pages/Library'
import { ReviewPage } from './pages/Review'
import { RootsPage } from './pages/Roots'
import { SearchPage } from './pages/Search'
import { SettingsPage } from './pages/Settings'
import { VocabPage } from './pages/Vocab'

function Layout() {
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(new Date()).count())
  const { pathname } = useLocation()
  useEffect(() => { if (!/^\/sach\/[^/]+\/[^/]+/.test(pathname)) window.scrollTo(0, 0) }, [pathname])
  const tabs = [
    { to: '/', label: 'Thư viện', icon: '📚', end: true },
    { to: '/tu-vung', label: 'Từ vựng', icon: '🔤' },
    { to: '/on-tap', label: 'Ôn tập', icon: '🧠', badge: due },
    { to: '/cai-dat', label: 'Cài đặt', icon: '⚙️' },
  ]
  return (
    <div className="min-h-dvh pb-16">
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-stone-800 dark:bg-stone-950/95">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end}
              className={({ isActive }) => `relative flex min-h-14 flex-col items-center justify-center text-xs ${isActive ? 'text-teal-700 dark:text-teal-300' : 'text-stone-500'}`}>
              <span className="text-lg leading-none">{t.icon}</span>
              <span className="mt-0.5">{t.label}</span>
              {!!t.badge && <span className="absolute top-1 right-[calc(50%-1.6rem)] rounded-full bg-red-600 px-1.5 text-[10px] text-white">{t.badge}</span>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<LibraryPage />} />
          <Route path="sach/:bookId" element={<BookPage />} />
          <Route path="sach/:bookId/:lessonId" element={<LessonPage />} />
          <Route path="goc-tu" element={<RootsPage />} />
          <Route path="tim-kiem" element={<SearchPage />} />
          <Route path="tu-vung" element={<VocabPage />} />
          <Route path="on-tap" element={<ReviewPage />} />
          <Route path="cai-dat" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
