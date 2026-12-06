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

export const KALLO_APP_STORE_URL = 'https://apps.apple.com/app/id6775761392';

export type LaunchMissionKind = 'log_meals' | 'invite_friends';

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

function luckyNumberBlock(value: number): string {
  return `<p style="margin:8px 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:56px;line-height:1;color:${EMAIL_COLORS.text}">${value}</p>`;
}

function render(
  locale: EmailLocale,
  block: Block,
  url: string,
  extraHtml = ''
): EmailMessage {
  const [first, ...rest] = block.lines;
  const html = renderLayout(
    locale,
    block.heading,
    [
      first ? paragraph(escapeHtml(first)) : '',
      extraHtml,
      ...rest.map((line) => paragraph(escapeHtml(line))),
      button(block.cta, url),
      block.note ? muted(escapeHtml(block.note)) : '',
      fallbackLink(FALLBACK[locale], url),
    ].join('')
  );
  const text = renderText(locale, [
    block.heading,
    '',
    ...block.lines.flatMap((line) => [line, '']),
    url,
    ...(block.note ? ['', block.note] : []),
  ]);
  return { subject: block.subject, html, text };
}

function premiumDays(locale: EmailLocale, days: number): string {
  if (locale === 'vi') return `${days} ngày Premium`;
  return days === 1 ? '1 day of Premium' : `${days} days of Premium`;
}

export function waitlistLaunchEmail(
  locale: EmailLocale,
  input: { trialDays: number }
): EmailMessage {
  const trial =
    input.trialDays > 0
      ? {
          en: `Sign in with this email address and your account starts with ${premiumDays('en', input.trialDays)}.`,
          vi: `Đăng nhập bằng địa chỉ email này, tài khoản của bạn sẽ có sẵn ${premiumDays('vi', input.trialDays)}.`,
        }[locale]
      : null;
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: 'Kallo is out on iOS',
      heading: 'Kallo is out',
      lines: [
        'You asked us to tell you when Kallo opened up. It’s on the App Store now.',
        ...(trial ? [trial] : []),
        'After you sign in we’ll email you a lucky number for our weekly draw. Each week one number wins 30 days of Premium.',
      ],
      cta: 'Get Kallo on the App Store',
      note: 'This is the launch email we promised when you joined the waitlist.',
    },
    vi: {
      subject: 'Kallo đã có trên iOS',
      heading: 'Kallo đã ra mắt',
      lines: [
        'Bạn đã nhờ chúng tôi báo khi Kallo mở cửa. Giờ Kallo đã có trên App Store.',
        ...(trial ? [trial] : []),
        'Sau khi bạn đăng nhập, chúng tôi sẽ gửi email kèm con số may mắn cho đợt bốc thăm hằng tuần. Mỗi tuần, một con số trúng 30 ngày Premium.',
      ],
      cta: 'Tải Kallo trên App Store',
      note: 'Đây là email ra mắt chúng tôi đã hứa khi bạn đăng ký danh sách chờ.',
    },
  };
  return render(locale, block[locale], KALLO_APP_STORE_URL);
}

export function launchWelcomeEmail(
  locale: EmailLocale,
  input: { luckyNumber: number }
): EmailMessage {
  const n = input.luckyNumber;
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: `Your Kallo lucky number is ${n}`,
      heading: 'Welcome to Kallo',
      lines: [
        'Your lucky number for the weekly draw:',
        'Every week we post a winning number on Kallo’s Instagram, Facebook and Threads. If it’s yours, comment it under the post and send us a screenshot in a DM. The winner gets 30 days of Premium.',
        'Your first mission starts today. Log at least 3 meals on 2 different days in the next 7 days and we’ll add 7 days of Premium.',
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
        'Nhiệm vụ đầu tiên bắt đầu từ hôm nay. Ghi ít nhất 3 bữa ăn vào 2 ngày khác nhau trong 7 ngày tới, chúng tôi sẽ tặng thêm 7 ngày Premium.',
      ],
      cta: OPEN_APP.vi,
      note: 'Hãy giữ email này. Con số của bạn dùng cho mọi đợt bốc thăm.',
    },
  };
  return render(
    locale,
    block[locale],
    KALLO_APP_STORE_URL,
    luckyNumberBlock(n)
  );
}

