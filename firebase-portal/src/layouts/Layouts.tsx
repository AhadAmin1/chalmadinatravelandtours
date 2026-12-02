import { Outlet } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import type { PilgrimUser } from '../components/Modals';
import { PilgrimageChatbot } from '../components/PilgrimageChatbot';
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

      {!hideChatbot && <PilgrimageChatbot catalogSummary={catalogSummary} />}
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
