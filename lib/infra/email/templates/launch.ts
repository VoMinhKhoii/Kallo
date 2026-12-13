import type { LaunchMissionKind } from '@/lib/domain/launch/mission-kind';
import type { EmailMessage } from '@/lib/infra/email/send';
import {
  button,
  EMAIL_COLORS,
  type EmailLocale,
  escapeHtml,
  fallbackLink,
  muted,
  paragraph,
  renderLayout,
  renderText,
} from './layout';
import { type TemplateRef, withTemplate } from './ref';

export const KALLO_APP_STORE_URL = 'https://apps.apple.com/app/id6775761392';

interface Block {
  heading: string;
  subject: string;
  lines: string[];
  cta: string;
  note?: string;
}

const OPEN_APP: Record<EmailLocale, string> = {
  en: 'Open Kallo',
  vi: 'Mở Kallo',
};

const FALLBACK: Record<EmailLocale, string> = {
  en: 'Button not working? Paste this into your browser:',
  vi: 'Nút không hoạt động? Dán liên kết này vào trình duyệt:',
};

function luckyNumberBlock(value: number | string): string {
  return `<p style="margin:8px 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:56px;line-height:1;color:${EMAIL_COLORS.text}">${escapeHtml(String(value))}</p>`;
}

function render(
  ref: TemplateRef,
  block: Block,
  url: string,
  highlight?: { html: string; text: string }
): EmailMessage {
  const locale = ref.locale;
  const [first, ...rest] = block.lines;
  const html = renderLayout(
    locale,
    block.heading,
    [
      first ? paragraph(escapeHtml(first)) : '',
      highlight?.html ?? '',
      ...rest.map((line) => paragraph(escapeHtml(line))),
      button(block.cta, url),
      block.note ? muted(escapeHtml(block.note)) : '',
      fallbackLink(FALLBACK[locale], url),
    ].join('')
  );
  const text = renderText(locale, [
    block.heading,
    '',
    ...(first ? [first, ''] : []),
    ...(highlight ? [highlight.text, ''] : []),
    ...rest.flatMap((line) => [line, '']),
    url,
    ...(block.note ? ['', block.note] : []),
  ]);
  return withTemplate({ subject: block.subject, html, text }, ref);
}

export function launchWelcomeEmail(
  locale: EmailLocale,
  input: {
    luckyNumber: number | string;
    deadline?: string | null;
    missionDetails?: string;
  }
): EmailMessage {
  const n = input.luckyNumber;
  const details =
    input.missionDetails ??
    (input.deadline
      ? {
          en: `During Kallo’s first 14 days, complete either mission or both in any order. Log at least 3 meals each day on 2 different days, or have 2 friends accept your Circle invites. Each mission earns 7 days of Premium. Both end at ${input.deadline}.`,
          vi: `Trong 14 ngày đầu ra mắt Kallo, bạn có thể làm một hoặc cả hai nhiệm vụ theo thứ tự bất kỳ. Ghi ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau hoặc mời 2 người bạn chấp nhận lời mời vào Vòng kết nối. Mỗi nhiệm vụ hoàn thành mang lại 7 ngày Premium. Cả hai cùng kết thúc vào ${input.deadline}.`,
        }[locale]
      : '');
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: `Your Kallo lucky number is ${n}`,
      heading: 'Welcome to Kallo',
      lines: [
        'Your lucky number for the weekly draw:',
        'Every week we post a winning number on Kallo’s Instagram, Facebook and Threads. If it’s yours, comment it under the post and send us a screenshot in a DM. The winner gets 30 days of Premium.',
        ...(details ? [details] : []),
      ],
      cta: OPEN_APP.en,
      note: 'Keep this email. Your number stays the same for every draw.',
    },
    vi: {
      subject: `Con số may mắn Kallo của bạn là ${n}`,
      heading: 'Chào mừng bạn đến với Kallo',
      lines: [
        'Con số may mắn của bạn cho đợt bốc thăm hằng tuần:',
        'Mỗi tuần, chúng tôi đăng một con số trúng thưởng trên Instagram, Facebook và Threads của Kallo. Nếu đó là số của bạn, hãy bình luận con số dưới bài đăng và nhắn tin cho chúng tôi kèm ảnh chụp màn hình. Người thắng nhận 30 ngày Premium.',
        ...(details ? [details] : []),
      ],
      cta: OPEN_APP.vi,
      note: 'Hãy giữ email này. Con số của bạn dùng cho mọi đợt bốc thăm.',
    },
  };
  return render(
    {
      key: 'launch_welcome',
      locale,
      vars: { lucky_number: String(n), mission_details: details },
    },
    block[locale],
    KALLO_APP_STORE_URL,
    { html: luckyNumberBlock(n), text: String(n) }
  );
}

