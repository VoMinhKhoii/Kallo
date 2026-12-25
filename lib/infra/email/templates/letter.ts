import type { AppRoute } from '@/lib/app-links/associations';
import type { EmailMessage } from '@/lib/infra/email/send';
import { SITE_URL } from '@/lib/seo/site';
import {
  button,
  type EmailLocale,
  escapeHtml,
  fallbackLink,
  muted,
  numericBlock,
  paragraph,
  renderLayout,
  renderText,
} from './layout';
import { type TemplateRef, withTemplate } from './ref';

const appLink = (locale: EmailLocale, route: AppRoute) =>
  `${SITE_URL}/${locale}/${route}`;

export interface Block {
  subject: string;
  lead?: string[];
  number?: { label: string; value: string };
  lines: (string | string[])[];
  note?: string;
  cta: string;
  closing: string;
}

const FALLBACK: Record<EmailLocale, string> = {
  en: 'Button not working? Paste this into your browser:',
  vi: 'Nút không hoạt động? Dán liên kết này vào trình duyệt:',
};

const SIGNATURE: Record<EmailLocale, [string, string]> = {
  en: ['Warmly,', 'The Kallo team'],
  vi: ['Thân mến,', 'Đội ngũ Kallo'],
};

const BOLD = /\*\*(.+?)\*\*/g;
const LINK = /\[([^\]]+)\]\((https:[^)\s]+)\)/g;

function richHtml(line: string): string {
  return escapeHtml(line)
    .replace(BOLD, '<strong>$1</strong>')
    .replace(
      LINK,
      '<a href="$2" style="color:inherit;text-decoration:underline">$1</a>'
    );
}

function richText(line: string): string {
  return line.replace(BOLD, '$1').replace(LINK, '$1 ($2)');
}

export function renderLetter(
  ref: TemplateRef,
  block: Block,
  salutation: string,
  route: AppRoute
): EmailMessage {
  const { locale } = ref;
  const url = appLink(locale, route);
  const lead = block.lead ?? [];
  const { number } = block;
  const signature = SIGNATURE[locale];
  const html = renderLayout(
    locale,
    '',
    [
      paragraph(escapeHtml(salutation)),
      ...lead.map((line) => paragraph(richHtml(line))),
      number ? numericBlock(number.label, number.value, 'draw') : '',
      ...block.lines.map((line) =>
        typeof line === 'string'
          ? paragraph(richHtml(line))
          : `<ol style="margin:0 0 16px;padding-left:24px">${line.map((step) => `<li style="margin:0 0 8px;padding-left:4px">${richHtml(step)}</li>`).join('')}</ol>`
      ),
      block.note ? muted(richHtml(block.note)) : '',
      button(block.cta, url),
      paragraph(richHtml(block.closing)),
      `<p style="margin:0 0 24px">${signature.map(escapeHtml).join('<br>')}</p>`,
      fallbackLink(FALLBACK[locale], url),
    ].join('')
  );
  const text = renderText(locale, [
    salutation,
    '',
    ...[
      ...lead,
      ...(number ? [`${number.label}\n${number.value}`] : []),
      ...block.lines,
      ...(block.note ? [block.note] : []),
    ].flatMap((line) => [
      typeof line === 'string'
        ? richText(line)
        : line.map((step, i) => `${i + 1}. ${richText(step)}`).join('\n'),
      '',
    ]),
    block.cta,
    url,
    '',
    richText(block.closing),
    '',
    ...signature,
  ]);
  return withTemplate(
    { subject: block.subject, html, text },
    { ...ref, vars: { ...ref.vars, greeting: salutation } }
  );
}
