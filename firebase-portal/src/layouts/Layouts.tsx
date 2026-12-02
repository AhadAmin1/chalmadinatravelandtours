import { Outlet } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import type { PilgrimUser } from '../components/Modals';
import type { RoutePath } from '../data/pilgrimageData';

interface PublicLayoutProps {
  activeRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  savedCount: number;
  currentUser: PilgrimUser | null;
  onOpenAuthPage: (mode: 'login' | 'register') => void;
  onOpenSavedQuotes: () => void;
  onAnimatedLogout: () => void;
  isStaffUser: boolean;
  staffKeyUnlocked: boolean;
  onStaffUnlock: (token: string, expiresAt: number) => void;
  hideChatbot: boolean;
  catalogSummary: string;
}

export function PublicLayout({
  activeRoute,
  onNavigate,
  savedCount,
  currentUser,
  onOpenAuthPage,
  onOpenSavedQuotes,
  onAnimatedLogout,
  isStaffUser,
  staffKeyUnlocked,
  onStaffUnlock,
  hideChatbot,
  catalogSummary,
}: PublicLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        savedCount={savedCount}
        currentUser={currentUser}
        onOpenAuthPage={onOpenAuthPage}
        onOpenSavedQuotes={onOpenSavedQuotes}
        onAnimatedLogout={onAnimatedLogout}
        canAccessAdmin={Boolean(isStaffUser || staffKeyUnlocked)}
      />

      <main className="w-full pt-16 md:pt-[72px] flex-1 bg-white">
        <Outlet />
      </main>

      <Footer
        onNavigate={onNavigate}
        isStaffUser={isStaffUser}
        staffKeyUnlocked={staffKeyUnlocked}
        onStaffUnlock={onStaffUnlock}
      />

      {!hideChatbot && (
        <a
          href="https://wa.me/923122123279?text=Assalam-o-Alaikum%2C%20I%20would%20like%20information%20about%20Umrah%20%2F%20Hajj%20%2F%20Flight%20packages."
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact us on WhatsApp 03122123279"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white px-4 py-3 shadow-xl transition-transform hover:scale-105 active:scale-95"
        >
          <svg
            viewBox="0 0 32 32"
            fill="currentColor"
            className="w-5 h-5 shrink-0"
            aria-hidden="true"
          >
            <path d="M19.11 17.205c-.372 0-1.088 1.39-1.518 1.39a.63.63 0 0 1-.315-.1c-.802-.402-1.504-.817-2.163-1.447-.545-.516-1.146-1.29-1.46-1.963a.426.426 0 0 1-.073-.215c0-.33.99-.945.99-1.49 0-.143-.73-2.09-.832-2.335-.143-.372-.214-.487-.6-.487-.187 0-.36-.043-.53-.043-.302 0-.53.115-.746.315-.688.645-1.032 1.318-1.06 2.264v.114c-.015.99.472 1.977 1.017 2.78 1.23 1.82 2.506 3.41 4.554 4.34.616.287 2.035.888 2.722.888.817 0 2.15-.515 2.478-1.318.13-.33.244-.73.244-1.088 0-.058 0-.144-.03-.215-.1-.172-2.434-1.39-2.678-1.39zm-2.908 7.593c-1.747 0-3.48-.53-4.942-1.49L7.793 24.41l1.132-3.337a8.955 8.955 0 0 1-1.72-5.272c0-4.955 4.04-8.995 8.997-8.995S25.2 10.845 25.2 15.8c0 4.958-4.04 8.998-8.998 8.998zm0-19.798c-5.96 0-10.8 4.842-10.8 10.8 0 1.964.53 3.898 1.546 5.574L5 27.176l5.974-1.92a10.807 10.807 0 0 0 16.03-9.455c0-5.958-4.842-10.8-10.802-10.8z" />
          </svg>
          <span className="text-xs sm:text-sm font-bold whitespace-nowrap">WhatsApp Us</span>
        </a>
      )}
    </div>
  );
}

export function AdminLayout() {
  return (
    <div className="min-h-screen w-full bg-white text-slate-900">
      <Outlet />
    </div>
  );
}

export function MinimalLayout() {
  return (
    <div className="min-h-screen w-full bg-white text-slate-900 flex flex-col">
      <Outlet />
    </div>
  );
}
