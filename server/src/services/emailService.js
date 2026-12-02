const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
  return transporter;
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sendMail = async ({ to, subject, html, text }) => {
  if (!to) return { sent: false, reason: 'missing_recipient' };
  const client = getTransporter();
  if (!client) {
    if (!env.isTest) {
      console.info(`[Email] SMTP not configured; skipped mail to ${to} (${subject})`);
    }
    return { sent: false, skipped: true };
  }

  const fromAddress = env.smtp.fromEmail || env.smtp.user;
  const info = await client.sendMail({
    from: `"${env.smtp.fromName}" <${fromAddress}>`,
    to,
    subject,
    text,
    html,
  });

  return { sent: true, messageId: info.messageId };
};

const sendPasswordResetEmail = async ({ user, resetToken }) => {
  const resetUrl = `${env.adminSiteUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const subject = `${env.appName} — Password Reset Request (15 min expiry)`;
  const text = [
    `Assalamu Alaikum ${user.name},`,
    '',
    'We received a request to reset your password.',
    `Reset Token: ${resetToken}`,
    `Reset Link: ${resetUrl}`,
    '',
    'This token expires in 15 minutes. If you did not request this change, ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px;">
      <h2 style="color:#0F5132;margin-top:0;">${escapeHtml(env.appName)}</h2>
      <p>Assalamu Alaikum ${escapeHtml(user.name)},</p>
      <p>Use the link below to reset your account password. This link expires in <strong>15 minutes</strong>.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(resetUrl)}" style="background:#0F5132;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block;">
          Reset Password
        </a>
      </p>
      <p style="font-size:13px;color:#4b5563;">If you did not request a password reset, you can safely ignore this message.</p>
    </div>
  `;

  return sendMail({ to: user.email, subject, text, html });
};

const sendInquiryNotifications = async ({ inquiry, settings }) => {
  const adminEmail = env.smtp.adminNotificationEmail || settings?.email || env.smtp.fromEmail;
  const brandName = settings?.brandName || env.appName;
  const pkgLabel = inquiry.packageSnapshot?.title || 'General Travel Inquiry';

  const adminTask = adminEmail
    ? sendMail({
        to: adminEmail,
        subject: `[${inquiry.referenceCode}] New ${inquiry.type.toUpperCase()}: ${inquiry.name}`,
        text: [
          `Reference: ${inquiry.referenceCode}`,
          `Type: ${inquiry.type}`,
          `Name: ${inquiry.name}`,
          `Email: ${inquiry.email}`,
          `Phone: ${inquiry.phone}`,
          `Package: ${pkgLabel}`,
          `Travelers: ${inquiry.travelersCount}`,
          `Message: ${inquiry.message || '-'}`,
          `WhatsApp: ${inquiry.whatsappLink}`,
        ].join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:8px;">
            <h2 style="color:#0F5132;">New ${escapeHtml(inquiry.type)} (${escapeHtml(inquiry.referenceCode)})</h2>
            <p><strong>Pilgrim:</strong> ${escapeHtml(inquiry.name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(inquiry.email)} | <strong>Phone:</strong> ${escapeHtml(inquiry.phone)}</p>
            <p><strong>Package:</strong> ${escapeHtml(pkgLabel)} (${inquiry.travelersCount} traveler(s))</p>
            <p><strong>Message:</strong> ${escapeHtml(inquiry.message || 'N/A')}</p>
            <p style="margin-top:20px;">
              <a href="${escapeHtml(inquiry.whatsappLink)}" style="background:#0F5132;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">
                Chat on WhatsApp
              </a>
            </p>
          </div>
        `,
      })
    : Promise.resolve({ sent: false, skipped: true });

  const customerTask = sendMail({
    to: inquiry.email,
    subject: `${brandName} — We received your ${inquiry.type} (${inquiry.referenceCode})`,
    text: [
      `Assalamu Alaikum ${inquiry.name},`,
      '',
      `JazakAllahu Khayran for contacting ${brandName}.`,
      `Your reference code is ${inquiry.referenceCode}.`,
      `Selected package: ${pkgLabel}`,
      'Our Umrah & Hajj desk will reach out to you shortly.',
      inquiry.whatsappLink ? `Direct WhatsApp support: ${inquiry.whatsappLink}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px;">
        <h2 style="color:#0F5132;margin-top:0;">${escapeHtml(brandName)}</h2>
        <p>Assalamu Alaikum ${escapeHtml(inquiry.name)},</p>
        <p>JazakAllahu Khayran for reaching out regarding <strong>${escapeHtml(pkgLabel)}</strong>.</p>
        <p>Your reference code is: <strong style="color:#0F5132;">${escapeHtml(inquiry.referenceCode)}</strong></p>
        <p>Our travel advisors are reviewing your request and will contact you shortly.</p>
        ${
          inquiry.whatsappLink
            ? `<p style="margin-top:20px;"><a href="${escapeHtml(
                inquiry.whatsappLink
              )}" style="background:#0F5132;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Message Us on WhatsApp</a></p>`
            : ''
        }
      </div>
    `,
  });

  const [adminResult, customerResult] = await Promise.allSettled([adminTask, customerTask]);
  return {
    admin: adminResult.status === 'fulfilled' ? adminResult.value : { sent: false, error: adminResult.reason?.message },
    customer:
      customerResult.status === 'fulfilled' ? customerResult.value : { sent: false, error: customerResult.reason?.message },
  };
};

module.exports = {
  sendMail,
  sendPasswordResetEmail,
  sendInquiryNotifications,
};
