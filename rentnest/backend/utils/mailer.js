/**
 * Email helper (nodemailer). If SMTP is not configured the email is skipped and logged,
 * so the rest of the app keeps working without any mail setup.
 */
const configured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  // Required lazily so the server still boots if nodemailer was not installed yet.
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT) || 587;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

async function sendMail({ to, subject, text, html }) {
  if (!to) return;
  if (!configured()) {
    console.log(`[mail skipped: SMTP not configured] to=${to} | ${subject}`);
    return;
  }
  try {
    await getTransporter().sendMail({
      from: process.env.MAIL_FROM || `RentNest <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
  } catch (err) {
    console.warn('Email failed:', err.message);
  }
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STATUS_COPY = {
  Confirmed: { subject: 'Your visit is confirmed', lead: 'Good news! Your visit has been confirmed.' },
  Rescheduled: { subject: 'Your visit was rescheduled', lead: 'The visit time has been changed. Please check the new slot below.' },
  Rejected: { subject: 'Your visit request was declined', lead: 'Unfortunately your visit request could not be accepted.' },
};

// Builds the email for a visit decision (Confirmed / Rescheduled / Rejected).
function visitEmail({ name, status, title, date, time, note }) {
  const copy = STATUS_COPY[status];
  if (!copy) return null;
  const clientUrl = (process.env.CLIENT_URL || '').split(',')[0].trim();
  const when = status === 'Rejected' ? '' : `${date} at ${time}`;
  const text = [
    `Hi ${name},`,
    '',
    copy.lead,
    `Property: ${title}`,
    when ? `When: ${when}` : null,
    note ? `Message from the owner/agent: ${note}` : null,
    '',
    clientUrl ? `View your requests: ${clientUrl}/tenant/requests` : null,
    '',
    '— RentNest',
  ]
    .filter((l) => l !== null)
    .join('\n');

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #f4d9d1;border-radius:14px;overflow:hidden">
    <div style="background:linear-gradient(120deg,#dc2626,#ea580c,#db2777);color:#fff;padding:18px 22px;font-size:20px;font-weight:700">RentNest</div>
    <div style="padding:22px;color:#2b1218">
      <p>Hi ${esc(name)},</p>
      <p>${esc(copy.lead)}</p>
      <p><strong>${esc(title)}</strong>${when ? `<br/>🗓 ${esc(when)}` : ''}</p>
      ${note ? `<p style="background:#fff4ef;padding:10px 12px;border-radius:8px">${esc(note)}</p>` : ''}
      ${clientUrl ? `<p><a href="${esc(clientUrl)}/tenant/requests" style="color:#d9143f;font-weight:700">View my requests →</a></p>` : ''}
    </div>
  </div>`;
  return { subject: `${copy.subject} — ${title}`, text, html };
}

module.exports = { sendMail, visitEmail };
