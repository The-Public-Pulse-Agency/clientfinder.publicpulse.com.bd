import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';

const ses = new SESClient({ region: process.env.SES_REGION || 'ap-southeast-1' });

const FROM_NAME  = process.env.SES_FROM_NAME  || 'ClientFinderBD';
const FROM_EMAIL = process.env.SES_FROM_EMAIL || 'info@clientfinder.publicpulse.com.bd';
const REPLY_TO   = process.env.SES_REPLY_TO   || 'info@publicpulse.com.bd';

async function send({ to, subject, html, text }) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[email DEV] To: ${to} | Subject: ${subject}`);
    console.log(text || html.slice(0, 500));
    return;
  }
  await ses.send(new SendEmailCommand({
    Source: `${FROM_NAME} <${FROM_EMAIL}>`,
    Destination: { ToAddresses: [to] },
    ReplyToAddresses: [REPLY_TO],
    Message: {
      Subject: { Data: subject, Charset: 'UTF-8' },
      Body: {
        Html: { Data: html, Charset: 'UTF-8' },
        Text: { Data: text || html.replace(/<[^>]+>/g, ''), Charset: 'UTF-8' },
      },
    },
  }));
}

export async function sendDeliveryEmail({ to, name, packageName, txnId, downloads }) {
  const dashboardUrl = (process.env.SITE_URL || 'https://clientfinder.publicpulse.com.bd') + '/dashboard';
  const links = downloads.map(d =>
    `<li style="margin-bottom:8px;"><a href="${d.url}" style="color:#D32F2F;font-weight:600;">${d.folder}.csv</a></li>`
  ).join('');

  const html = `
  <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1E293B;">
    <div style="background:#D32F2F;color:white;padding:18px 22px;border-radius:12px 12px 0 0;">
      <h2 style="margin:0;font-size:20px;">প্রিয় ${escapeHtml(name)},</h2>
    </div>
    <div style="background:white;border:1px solid #E2E8F0;border-top:none;padding:24px;border-radius:0 0 12px 12px;">
      <p>আপনার <strong>${escapeHtml(packageName)}</strong> ready! নিচের link এ click করে এখনই download করুন এবং file টি save করে রাখুন।</p>
      <ul style="padding-left:20px;line-height:1.8;">${links}</ul>
      <p style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.6;margin-top:18px;">
        💡 <strong>Lifetime access:</strong> যেকোনো সময় <a href="${dashboardUrl}" style="color:#D32F2F;font-weight:600;">আপনার dashboard</a> থেকে fresh download link নিতে পারবেন। ইমেইলের link কয়েক দিনের জন্য valid।
      </p>
      <p style="font-size:12px;color:#64748B;margin-top:24px;border-top:1px solid #E2E8F0;padding-top:16px;">
        Transaction: <code>${escapeHtml(txnId)}</code><br/>
        সাহায্যের জন্য এই ইমেইলের reply করুন।
      </p>
    </div>
    <div style="text-align:center;font-size:11px;color:#94A3B8;margin-top:16px;">
      © ClientFinderBD · A Public Pulse Agency product
    </div>
  </div>`;

  return send({
    to,
    subject: `[ClientFinderBD] আপনার ${packageName} ready! 🎉`,
    html,
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
