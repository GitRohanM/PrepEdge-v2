import { escapeHtml } from '../escape-html';

const ink = '#06122f';
const copy = '#46547a';
const room = '#0a3fb0';
const blue = '#0b4cc4';
const voice = '#ffbe0a';
const tint = '#e6eeff';
const rule = '#d3dcf0';
const font = 'Arial, Helvetica, sans-serif';
const table = 'role="presentation" cellspacing="0" cellpadding="0" border="0"';

// The voice bars are table cells, not a picture, so they show even when an inbox blocks images.
const bars = [12, 26, 18, 40, 54, 30, 44, 22, 34, 14];
const voiceBars = `<table ${table}><tr>${bars.map(height => `<td valign="middle" style="padding-right:5px"><table ${table}><tr><td width="7" height="${height}" bgcolor="${voice}" style="width:7px;height:${height}px;border-radius:2px;font-size:0;line-height:0">&nbsp;</td></tr></table></td>`).join('')}</tr></table>`;

function detailTable(rows) {
  if (!rows.length) return '';
  return `<table ${table} width="100%" style="margin:22px 0 0">
    ${rows.map(([label, value]) => `<tr>
      <td valign="top" width="30%" style="padding:11px 12px 11px 0;border-top:1px solid ${rule};font:16px/23px ${font};color:${copy}">${escapeHtml(label)}</td>
      <td valign="top" style="padding:11px 0;border-top:1px solid ${rule};font:bold 16px/23px ${font};color:${ink};overflow-wrap:anywhere">${escapeHtml(value)}</td>
    </tr>`).join('')}
  </table>`;
}

/**
 * Builds the HTML and plain text versions of one email. Inline styles and tables
 * keep it readable in inboxes that ignore modern CSS. Every value is escaped here.
 */
export function renderEmail({ subject, preview, heading, greeting, message, details = [], quote, action, url, expiry, note }) {
  const text = [
    greeting, message, ...details.map(([label, value]) => label + ': ' + value), quote,
    expiry && 'This link works for ' + expiry + '.', note, action && action + ': ' + url,
  ].filter(Boolean).join('\n\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light">
<title>${escapeHtml(subject)}</title>
<style>
@media only screen and (max-width:480px) {
  .frame { padding:0 !important }
  .hero { padding:26px 22px 28px !important }
  .headline { font-size:32px !important; line-height:35px !important }
  .content { padding:26px 22px 30px !important }
  .button { display:block !important; text-align:center !important }
}
</style></head>
<body style="margin:0;background:${tint};color:${ink};font-family:${font}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(preview)}</div>
<table ${table} width="100%" bgcolor="${tint}">
<tr><td class="frame" align="center" style="padding:32px 18px">
  <!--[if mso]><table role="presentation" width="580" align="center"><tr><td><![endif]-->
  <table ${table} width="100%" style="max-width:580px;table-layout:fixed">
    <tr><td class="hero" bgcolor="${room}" style="padding:32px 38px 36px;background:${room};border-radius:6px 6px 0 0">
      <p style="margin:0 0 26px;font:bold 22px/26px ${font};color:#ffffff">PrepEdge</p>
      ${voiceBars}
      <h1 class="headline" style="margin:24px 0 0;font:bold 40px/43px 'Arial Black', ${font};letter-spacing:-1.2px;color:#ffffff">${escapeHtml(heading)}</h1>
    </td></tr>
    <tr><td class="content" bgcolor="#ffffff" style="padding:32px 38px 36px;background:#ffffff;border-radius:0 0 6px 6px;overflow-wrap:anywhere">
      ${greeting ? `<p style="margin:0 0 10px;font:bold 17px/26px ${font};color:${ink}">${escapeHtml(greeting)}</p>` : ''}
      <p style="margin:0;font:17px/26px ${font};color:${ink}">${escapeHtml(message)}</p>
      ${detailTable(details)}
      ${quote ? `<p style="margin:22px 0 0;padding:16px 18px;border-radius:6px;background:${tint};font:16px/25px ${font};color:${ink};white-space:pre-wrap">${escapeHtml(quote)}</p>` : ''}
      ${action ? `<div style="margin:26px 0 0"><a class="button" href="${escapeHtml(url)}" style="display:inline-block;padding:15px 26px;border-radius:6px;background:${blue};font:bold 17px/20px ${font};color:#ffffff;text-decoration:none;mso-padding-alt:15px 26px">${escapeHtml(action)}</a></div>` : ''}
      ${expiry ? `<p style="margin:20px 0 0;font:16px/24px ${font};color:${ink}">This link works for <strong>${escapeHtml(expiry)}</strong>.</p>` : ''}
      ${note ? `<p style="margin:22px 0 0;padding:16px 0 0;border-top:1px solid ${rule};font:15px/23px ${font};color:${copy}">${escapeHtml(note)}</p>` : ''}
    </td></tr>
    <tr><td align="center" style="padding:20px 0;font:14px/20px ${font};color:${copy}">© ${new Date().getFullYear()} PrepEdge</td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  return { html, text };
}
