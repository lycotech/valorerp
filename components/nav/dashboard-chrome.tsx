"use client";

import { useEffect, useRef, useState } from "react";
import { Sidebar } from "@/components/nav/sidebar";
import { cn } from "@/lib/utils";
import { Menu, X, User as UserIcon } from "lucide-react";
import { UserAvatar } from "@/components/user-avatar";
import Link from "next/link";
import { useRouter } from "next/navigation";

type User = { 
  id: number; 
  username: string; 
  role: string; 
  isActive: boolean; 
  profileImageUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
};

export function DashboardChrome({ children, user }: { children: React.ReactNode; user: User }) {
  const [open, setOpen] = useState(false);
  const [appName, setAppName] = useState<string>("InvAlert");
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [logoErr, setLogoErr] = useState(false);
  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system">("system");

  // Close on escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Prevent body scroll when drawer open
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  // Load app name from settings
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/settings", { cache: "no-store" });
        if (r.ok) {
          const s = await r.json();
          const shorty = s?.appShortName || s?.appName;
          if (shorty) setAppName(String(shorty));
          if (s?.appLogoDataUrl) setLogoUrl(String(s.appLogoDataUrl));
          else if (s?.appLogoUrl) setLogoUrl(String(s.appLogoUrl));
          if (s?.themeMode && ["light","dark","system"].includes(String(s.themeMode))) {
            setThemeMode(s.themeMode);
            applyTheme(String(s.themeMode));
          } else {
            applyTheme("system");
          }
        }
      } catch {}
    })();
  }, []);

  function applyTheme(mode: string) {
    const root = document.documentElement;
    const mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    const wantDark = mode === 'dark' || (mode === 'system' && mq?.matches);
    if (wantDark) root.classList.add('dark'); else root.classList.remove('dark');
  }

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--color-body-bg, rgb(250 250 250))' }}>
      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <Sidebar />
      </div>

      {/* Mobile Topbar */}
      <div className="md:hidden fixed inset-x-0 top-0 h-14 border-b bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/75 z-40 shadow-sm">
        <div className="h-full flex items-center justify-between px-4">
          <button
            aria-label="Open menu"
            className="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200"
            onClick={() => setOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            {logoUrl && !logoErr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt={appName}
                className="h-7 w-auto"
                onError={() => setLogoErr(true)}
              />
            ) : (
              <span className="text-lg font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{appName}</span>
            )}
          </div>
          <ProfileDropdown user={user} size={32} />
        </div>
      </div>

      {/* Mobile Drawer */}
      <div
        className={cn(
          "md:hidden fixed inset-0 z-50 transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-hidden={!open}
        onClick={() => setOpen(false)}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
        <div
          className={cn(
            "absolute top-0 left-0 h-full w-80 max-w-[85%] bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border-r border-gray-200 dark:border-gray-800 shadow-2xl transition-transform duration-300 ease-out", 
            open ? "translate-x-0" : "-translate-x-full"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 h-14 border-b border-gray-200 dark:border-gray-800">
            <div className="text-lg font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Menu</div>
            <button 
              aria-label="Close menu" 
              className="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200" 
              onClick={() => setOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="overflow-y-auto h-[calc(100%-3.5rem)] py-4">
            <MobileSidebarList onNavigate={() => setOpen(false)} />
          </div>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 bg-gray-50 dark:bg-gray-950">
        {/* Spacer for mobile topbar */}
        <div className="md:hidden h-14" />
        
        {/* Desktop header - Modern Enhanced */}
        <div className="hidden md:block bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-gray-800 shadow-sm">
          <div className="px-8 py-4">
            <div className="flex items-center justify-between">
              {/* Search Bar - Enhanced */}
              <div className="flex-1 max-w-xl">
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search inventory, items, reports..."
                    className="block w-full pl-12 pr-20 py-3 border-2 border-slate-200 dark:border-gray-600 rounded-xl leading-5 bg-slate-50 dark:bg-gray-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white text-sm font-medium transition-all duration-200 hover:border-slate-300"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-4 gap-1">
                    <kbd className="hidden sm:inline-flex items-center border-2 border-slate-200 dark:border-gray-600 rounded-lg px-2 py-1 text-xs font-mono font-bold text-slate-500 dark:text-gray-400 bg-white dark:bg-gray-800 shadow-sm">
                      ⌘K
                    </kbd>
                  </div>
                </div>
              </div>
              
              {/* Right side with enhanced buttons */}
              <div className="flex items-center gap-3 ml-6">
                {/* Language/Country Flag - Enhanced */}
                <button className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-gray-800 transition-all duration-200 hover:scale-105 border-2 border-transparent hover:border-slate-200">
                  <span className="text-xl">🇺🇸</span>
                  <span className="text-xs font-semibold text-slate-600 dark:text-gray-400 hidden xl:block">EN</span>
                </button>
                
                {/* Theme Toggle - Enhanced */}
                <button 
                  className="p-2.5 rounded-xl hover:bg-gradient-to-br hover:from-amber-50 hover:to-orange-50 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-400 hover:text-amber-600 transition-all duration-200 hover:scale-105 border-2 border-transparent hover:border-amber-200"
                  onClick={() => {
                    const root = document.documentElement;
                    const isDark = root.classList.contains('dark');
                    if (isDark) {
                      root.classList.remove('dark');
                    } else {
                      root.classList.add('dark');
                    }
                  }}
                  title="Toggle theme"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                </button>
                
                {/* Notifications - Enhanced */}
                <button className="relative p-2.5 rounded-xl hover:bg-gradient-to-br hover:from-red-50 hover:to-pink-50 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-400 hover:text-red-600 transition-all duration-200 hover:scale-105 border-2 border-transparent hover:border-red-200" title="Notifications">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <span className="absolute top-1 right-1 h-2.5 w-2.5 bg-gradient-to-br from-red-500 to-red-600 rounded-full ring-2 ring-white dark:ring-gray-900 animate-pulse"></span>
                  <span className="absolute top-0 right-0 h-2 w-2 bg-red-500 rounded-full animate-ping"></span>
                </button>
              
                {/* Settings - Enhanced */}
                <button className="p-2.5 rounded-xl hover:bg-gradient-to-br hover:from-slate-50 hover:to-slate-100 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-400 hover:text-slate-900 transition-all duration-200 hover:scale-105 hover:rotate-90 border-2 border-transparent hover:border-slate-200" title="Settings">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
              
                <ProfileDropdown user={user} size={40} />
              </div>
            </div>
          </div>
        </div>
        
        {/* Content area */}
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}

import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Boxes,
  FileUp,
  Bell,
  BarChart3,
  Users,
  Database,
  Settings,
} from "lucide-react";

const items = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Inventory", href: "/dashboard/inventory", icon: Boxes },
  { label: "Import Data", href: "/dashboard/import", icon: FileUp },
  { label: "Alert", href: "/dashboard/alerts", icon: Bell },
  { label: "Report", href: "/dashboard/reports", icon: BarChart3 },
  { label: "Users", href: "/dashboard/users", icon: Users },
  { label: "Backup", href: "/dashboard/backup", icon: Database },
  { label: "Setting", href: "/dashboard/settings", icon: Settings },
] as const;

function MobileSidebarList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="px-4 space-y-2">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || (item.href !== "/dashboard" && pathname?.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-4 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
              active 
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25" 
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
            )}
          >
            <Icon className="h-5 w-5" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ProfileDropdown({ user, size = 32 }: { user: User; size?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const [mode, setMode] = useState<'light'|'dark'|'system'>(() => {
    // Default to system on first render; will be synced from settings by parent.
    return 'system';
  });

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!ref.current) return;
      if (!ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const onLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/");
    }
  };

  const setTheme = async (m: 'light'|'dark'|'system') => {
    setMode(m);
    const root = document.documentElement;
    const mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    const wantDark = m === 'dark' || (m === 'system' && mq?.matches);
    if (wantDark) root.classList.add('dark'); else root.classList.remove('dark');
    // Best-effort save; ignore errors and unauthorized
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ themeMode: m }),
      });
    } catch {}
  };

  return (
    <div ref={ref} className="relative z-[9999]">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="rounded-full focus:outline-none focus:ring-3 focus:ring-blue-500/50 hover:ring-3 hover:ring-blue-500/25 transition-all duration-200 transform hover:scale-105"
      >
        <UserAvatar user={user} size={size} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-3 w-56 rounded-2xl bg-white dark:bg-gray-800 shadow-2xl border border-gray-200/50 dark:border-gray-700/50 backdrop-blur-xl z-[9999] overflow-hidden"
        >
          <div className="py-2">
            {/* User info section */}
            <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
              <div className="text-sm font-medium text-gray-900 dark:text-gray-100">{user.username}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 capitalize">{user.role} • {user.isActive ? 'Active' : 'Inactive'}</div>
            </div>
            
            {/* Theme section */}
            <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">Theme</div>
              <div className="flex rounded-lg bg-gray-100 dark:bg-gray-700 p-1">
                {([
                  { k: 'light', label: 'Light' },
                  { k: 'system', label: 'Auto' },
                  { k: 'dark', label: 'Dark' },
                ] as const).map((opt) => (
                  <button
                    key={opt.k}
                    type="button"
                    className={cn(
                      "flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200",
                      mode === opt.k 
                        ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-gray-100 shadow-sm' 
                        : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100'
                    )}
                    onClick={() => setTheme(opt.k)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Navigation links */}
            <div className="py-1">
              <Link
                href="/dashboard/profile"
                role="menuitem"
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                onClick={() => setOpen(false)}
              >
                <UserIcon className="h-4 w-4" />
                My Profile
              </Link>
              <Link
                href="/dashboard/settings"
                role="menuitem"
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                onClick={() => setOpen(false)}
              >
                <Settings className="h-4 w-4" />
                App Settings
              </Link>
              <button
                type="button"
                role="menuitem"
                className="flex items-center gap-3 w-full text-left px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-200"
                onClick={onLogout}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
