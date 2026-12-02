const env = require('../config/env');

/**
 * Generates a WhatsApp click-to-chat URL for an inquiry or booking.
 */
const buildInquiryWhatsAppLink = ({ inquiry, settings }) => {
  const rawNumber = settings?.whatsapp || settings?.phone || env.whatsappDefaultNumber;
  const digits = String(rawNumber || '').replace(/\D/g, '') || env.whatsappDefaultNumber;

  const pkgTitle = inquiry.packageSnapshot?.title || 'Umrah / Hajj / Ziyarat Inquiry';
  const lines = [
    `Assalamu Alaikum,`,
    `Reference: ${inquiry.referenceCode}`,
    `Name: ${inquiry.name}`,
    `Phone: ${inquiry.phone}`,
    `Request: ${inquiry.type.toUpperCase()} - ${pkgTitle}`,
    `Travelers: ${inquiry.travelersCount || 1}`,
  ];

  if (inquiry.preferredDepartureDate) {
    lines.push(`Preferred Date: ${new Date(inquiry.preferredDepartureDate).toISOString().slice(0, 10)}`);
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
};

module.exports = { buildInquiryWhatsAppLink };