export function launchPrizeEmail(locale: EmailLocale): EmailMessage {
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: 'You won 30 days of Kallo Premium',
      heading: 'You won the draw',
      lines: [
        'Your lucky number came up and we checked your comment. We’ve added 30 days of Premium to your account, after any Premium you already have.',
        'Your missions wait until the prize runs out, then start again from the beginning.',
      ],
      cta: OPEN_APP.en,
    },
    vi: {
      subject: 'Bạn đã trúng 30 ngày Kallo Premium',
      heading: 'Bạn đã trúng thưởng',
      lines: [
        'Con số may mắn của bạn đã trúng và chúng tôi đã xác nhận bình luận của bạn. Tài khoản của bạn được cộng 30 ngày Premium, tính sau thời gian Premium bạn đang có.',
        'Các nhiệm vụ sẽ tạm dừng tới khi hết phần thưởng, rồi bắt đầu lại từ đầu.',
      ],
      cta: OPEN_APP.vi,
    },
  };
  return render(locale, block[locale], KALLO_APP_STORE_URL);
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
          'You logged 3 meals on 2 different days, so we’ve added 7 days of Premium after the Premium you already have.',
          'Next mission: get 2 friends to accept your circle invite in the next 7 days and we’ll add 7 more.',
        ],
        cta: OPEN_APP.en,
      },
      vi: {
        subject: 'Hoàn thành nhiệm vụ: thêm 7 ngày Premium',
        heading: 'Thêm 7 ngày Premium',
        lines: [
          'Bạn đã ghi 3 bữa ăn vào 2 ngày khác nhau, nên chúng tôi cộng 7 ngày Premium sau thời gian Premium bạn đang có.',
          'Nhiệm vụ tiếp theo: mời 2 người bạn chấp nhận lời mời vào Vòng kết nối của bạn trong 7 ngày tới để nhận thêm 7 ngày.',
        ],
        cta: OPEN_APP.vi,
      },
    },
    invite_friends: {
      en: {
        subject: 'Mission done: another 7 days of Premium',
        heading: 'Another 7 days of Premium',
        lines: [
          '2 friends accepted your circle invite, so we’ve added 7 more days of Premium. That was the last mission. Thanks for bringing friends along.',
        ],
        cta: OPEN_APP.en,
      },
      vi: {
        subject: 'Hoàn thành nhiệm vụ: thêm 7 ngày Premium nữa',
        heading: 'Thêm 7 ngày Premium nữa',
        lines: [
          '2 người bạn đã chấp nhận lời mời vào Vòng kết nối của bạn, nên chúng tôi cộng thêm 7 ngày Premium. Đó là nhiệm vụ cuối cùng. Cảm ơn bạn đã rủ bạn bè cùng dùng Kallo.',
        ],
        cta: OPEN_APP.vi,
      },
    },
  };
  return render(locale, block[kind][locale], KALLO_APP_STORE_URL);
}

export function missionReminderEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind
): EmailMessage {
  const goal: Record<LaunchMissionKind, Record<EmailLocale, string>> = {
    log_meals: {
      en: 'Log at least 3 meals on 2 different days before it ends and we’ll add 7 days of Premium.',
      vi: 'Ghi ít nhất 3 bữa ăn vào 2 ngày khác nhau trước khi hết hạn để nhận thêm 7 ngày Premium.',
    },
    invite_friends: {
      en: 'Get 2 friends to accept your circle invite before it ends and we’ll add 7 days of Premium.',
      vi: 'Mời 2 người bạn chấp nhận lời mời vào Vòng kết nối của bạn trước khi hết hạn để nhận thêm 7 ngày Premium.',
    },
  };
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: 'Your Kallo mission ends in 2 days',
      heading: '2 days left on your mission',
      lines: [goal[kind].en],
      cta: OPEN_APP.en,
    },
    vi: {
      subject: 'Nhiệm vụ Kallo của bạn còn 2 ngày',
      heading: 'Nhiệm vụ còn 2 ngày',
      lines: [goal[kind].vi],
      cta: OPEN_APP.vi,
    },
  };
  return render(locale, block[locale], KALLO_APP_STORE_URL);
}
