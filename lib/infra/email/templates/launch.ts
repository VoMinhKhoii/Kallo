import type { LaunchMissionKind } from '@/lib/domain/launch/mission-kind';
import type { EmailMessage } from '@/lib/infra/email/send';
import { SITE_URL } from '@/lib/seo/site';
import {
  button,
  type EmailLocale,
  escapeHtml,
  fallbackLink,
  greeting,
  numericBlock,
  paragraph,
  renderLayout,
  renderText,
} from './layout';
import { type TemplateRef, withTemplate } from './ref';

type AppRoute = 'logging' | 'circle' | 'dashboard';

const appLink = (locale: EmailLocale, route: AppRoute) =>
  `${SITE_URL}/${locale}/${route}`;

interface Block {
  heading: string;
  subject: string;
  lines: string[];
  cta: string;
  route: AppRoute;
  intro?: string;
  note?: string;
  closing?: string;
}

const OPEN_APP: Record<EmailLocale, string> = {
  en: 'Open Kallo',
  vi: 'Mở Kallo',
};

const OPEN_CIRCLE: Record<EmailLocale, string> = {
  en: 'Open your Circle',
  vi: 'Mở Vòng kết nối',
};

const LOG_MEAL_NOW: Record<EmailLocale, string> = {
  en: 'Log a meal now',
  vi: 'Ghi bữa ăn ngay',
};

const FALLBACK: Record<EmailLocale, string> = {
  en: 'Button not working? Paste this into your browser:',
  vi: 'Nút không hoạt động? Dán liên kết này vào trình duyệt:',
};

function render(
  ref: TemplateRef,
  block: Block,
  salutation: string
): EmailMessage {
  const { locale } = ref;
  const url = appLink(locale, block.route);
  const number = ref.vars.lucky_number;
  const note = block.note;
  const html = renderLayout(
    locale,
    number ? '' : block.heading,
    [
      paragraph(escapeHtml(salutation)),
      block.intro ? paragraph(escapeHtml(block.intro)) : '',
      ...(number
        ? [
            numericBlock(block.heading, number, 'draw'),
            note
              ? `<p style="margin:0 0 24px;text-align:center;font-size:14px;line-height:22px">${escapeHtml(note)}</p>`
              : '',
          ]
        : []),
      ...block.lines.map((line) => paragraph(escapeHtml(line))),
      button(block.cta, url),
      block.closing
        ? paragraph(escapeHtml(block.closing))
        : fallbackLink(FALLBACK[locale], url),
    ].join('')
  );
  const text = renderText(locale, [
    ...(!number ? [block.heading, ''] : []),
    salutation,
    '',
    ...(block.intro ? [block.intro, ''] : []),
    ...(number ? [block.heading, number, '', ...(note ? [note, ''] : [])] : []),
    ...block.lines.flatMap((line) => [line, '']),
    block.cta,
    url,
    ...(block.closing ? ['', block.closing] : []),
  ]);
  return withTemplate(
    { subject: block.subject, html, text },
    {
      ...ref,
      vars: { ...ref.vars, greeting: salutation },
    }
  );
}

export function launchWelcomeEmail(
  locale: EmailLocale,
  input: {
    luckyNumber: number | string;
    greeting?: string;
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
      heading: 'Your lucky number',
      intro:
        'Thank you so much for being one of the very first people to try Kallo. As a small team building this from scratch, having you give Kallo a chance genuinely means the world to us.',
      closing:
        'Thank you again for trusting us early on. We hope Kallo will be the companion that helps you reach your goals. Let’s do this together! 💪',
      lines: [
        'Every week we post a winning number on Kallo’s Instagram, Facebook and Threads. If it’s yours, comment it under the post and send us a screenshot in a DM. The winner gets 30 days of Premium.',
        ...(details ? [details] : []),
      ],
      cta: 'Log your first meal',
      route: 'logging',
      note: 'Each account has one lucky number. Save this email for future draws.',
    },
    vi: {
      subject: `Con số may mắn Kallo của bạn là ${n}`,
      heading: 'Số may mắn của bạn là',
      intro:
        'Cảm ơn bạn thật nhiều vì đã tin tưởng đồng hành cùng tụi mình và trở thành một trong những người đầu tiên trải nghiệm Kallo.',
      closing:
        'Một lần nữa cảm ơn bạn vì đã ở đây cùng Kallo ngay từ những bước đầu tiên. Hy vọng Kallo sẽ là người bạn đồng hành giúp bạn đạt được mục tiêu của mình. Cùng cố lên nhé! 💪',
      lines: [
        'Mỗi tuần, chúng tôi đăng một con số trúng thưởng trên Instagram, Facebook và Threads của Kallo. Nếu đó là số của bạn, hãy bình luận con số dưới bài đăng và nhắn tin cho chúng tôi kèm ảnh chụp màn hình. Người thắng nhận 30 ngày Premium.',
        ...(details ? [details] : []),
      ],
      cta: 'Ghi lại bữa ăn đầu tiên',
      route: 'logging',
      note: 'Mỗi tài khoản chỉ có một số may mắn. Hãy lưu email này để tra cứu khi cần.',
    },
  };
  return render(
    {
      key: 'launch_welcome',
      locale,
      vars: { lucky_number: String(n), mission_details: details },
    },
    block[locale],
    input.greeting ?? greeting(locale)
  );
}

