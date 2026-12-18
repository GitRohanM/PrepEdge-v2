import { escapeHtml } from './escape-html';

const ink = '#18151c';
const copy = '#4a445b';
const grape = '#6731c7';
const font = "Arial, Helvetica, sans-serif";
const table = 'role="presentation" cellspacing="0" cellpadding="0" border="0"';
const paragraph = `font:16px/25px ${font};color:${copy}`;

// Pin the public artwork so previews and local emails work without a deployment.
const coachUrl = 'https://raw.githubusercontent.com/GitRohanM/PrepEdge-v2/09bc4fad930859a57b430535b5b77926cbba1a48/public/landing/interview-coach.webp';

function detailTable(rows) {
  if (!rows.length) return '';
  return `<table ${table} width="100%" style="margin:18px 0 0;background:#fffcf6;border:1px solid #ddd9d3;border-radius:12px">
    ${rows.map(([label, value]) => `<tr>
      <td valign="top" width="30%" style="padding:10px 12px;font:14px/21px ${font};color:${copy}">${escapeHtml(label)}</td>
      <td style="padding:10px 12px;font:bold 14px/21px ${font};color:${ink};overflow-wrap:anywhere">${escapeHtml(value)}</td>
    </tr>`).join('')}
  </table>`;
}

// Use inline styles and table layout so the message also works without media queries.
export function renderEmail({ subject, preview, category, heading, accent, name, message, details = [], action, url, expiry, note }) {
  const greeting = name ? `Hi ${name},` : 'Hi there,';
  const text = [
    greeting, message, ...details.map(([key, value]) => key + ' — ' + value),
    expiry && 'This link expires in ' + expiry + '.', note, action + ' — ' + url,
  ].filter(Boolean).join('\n\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}</title>
<style>
@media only screen and (max-width:480px) {
  .frame { padding:22px 14px !important }
  .hero { padding:24px 18px !important }
  .headline { font-size:28px !important; line-height:30px !important; letter-spacing:-1px !important }
  .art { width:96px !important }
  .content { padding:24px 20px !important }
  .button { display:block !important; text-align:center !important; padding:14px 8px !important }
}
</style></head>
<body style="margin:0;background:#fffcf6;color:${ink};font-family:${font}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(preview)}</div>
<table ${table} width="100%" bgcolor="#fffcf6">
<tr><td class="frame" align="center" style="padding:34px 18px">
  <!--[if mso]><table role="presentation" width="560" align="center"><tr><td><![endif]-->
  <table ${table} width="100%" style="max-width:560px">
    <tr><td align="center" style="padding-bottom:22px">
      <span style="font:bold 26px/32px ${font};letter-spacing:-1.4px;color:${ink}">Prep<span style="color:${grape}">Edge</span></span>
    </td></tr>
    <tr><td style="border:2px solid ${ink};border-radius:22px;background:#ffffff;box-shadow:4px 4px 0 ${ink}">
      <table ${table} width="100%" style="table-layout:fixed">
        <tr><td class="hero" bgcolor="#efe6ff" style="border-radius:20px 20px 0 0;border-bottom:2px solid ${ink};padding:24px 30px 24px 34px">
          <table ${table} width="100%"><tr>
            <td valign="middle" style="padding-right:6px">
              <span style="font:bold 11px/17px ${font};letter-spacing:1.3px;text-transform:uppercase;color:${grape}">${escapeHtml(category)}</span>
              <h1 class="headline" style="font:bold 38px/40px ${font};letter-spacing:-1.7px;color:${ink};margin:10px 0 0">${escapeHtml(heading)}<br><span style="color:${grape}">${escapeHtml(accent)}</span></h1>
            </td>
            <td class="art" width="162" valign="middle"><img src="${coachUrl}" alt="" width="162" class="art" style="display:block;width:100%;max-width:162px;height:auto"></td>
          </tr></table>
        </td></tr>
        <tr><td class="content" style="padding:28px 34px 30px;overflow-wrap:anywhere">
          <p style="font:bold 17px/25px ${font};color:${ink};margin:0 0 8px">${escapeHtml(greeting)}</p>
          <p style="${paragraph};margin:0">${escapeHtml(message)}</p>
          ${detailTable(details)}
          <div style="margin:22px 0 4px">
            <a class="button" href="${escapeHtml(url)}" style="display:inline-block;background:${grape};color:#ffffff;font:bold 16px/20px ${font};text-decoration:none;border:2px solid ${ink};border-radius:12px;box-shadow:3px 3px 0 ${ink};padding:14px 22px;mso-padding-alt:14px 22px">${escapeHtml(action)} &nbsp;→</a>
          </div>
          ${expiry ? `<p style="margin:18px 0 0;font:14px/24px ${font};color:${copy}">This link expires in <strong style="background:#ffdc73;color:${ink};padding:3px 7px;border-radius:6px">${escapeHtml(expiry)}</strong></p>` : ''}
          ${note ? `<p style="border-top:1px solid #ddd9d3;padding-top:16px;margin:20px 0 0;font:14px/21px ${font};color:${copy}">${escapeHtml(note)}</p>` : ''}
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:24px 0 0;font:13px/20px ${font};color:${copy}">© ${new Date().getFullYear()} PrepEdge</td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  return { html, text };
}