export function launchPrizeEmail(locale: EmailLocale): EmailMessage {
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: 'You won 30 days of Kallo Premium',
      heading: 'You won the draw',
      lines: [
        'Your lucky number came up and we checked your comment. We’ve added 30 days of Premium to your account, after any Premium you already have.',
      ],
      cta: OPEN_APP.en,
    },
    vi: {
      subject: 'Bạn đã trúng 30 ngày Kallo Premium',
      heading: 'Bạn đã trúng thưởng',
      lines: [
        'Con số may mắn của bạn đã trúng và chúng tôi đã xác nhận bình luận của bạn. Tài khoản của bạn được cộng 30 ngày Premium, tính sau thời gian Premium bạn đang có.',
      ],
      cta: OPEN_APP.vi,
    },
  };
  return render(
    { key: 'launch_prize', locale, vars: {} },
    block[locale],
    KALLO_APP_STORE_URL
  );
}

export function missionCompleteEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind
): EmailMessage {
  const block: Record<LaunchMissionKind, Record<EmailLocale, Block>> = {
    log_meals: {
      en: {
        subject: 'Mission done: 7 more days of Premium',
        heading: '7 more days of Premium',
        lines: [
          'You logged at least 3 meals on each of 2 different days. We’ve added 7 days of Premium to your account.',
        ],
        cta: OPEN_APP.en,
      },
      vi: {
        subject: 'Hoàn thành nhiệm vụ: thêm 7 ngày Premium',
        heading: 'Thêm 7 ngày Premium',
        lines: [
          'Bạn đã ghi ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau. Chúng tôi đã cộng 7 ngày Premium vào tài khoản của bạn.',
        ],
        cta: OPEN_APP.vi,
      },
    },
    invite_friends: {
      en: {
        subject: 'Your Circle invites earned you 7 days of Premium',
        heading: 'You earned 7 days of Premium',
        lines: [
          'Two friends accepted your Circle invites. We’ve added 7 days of Premium to your account. Thanks for bringing friends along.',
        ],
        cta: OPEN_APP.en,
      },
      vi: {
        subject: 'Bạn nhận được 7 ngày Premium nhờ mời bạn bè',
        heading: 'Bạn đã nhận 7 ngày Premium',
        lines: [
          'Hai người bạn đã chấp nhận lời mời vào Vòng kết nối của bạn. Chúng tôi đã cộng 7 ngày Premium vào tài khoản của bạn. Cảm ơn bạn đã rủ bạn bè cùng dùng Kallo.',
        ],
        cta: OPEN_APP.vi,
      },
    },
  };
  return render(
    { key: `mission_complete_${kind}`, locale, vars: {} },
    block[kind][locale],
    KALLO_APP_STORE_URL
  );
}

export function missionReminderEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind,
  deadline: string
): EmailMessage {
  const goal: Record<LaunchMissionKind, Record<EmailLocale, string>> = {
    log_meals: {
      en: 'Log at least 3 meals on each of 2 different days to earn 7 days of Premium.',
      vi: 'Ghi ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau để nhận thêm 7 ngày Premium.',
    },
    invite_friends: {
      en: 'Get 2 friends to accept your circle invite before it ends and we’ll add 7 days of Premium.',
      vi: 'Mời 2 người bạn chấp nhận lời mời vào Vòng kết nối của bạn trước khi hết hạn để nhận thêm 7 ngày Premium.',
    },
  };
  const block: Record<EmailLocale, Block> = {
    en: {
      subject:
        kind === 'log_meals'
          ? 'Your meal mission ends soon'
          : 'Your Circle invite mission ends soon',
      heading: 'Your mission ends soon',
      lines: [goal[kind].en, `Finish before ${deadline}.`],
      cta: OPEN_APP.en,
    },
    vi: {
      subject:
        kind === 'log_meals'
          ? 'Nhiệm vụ ghi bữa ăn sắp kết thúc'
          : 'Nhiệm vụ mời bạn bè sắp kết thúc',
      heading: 'Nhiệm vụ sắp kết thúc',
      lines: [goal[kind].vi, `Hoàn thành trước ${deadline}.`],
      cta: OPEN_APP.vi,
    },
  };
  return render(
    { key: `mission_reminder_${kind}`, locale, vars: { deadline } },
    block[locale],
    KALLO_APP_STORE_URL
  );
}
