import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../context/auth-context'
import { Logo } from './ui'
import CallAlert from './CallAlert'

const LINKS = {
  guest: [{ to: '/centers', label: 'Service centers' }],
  customer: [
    { to: '/centers', label: 'Service centers' },
    { to: '/my-tokens', label: 'My tokens' },
  ],
  staff: [
    { to: '/staff', label: 'My counter' },
    { to: '/centers', label: 'Service centers' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard' },
    { to: '/staff', label: 'Counter console' },
    { to: '/centers', label: 'Service centers' },
  ],
}

function navClass({ isActive }) {
  return `rounded-md px-3 py-2 text-[15px] font-semibold transition-colors ${
    isActive ? 'bg-signal-tint text-signal-dark' : 'text-ink-soft hover:text-ink'
  }`
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [openPath, setOpenPath] = useState(null)
  // The mobile menu closes itself when the page changes
  const menuOpen = openPath === location.pathname

  const links = LINKS[user?.role || 'guest']

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="QueueLess home">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={navClass} end={link.to === '/admin'}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <span className="text-right text-sm leading-tight">
                  <span className="block font-semibold text-ink">{user.name}</span>
                  <span className="text-ink-faint capitalize">{user.role}</span>
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                  <LogOut className="size-4" aria-hidden="true" />
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm md:hidden"
            onClick={() => setOpenPath(menuOpen ? null : location.pathname)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>

        {menuOpen && (
          <nav className="border-t border-line bg-paper px-4 py-3 md:hidden" aria-label="Mobile">
            <div className="flex flex-col gap-1">
              {links.map((link) => (
                <NavLink key={link.to} to={link.to} className={navClass} end={link.to === '/admin'}>
                  {link.label}
                </NavLink>
              ))}
            </div>
            <div className="mt-3 flex gap-2 border-t border-line pt-3">
              {user ? (
                <button type="button" className="btn btn-secondary btn-sm w-full" onClick={handleLogout}>
                  <LogOut className="size-4" aria-hidden="true" />
                  Log out {user.name}
                </button>
              ) : (
                <>
                  <Link to="/login" className="btn btn-secondary btn-sm flex-1">
                    Log in
                  </Link>
                  <Link to="/register" className="btn btn-primary btn-sm flex-1">
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-ink-faint sm:flex-row sm:justify-between sm:px-6">
          <span>QueueLess: wait for your turn from anywhere.</span>
          <span>Token numbers restart every day at midnight.</span>
        </div>
      </footer>

      {user?.role === 'customer' && <CallAlert />}
    </div>
  )
}
