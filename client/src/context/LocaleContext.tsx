import React, { createContext, useContext, useEffect, useState } from 'react';

export type LocaleCode = 'en' | 'ar' | 'ur';

interface LocaleStrings {
  bismillah: string;
  bookNow: string;
  explorePackages: string;
  inquireNow: string;
  sendInquiry: string;
  sending: string;
  loading: string;
  retry: string;
  backHome: string;
  rightsReserved: string;
  creditPrefix: string;
  flightOriginLabel: string;
  flightDestinationLabel: string;
  prayerTimesHeading: string;
}

const DICTIONARY: Record<LocaleCode, LocaleStrings> = {
  en: {
    bismillah: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    bookNow: 'Inquire / Book',
    explorePackages: 'Explore Packages',
    inquireNow: 'Request Consultation',
    sendInquiry: 'Submit Inquiry',
    sending: 'Submitting...',
    loading: 'Loading sacred itinerary...',
    retry: 'Try Again',
    backHome: 'Return to Home',
    rightsReserved: 'All rights reserved.',
    creditPrefix: 'Designed & Developed by',
    flightOriginLabel: 'Departure',
    flightDestinationLabel: 'Arrival',
    prayerTimesHeading: 'Haramain Daily Prayer Times',
  },
  ar: {
    bismillah: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    bookNow: 'احجز الآن',
    explorePackages: 'استكشف الباقات',
    inquireNow: 'طلب استشارة',
    sendInquiry: 'إرسال الطلب',
    sending: 'جاري الإرسال...',
    loading: 'جاري التحميل...',
    retry: 'إعادة المحاولة',
    backHome: 'العودة للرئيسية',
    rightsReserved: 'جميع الحقوق محفوظة.',
    creditPrefix: 'تصميم وتطوير',
    flightOriginLabel: 'المغادرة',
    flightDestinationLabel: 'الوصول',
    prayerTimesHeading: 'مواقيت الصلاة في الحرمين',
  },
  ur: {
    bismillah: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    bookNow: 'بکنگ / رابطہ کریں',
    explorePackages: 'پیکجز دیکھیں',
    inquireNow: 'مشورہ حاصل کریں',
    sendInquiry: 'درخواست جمع کروائیں',
    sending: 'بھیجا جا رہا ہے...',
    loading: 'معلومات لوڈ ہو رہی ہیں...',
    retry: 'دوبارہ کوشش کریں',
    backHome: 'مرکزی صفحے پر جائیں',
    rightsReserved: 'جملہ حقوق محفوظ ہیں۔',
    creditPrefix: 'ڈیزائن اور ڈیولپمنٹ از',
    flightOriginLabel: 'روانگی',
    flightDestinationLabel: 'آمد',
    prayerTimesHeading: 'حرمین شریفین اوقاتِ نماز',
  },
};

interface LocaleContextValue {
  locale: LocaleCode;
  isRtl: boolean;
  setLocale: (code: LocaleCode) => void;
  t: LocaleStrings;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  isRtl: false,
  setLocale: () => {},
  t: DICTIONARY.en,
});

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<LocaleCode>('en');
  const isRtl = locale === 'ar' || locale === 'ur';

  useEffect(() => {
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [isRtl, locale]);

  return (
    <LocaleContext.Provider value={{ locale, isRtl, setLocale, t: DICTIONARY[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
