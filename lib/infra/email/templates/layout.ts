import { SITE_URL } from '@/lib/seo/site';

export type EmailLocale = 'en' | 'vi';

const font = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const table = 'role="presentation" border="0" cellpadding="0" cellspacing="0"';
const support = 'support@kallo.fit';
const contact = {
  en: 'For support or feedback, email',
  vi: 'Để được hỗ trợ hoặc gửi góp ý, vui lòng liên hệ',
};
const numberFont = `<!--[if !mso]><!--><style>@font-face{font-family:Lora;font-weight:400;font-style:normal;font-display:swap;src:url('https://fonts.gstatic.com/s/lora/v37/0QI6MX1D_JOuGQbT0gvTJPa787weuyJG.ttf') format('truetype')}</style><!--<![endif]-->`;
const styles = `:root{color-scheme:light dark;supported-color-schemes:light dark}
@media screen and (max-width:560px){
  .copy{padding-left:20px!important;padding-right:20px!important}
}
u + .kallo-mail .k-logo-light{display:none!important}
u + .kallo-mail .k-logo-dark{display:block!important;max-height:none!important;overflow:visible!important;mix-blend-mode:difference}
@media (prefers-color-scheme:dark){
  .k-logo-light{display:none!important}
  .k-logo-dark{display:block!important;max-height:none!important;overflow:visible!important}
  .copy{background-color:#2c2416!important;color:#fefbf6!important}
  .copy strong,.number,.fallback{color:#fefbf6!important}
  .cta{background-color:#fefbf6!important}
  .cta a{color:#2c2416!important}
  .note,.note a{color:#aaa9a3!important}
}`;

export function greeting(
  locale: EmailLocale,
  displayName?: string | null
): string {
  const clean = displayName?.trim().replace(/\s+/g, ' ') ?? '';
  const name = clean.includes('@') ? '' : clean;
  return locale === 'vi'
    ? `Chào ${name || 'bạn'},`
    : name
      ? `Hi ${name},`
      : 'Hi,';
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function button(label: string, url: string): string {
  return `<table ${table} width="100%"><tr><td align="center" style="padding:8px 0 26px">
<table ${table}><tr><td class="cta" style="background-color:#695e4e;border-radius:30px">
<a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 26px;font:600 16px/22px ${font};text-decoration:none;color:#ffffff">${escapeHtml(label)}</a>
</td></tr></table></td></tr></table>`;
}

export function numericBlock(
  label: string,
  value: string,
  kind: 'code' | 'draw'
): string {
  const size =
    kind === 'code'
      ? 'font-size:36px;line-height:44px;letter-spacing:2px'
      : 'font-size:56px;line-height:60px';
  return `<p style="margin:28px 0 16px;text-align:center">${escapeHtml(label)}<br>
<span class="number" style="display:inline-block;margin-top:4px;font-family:Lora,Baskerville,'Times New Roman',Times,serif;font-variant-numeric:lining-nums tabular-nums;${size};font-weight:400">${escapeHtml(value)}</span></p>`;
}

export function muted(text: string): string {
  return `<p style="margin:0 0 12px;font-size:14px;line-height:22px">${text}</p>`;
}

export function fallbackLink(label: string, url: string): string {
  return muted(
    `${escapeHtml(label)}<br><a class="fallback" href="${escapeHtml(url)}" style="color:#141413;word-break:break-all">${escapeHtml(url)}</a>`
  );
}

export function paragraph(text: string): string {
  return `<p style="margin:0 0 16px">${text}</p>`;
}

export function renderLayout(
  locale: EmailLocale,
  heading: string,
  body: string
): string {
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
${body.includes('class="number"') ? numberFont : ''}
<style>${styles}</style></head>
<body class="kallo-mail" style="margin:0;padding:0;-webkit-text-size-adjust:100%">
<table ${table} width="100%"><tr><td align="center">
<table ${table} class="message" width="100%" style="width:100%;max-width:740px">
<tr><td class="copy" align="left" style="padding:34px 44px 30px;border-radius:18px;background-color:#f0eae0;font-family:${font};font-size:16px;line-height:26px;color:#141413;overflow-wrap:anywhere">
<div style="margin:0 0 24px"><img class="k-logo-light" src="${SITE_URL}/email/kallo-wordmark-ink.png" alt="" width="96" height="37" style="display:block;width:96px;height:auto;margin:0;border:0"><!--[if !mso]><!--><img class="k-logo-dark" src="${SITE_URL}/email/kallo-wordmark-white.png" alt="" width="96" height="36" style="display:none;max-height:0;overflow:hidden;width:96px;height:auto;margin:0;border:0"><!--<![endif]--></div>
${heading ? `<h1 style="margin:0 0 16px;font-size:20px;line-height:26px">${escapeHtml(heading)}</h1>` : ''}${body}
</td></tr>
<tr><td class="note" align="center" style="padding:22px 16px;font:14px/22px ${font};color:#63625c">
<p style="margin:0 0 4px">${contact[locale]} <a href="mailto:${support}" style="color:#63625c;text-decoration:underline">${support}</a>.</p>
<a href="${SITE_URL}" style="color:#63625c">kallo.fit</a>
</td></tr></table></td></tr></table>
</body></html>`;
}

export function renderText(locale: EmailLocale, lines: string[]): string {
  return [...lines, '', '—', `${contact[locale]} ${support}.`, SITE_URL].join(
    '\n'
  );
}
