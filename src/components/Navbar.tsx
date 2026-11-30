import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Menu,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { pathname } = useLocation();
  const { isStaffOrAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Overview', to: '/' },
    { label: 'Get Token', to: '/get-token', icon: Ticket },
    { label: 'Live Track', to: '/track', icon: Activity },
    {
      label: isStaffOrAdmin ? 'Staff Console' : 'Staff Portal',
      to: '/admin',
      icon: ShieldCheck,
    },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#E7E0D2] bg-[#FAF8F4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1B3A] shadow-sm transition group-hover:bg-[#0066FF]">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 text-cyan-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 7h10" />
              <path d="M4 12h7" />
              <path d="M4 17h13" />
              <circle cx="18" cy="12" r="3" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0B1B3A]">
              Queue<span className="text-[#0066FF]">Less</span>
            </span>
            <span className="hidden text-[10px] font-medium tracking-wide text-[#0B1B3A]/55 sm:block">
              Skip the Line. Not Your Time.
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active =
              item.to === '/'
                ? pathname === '/'
                : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? 'text-[#0B1B3A]'
                    : 'text-[#0B1B3A]/65 hover:bg-[#F3EFE6] hover:text-[#0B1B3A]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-10 rounded-xl border border-[#E7E0D2] bg-white shadow-xs"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                {Icon && <Icon className="h-4 w-4 text-[#0066FF]" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            to="/track"
            className="rounded-xl border border-[#E7E0D2] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1B3A] transition hover:border-[#0066FF]/40 hover:text-[#0066FF]"
          >
            Track Token
          </Link>
          <Link
            to="/get-token"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0066FF]"
          >
            <Ticket className="h-3.5 w-3.5 text-cyan-400" />
            Get Your Token
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7E0D2] bg-white text-[#0B1B3A] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E7E0D2] bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#0B1B3A] hover:bg-[#FAF8F4]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
