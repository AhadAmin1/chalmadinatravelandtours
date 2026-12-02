import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  ChevronRight,
  Compass,
  ExternalLink,
  FileEdit,
  HelpCircle,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Moon,
  Package,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  superAdminOnly?: boolean;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/pages': 'Pages Editor',
  '/settings': 'Site Settings',
  '/packages': 'Packages',
  '/hotels': 'Hotels',
  '/services': 'Services',
  '/gallery': 'Gallery',
  '/testimonials': 'Testimonials',
  '/faqs': 'FAQs',
  '/media': 'Media Library',
  '/inquiries': 'Inquiries & Bookings',
  '/users': 'Admin Users',
  '/activity-logs': 'Activity Log',
  '/account': 'Account Security',
};

export function AdminLayout() {
  const { user, isSuperAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navGroups: Array<{ heading: string; items: NavItem[] }> = [
    {
      heading: 'Overview',
      items: [
        { label: 'Dashboard', to: '/', icon: <LayoutDashboard className="w-4 h-4" /> },
        { label: 'Inquiries', to: '/inquiries', icon: <Inbox className="w-4 h-4" /> },
      ],
    },
    {
      heading: 'CMS & Content',
      items: [
        { label: 'Pages Editor', to: '/pages', icon: <FileEdit className="w-4 h-4" /> },
        { label: 'Packages', to: '/packages', icon: <Package className="w-4 h-4" /> },
        { label: 'Hotels', to: '/hotels', icon: <Building2 className="w-4 h-4" /> },
        { label: 'Services', to: '/services', icon: <Wrench className="w-4 h-4" /> },
        { label: 'Gallery', to: '/gallery', icon: <ImageIcon className="w-4 h-4" /> },
        { label: 'Testimonials', to: '/testimonials', icon: <MessageSquareQuote className="w-4 h-4" /> },
        { label: 'FAQs', to: '/faqs', icon: <HelpCircle className="w-4 h-4" /> },
        { label: 'Media Library', to: '/media', icon: <Compass className="w-4 h-4" /> },
      ],
    },
    {
      heading: 'Administration',
      items: [
        {
          label: 'Site Settings',
          to: '/settings',
          icon: <Settings className="w-4 h-4" />,
        },
        {
          label: 'Users',
          to: '/users',
          icon: <Users className="w-4 h-4" />,
          superAdminOnly: true,
        },
        {
          label: 'Activity Log',
          to: '/activity-logs',
          icon: <Activity className="w-4 h-4" />,
          superAdminOnly: true,
        },
        {
          label: 'Account Security',
          to: '/account',
          icon: <ShieldCheck className="w-4 h-4" />,
        },
      ],
    },
  ];

  const publicSiteUrl = import.meta.env.VITE_PUBLIC_SITE_URL || 'http://localhost:3000';
  const currentTitle = ROUTE_TITLES[location.pathname] || 'Admin Workspace';
  const currentYear = new Date().getFullYear();

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#0F5132] text-[#C9A227] flex items-center justify-center font-bold text-sm shrink-0">
            M
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Madina Travel
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              CMS &amp; Operations
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation drawer"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((it) => !it.superAdminOnly || isSuperAdmin);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.heading}>
              <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#0F5132] text-white shadow-xs'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                      }`
                    }
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="px-2.5 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {user?.name || 'Admin'}
          </p>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user?.email}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-[#0F5132] dark:text-emerald-300 shrink-0">
              {user?.role}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <aside className="relative w-[260px] max-w-[82vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full z-10">
            {SidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              <Link to="/" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hidden sm:inline">
                Admin
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
              <h1 className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={publicSiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              View Website
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Madina Travel and Tours Administration</span>
          <span>
            Designed &amp; Developed by{' '}
            <a
              href="https://zyralumestudio.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#0F5132] dark:text-emerald-400 hover:underline"
            >
              Zyralume Studio
            </a>{' '}
            &middot; {currentYear}
          </span>
        </footer>
      </div>
    </div>
  );
}
