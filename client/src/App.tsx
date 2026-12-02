import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { LocaleProvider } from './context/LocaleContext';
import { usePageContent, useSiteSettings } from './hooks/usePublicData';
import { FlightStoryBackground } from './components/flight/FlightStoryBackground';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { WhatsAppFloatButton } from './components/widgets/WhatsAppFloatButton';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { PackagesPage } from './pages/PackagesPage';
import { PackageDetailPage } from './pages/PackageDetailPage';
import { HotelsPage } from './pages/HotelsPage';
import { GalleryPage } from './pages/GalleryPage';
import { TestimonialsPage } from './pages/TestimonialsPage';
import { FaqPage } from './pages/FaqPage';
import { ContactPage } from './pages/ContactPage';
import { NotFoundPage } from './pages/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);
  return null;
}

function AppShell() {
  const { data: settingsData } = useSiteSettings();
  const { data: homePage } = usePageContent('home');

  const flightSection = homePage?.sections?.find((s) => s.sectionKey === 'flight-story');
  const flightConfig = (flightSection?.items?.[0] as Record<string, string> | undefined) || {};

  return (
    <div className="min-h-screen flex flex-col relative">
      <ScrollToTop />
      <FlightStoryBackground config={flightConfig} />
      <Navbar settings={settingsData?.settings} />

      <main className="flex-1 relative z-10">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/packages" element={<PackagesPage />} />
          <Route path="/packages/:slug" element={<PackageDetailPage />} />
          <Route path="/hotels" element={<HotelsPage />} />
          <Route path="/services" element={<HotelsPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/testimonials" element={<TestimonialsPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <Footer settings={settingsData?.settings} calendar={settingsData?.calendar} />
      <WhatsAppFloatButton
        whatsapp={settingsData?.settings?.whatsapp}
        brandName={settingsData?.settings?.brandName}
      />
    </div>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <LocaleProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </LocaleProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}