export function launchPrizeEmail(
  locale: EmailLocale,
  salutation = greeting(locale)
): EmailMessage {
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: 'You won 30 days of Kallo Premium',
      heading: 'You won the draw',
      lines: [
        'Your lucky number came up and we checked your comment. We’ve added 30 days of Premium to your account, after any Premium you already have.',
      ],
      cta: OPEN_APP.en,
      route: 'dashboard',
    },
    vi: {
      subject: 'Bạn đã trúng 30 ngày Kallo Premium',
      heading: 'Bạn đã trúng thưởng',
      lines: [
        'Con số may mắn của bạn đã trúng và chúng tôi đã xác nhận bình luận của bạn. Tài khoản của bạn được cộng 30 ngày Premium, tính sau thời gian Premium bạn đang có.',
      ],
      cta: OPEN_APP.vi,
      route: 'dashboard',
    },
  };
  return render(
    { key: 'launch_prize', locale, vars: {} },
    block[locale],
    salutation
  );
}

export function missionCompleteEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind,
  salutation = greeting(locale)
): EmailMessage {
  const block: Record<LaunchMissionKind, Record<EmailLocale, Block>> = {
    log_meals: {
      en: {
        subject: 'Mission done: 7 more days of Premium',
        heading: '7 more days of Premium',
        lines: [
          'You logged at least 3 meals on each of 2 different days. We’ve added 7 days of Premium to your account.',
        ],
        cta: OPEN_CIRCLE.en,
        route: 'circle',
      },
      vi: {
        subject: 'Hoàn thành nhiệm vụ: thêm 7 ngày Premium',
        heading: 'Thêm 7 ngày Premium',
        lines: [
          'Bạn đã ghi ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau. Chúng tôi đã cộng 7 ngày Premium vào tài khoản của bạn.',
        ],
        cta: OPEN_CIRCLE.vi,
        route: 'circle',
      },
    },
    invite_friends: {
      en: {
        subject: 'Your Circle invites earned you 7 days of Premium',
        heading: 'You earned 7 days of Premium',
        lines: [
          'Two friends accepted your Circle invites. We’ve added 7 days of Premium to your account. Thanks for bringing friends along.',
        ],
        cta: OPEN_CIRCLE.en,
        route: 'circle',
      },
      vi: {
        subject: 'Bạn nhận được 7 ngày Premium nhờ mời bạn bè',
        heading: 'Bạn đã nhận 7 ngày Premium',
        lines: [
          'Hai người bạn đã chấp nhận lời mời vào Vòng kết nối của bạn. Chúng tôi đã cộng 7 ngày Premium vào tài khoản của bạn. Cảm ơn bạn đã rủ bạn bè cùng dùng Kallo.',
        ],
        cta: OPEN_CIRCLE.vi,
        route: 'circle',
      },
    },
  };
  return render(
    { key: `mission_complete_${kind}`, locale, vars: {} },
    block[kind][locale],
    salutation
  );
}

function reminderAction(
  kind: LaunchMissionKind,
  locale: EmailLocale
): Pick<Block, 'cta' | 'route'> {
  return kind === 'log_meals'
    ? { cta: LOG_MEAL_NOW[locale], route: 'logging' }
    : { cta: OPEN_CIRCLE[locale], route: 'circle' };
}

export function missionReminderEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind,
  deadline: string,
  salutation = greeting(locale)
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
      ...reminderAction(kind, 'en'),
    },
    vi: {
      subject:
        kind === 'log_meals'
          ? 'Nhiệm vụ ghi bữa ăn sắp kết thúc'
          : 'Nhiệm vụ mời bạn bè sắp kết thúc',
      heading: 'Nhiệm vụ sắp kết thúc',
      lines: [goal[kind].vi, `Hoàn thành trước ${deadline}.`],
      ...reminderAction(kind, 'vi'),
    },
  };
  return render(
    { key: `mission_reminder_${kind}`, locale, vars: { deadline } },
    block[locale],
    salutation
  );
}
