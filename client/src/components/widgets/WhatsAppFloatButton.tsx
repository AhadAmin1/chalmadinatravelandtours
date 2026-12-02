import { MessageCircle } from 'lucide-react';

interface WhatsAppFloatButtonProps {
  whatsapp?: string;
  brandName?: string;
}

export function WhatsAppFloatButton({ whatsapp, brandName = 'Madina Travel and Tours' }: WhatsAppFloatButtonProps) {
  const digits = String(whatsapp || '').replace(/\D/g, '');
  if (!digits) return null;

  const href = `https://wa.me/${digits}?text=${encodeURIComponent(
    `Assalamu Alaikum ${brandName}, I would like to inquire about Umrah/Hajj packages.`
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs sm:text-sm font-semibold shadow-lg border border-[#C9A227]/45 transition-transform hover:-translate-y-0.5"
    >
      <MessageCircle className="w-5 h-5 text-[#FDE68A]" />
      <span className="hidden sm:inline">WhatsApp Desk</span>
    </a>
  );
}
