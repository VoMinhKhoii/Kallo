import type { LaunchMissionKind } from '@/lib/domain/launch/mission-kind';
import type { EmailMessage } from '@/lib/infra/email/send';
import { THREADS_URL } from '@/lib/seo/structured-data';
import { type EmailLocale, greeting } from './layout';
import { type Block, renderLetter } from './letter';

const OPEN_APP: Record<EmailLocale, string> = {
  en: 'Open Kallo',
  vi: 'Mở Kallo',
};

const OPEN_CIRCLE: Record<EmailLocale, string> = {
  en: 'Open your Circle',
  vi: 'Mở Vòng kết nối',
};

export function launchWelcomeEmail(
  locale: EmailLocale,
  input: {
    luckyNumber: number | string;
    greeting?: string;
    deadline?: string | null;
    missionDetails?: string;
    trialDays?: number | null;
    welcomeOffer?: string;
  }
): EmailMessage {
  const n = String(input.luckyNumber);
  const days = input.trialDays;
  const offer =
    input.welcomeOffer ||
    (days
      ? {
          en: `As a little thank-you, we’ve already activated a ${days}-day free trial of Kallo Premium on your account. We’ve also picked a lucky number just for you!`,
          vi: `Như một lời tri ân nhỏ gửi tới những người bạn đầu tiên, tụi mình đã kích hoạt sẵn ${days} ngày dùng thử Kallo Premium miễn phí cho tài khoản của bạn, kèm theo một con số may mắn dành riêng cho bạn.`,
        }
      : {
          en: 'As a little thank-you, we’ve picked a lucky number just for you!',
          vi: 'Như một lời tri ân nhỏ gửi tới những người bạn đầu tiên, tụi mình gửi tặng bạn một con số may mắn dành riêng cho bạn.',
        })[locale];
  const details =
    input.missionDetails ??
    (input.deadline
      ? {
          en: `While you wait for the draw, you can earn more rewards by completing missions in the app 🎁 Log at least 3 meals on each of 2 different days, or have 2 friends accept your Circle invites. Do one or both, in any order. Each mission adds 7 days of Premium, and both end on ${input.deadline}.`,
          vi: `Trong lúc chờ quay số, bạn có thể nhận thêm quà bằng cách hoàn thành các nhiệm vụ ngay trong app 🎁 Ghi ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau, hoặc có 2 người bạn chấp nhận lời mời vào Vòng kết nối. Bạn có thể làm một hoặc cả hai nhiệm vụ, theo thứ tự bất kỳ. Mỗi nhiệm vụ được cộng 7 ngày Premium, và cả hai kết thúc vào ${input.deadline}.`,
        }[locale]
      : '');
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: `Thanks for joining us! 🎉 Your lucky number is ${n} 🍀`,
      lead: [
        'Thank you so much for believing in us and being among the first to try Kallo.',
        offer,
      ],
      number: {
        label: 'Your lucky number',
        value: n,
        note: 'Keep this email handy so you can find your lucky number. Each account gets just one.',
      },
      lines: [
        'Every week, we’ll announce **5 winning numbers** on Kallo’s Threads account. It takes just two steps to join in.',
        'Find our giveaway post on Facebook, Instagram or Threads and comment with your lucky number before the draw.',
        'Check our next post for the winning numbers. If yours is on the list, send Kallo a direct message with a screenshot of this email and the email address you used to sign up. You’ll get **30 more days of Kallo Premium** for free!',
        ...(details ? [details] : []),
        'We hope you have fun exploring Kallo!',
      ],
      cta: 'Log your first meal',
      route: 'logging',
      closing:
        'Thanks again for being here from the very beginning. We hope Kallo helps you reach your goals. Let’s do this together! 💪',
    },
    vi: {
      subject: `Cảm ơn vì đã đến! 🎉 Con số may mắn của bạn là ${n} 🍀`,
      lead: [
        'Cảm ơn bạn thật nhiều vì đã tin tưởng đồng hành cùng tụi mình và trở thành một trong những người đầu tiên trải nghiệm Kallo.',
        offer,
      ],
      number: {
        label: 'Số may mắn của bạn là',
        value: n,
        note: 'Bạn nhớ giữ lại email này để lưu số may mắn nhé, vì mỗi tài khoản chỉ nhận một số duy nhất.',
      },
      lines: [
        'Mỗi tuần, tụi mình sẽ công bố **5 con số trúng thưởng** trên Threads, Facebook và Instagram của Kallo. Bạn chỉ cần làm theo hai bước để tham gia.',
        'Hãy bình luận con số may mắn của bạn dưới bài đăng của Kallo trên Facebook, Instagram hoặc Threads trước khi quay số.',
        'Theo dõi bài đăng tiếp theo. Nếu số của bạn trúng thưởng, hãy nhắn cho Kallo kèm ảnh chụp màn hình email này và địa chỉ email đăng ký để nhận thêm **30 ngày Kallo Premium miễn phí** nhé!',
        ...(details ? [details] : []),
        'Mong bạn sẽ có những trải nghiệm thật vui và trọn vẹn cùng Kallo nhé!',
      ],
      cta: 'Ghi lại bữa ăn đầu tiên',
      route: 'logging',
      closing:
        'Một lần nữa cảm ơn bạn vì đã ở đây cùng Kallo ngay từ những bước đầu tiên. Hy vọng Kallo sẽ là người bạn đồng hành giúp bạn đạt được mục tiêu của mình. Cùng cố lên nhé! 💪',
    },
  };
  return renderLetter(
    {
      key: 'launch_welcome',
      locale,
      vars: {
        lucky_number: n,
        welcome_offer: offer,
        mission_details: details,
      },
    },
    block[locale],
    input.greeting ?? greeting(locale)
  );
}

export function launchPrizeEmail(
  locale: EmailLocale,
  input: { greeting?: string; luckyNumber?: number | string | null } = {}
): EmailMessage {
  const n = input.luckyNumber == null ? '' : String(input.luckyNumber);
  const block: Record<EmailLocale, Block> = {
    en: {
      subject: `🎉 Great news, Kalloers! Your number ${n ? `${n} ` : ''}won 30 days of Kallo Premium!`,
      lines: [
        `Your lucky number ${n ? `**${n}** ` : ''}came up! We’ve confirmed your win and added **30 days of Kallo Premium** to your account.`,
        'Thanks so much for following along and taking part in our launch giveaway.',
      ],
      note: 'This prize is for your account only and can’t be transferred or exchanged for cash. Each account can win the draw only once.',
      cta: OPEN_APP.en,
      route: 'dashboard',
      closing:
        'Wishing you a relaxing month full of good food, good health and happy moments with Kallo!',
    },
    vi: {
      subject: `🎉 Tin vui cho Kalloers: số ${n ? `${n} ` : ''}của bạn đã trúng 30 ngày Kallo Premium!`,
      lines: [
        `Con số may mắn ${n ? `**${n}** ` : ''}của bạn đã trúng thưởng! Sau khi xác minh, tụi mình đã cộng thêm **30 ngày Kallo Premium** vào tài khoản của bạn.`,
        'Cảm ơn bạn thật nhiều vì đã theo dõi và tham gia chương trình trong đợt ra mắt này.',
      ],
      note: 'Giải thưởng áp dụng riêng cho tài khoản này, không chuyển nhượng hay quy đổi thành tiền mặt. Mỗi tài khoản chỉ nhận giải quay số một lần.',
      cta: OPEN_APP.vi,
      route: 'dashboard',
      closing:
        'Chúc bạn có một tháng thật nhẹ nhàng, vui khỏe và nhiều bữa ăn ngon cùng Kallo!',
    },
  };
  return renderLetter(
    { key: 'launch_prize', locale, vars: { lucky_number: n } },
    block[locale],
    input.greeting ?? greeting(locale)
  );
}

export function missionCompleteEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind,
  input: {
    greeting?: string;
    circleDeadline?: string | null;
    circleMission?: string;
  } = {}
): EmailMessage {
  const circle =
    input.circleMission ??
    (input.circleDeadline
      ? {
          en: `If you haven’t finished Mission 2 yet, invite 2 friends to your Circle. When both accept before ${input.circleDeadline}, you’ll get another 7 days of Premium.`,
          vi: `Nếu bạn chưa hoàn thành Nhiệm vụ 2, hãy mời 2 người bạn vào Vòng kết nối. Khi cả hai chấp nhận lời mời trước ${input.circleDeadline}, bạn sẽ nhận thêm 7 ngày Premium.`,
        }[locale]
      : '');
  const block: Record<LaunchMissionKind, Record<EmailLocale, Block>> = {
    log_meals: {
      en: {
        subject: '🏆 Congratulations, Kalloers! You’ve completed Mission 1!',
        lines: [
          'The first few days of logging meals can be the hardest. You logged at least 3 meals on each of 2 different days and completed Mission 1!',
          'To cheer you on, we’ve added **7 extra days of Kallo Premium** to your account.',
          ...(circle ? [circle] : []),
          'Your meal log stays private. Your friends can only see the meals you choose to share.',
        ],
        cta: OPEN_CIRCLE.en,
        route: 'circle',
        closing: 'Thanks for spending these first few days with Kallo!',
      },
      vi: {
        subject: '🏆 Chúc mừng Kalloers đã hoàn thành Nhiệm vụ 1!',
        lines: [
          'Những ngày đầu tập thói quen ghi lại bữa ăn thường là lúc khó nhất. Bạn đã ghi đủ ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau và hoàn thành Nhiệm vụ 1 rồi!',
          'Tụi mình vừa cộng thêm **7 ngày Kallo Premium** vào tài khoản của bạn như một lời cổ vũ nhỏ.',
          ...(circle ? [circle] : []),
          'Nhật ký bữa ăn của bạn vẫn hoàn toàn riêng tư, bạn bè chỉ thấy những bữa bạn chủ động chọn chia sẻ thôi nhé.',
        ],
        cta: OPEN_CIRCLE.vi,
        route: 'circle',
        closing: 'Cảm ơn bạn đã đồng hành cùng Kallo mấy ngày qua!',
      },
    },
    invite_friends: {
      en: {
        subject: '🤝 Congratulations, Kalloers! You’ve completed Mission 2!',
        lines: [
          'Your second friend just accepted your Circle invite. You’ve completed Mission 2!',
          'As a thank-you from all of us, we’ve just added **7 more days of Kallo Premium** to your account.',
          'We’re still getting started, and the best compliment you could give us is trusting Kallo enough to invite your friends.',
          'Next time you eat out together or cook something delicious, you can share the meal or split portions right in Circle. That way, nobody has to type it all in again. We’re rooting for you and your friends to reach your goals soon!',
        ],
        cta: OPEN_CIRCLE.en,
        route: 'circle',
        closing: `How have your first two weeks with Kallo been? We’d love to hear from you on [Threads](${THREADS_URL})!`,
      },
      vi: {
        subject: '🤝 Chúc mừng Kalloers đã hoàn thành Nhiệm vụ 2!',
        lines: [
          'Người bạn thứ hai vừa chấp nhận lời mời vào Vòng kết nối của bạn. Vậy là bạn đã hoàn thành Nhiệm vụ 2 rồi!',
          'Tụi mình đã cộng ngay **7 ngày Kallo Premium** nữa vào tài khoản của bạn để thay lời cảm ơn chân thành từ cả đội.',
          'Với một ứng dụng còn rất mới như Kallo, việc bạn tin tưởng và mời thêm bạn bè cùng dùng thực sự là lời khen quý giá nhất.',
          'Từ giờ, mỗi khi đi ăn chung hay nấu món gì ngon, bạn có thể chia sẻ bữa ăn hoặc chia phần trực tiếp trong “Vòng kết nối” để đỡ phải gõ lại từ đầu. Chúc bạn và những người bạn đồng hành luôn sớm đạt được mục tiêu nhé.',
        ],
        cta: OPEN_CIRCLE.vi,
        route: 'circle',
        closing: `Hai tuần đầu cùng Kallo của bạn thế nào? Tụi mình rất mong nhận được chia sẻ của bạn qua [Threads](${THREADS_URL})!`,
      },
    },
  };
  return renderLetter(
    {
      key: `mission_complete_${kind}`,
      locale,
      vars: kind === 'log_meals' ? { circle_mission: circle } : {},
    },
    block[kind][locale],
    input.greeting ?? greeting(locale)
  );
}

export function timeLeft(
  locale: EmailLocale,
  endsAt: Date | string,
  now: Date
): string {
  const hours = (new Date(endsAt).getTime() - now.getTime()) / 3_600_000;
  if (hours >= 24) {
    const days = Math.round(hours / 24);
    return locale === 'vi'
      ? `${days} ngày`
      : `${days} day${days > 1 ? 's' : ''}`;
  }
  const whole = Math.max(1, Math.floor(hours));
  return locale === 'vi'
    ? `${whole} giờ`
    : `${whole} hour${whole > 1 ? 's' : ''}`;
}

export function missionReminderEmail(
  locale: EmailLocale,
  kind: LaunchMissionKind,
  input: { deadline: string; timeLeft: string; greeting?: string }
): EmailMessage {
  const { deadline, timeLeft: left } = input;
  const block: Record<LaunchMissionKind, Record<EmailLocale, Block>> = {
    log_meals: {
      en: {
        subject: `🍽️ ${left} left to earn 7 more days of Kallo Premium`,
        lines: [
          `You’re almost there! Mission 1 ends in **${left}**, on **${deadline}**. Log at least 3 meals on each of 2 different days to earn **7 more days of Kallo Premium**.`,
          'After your next meal, type a few words like “bánh mì ốp la” or “cà phê sữa đá” and adjust the suggested portion to match what you had. It takes about 10 seconds.',
        ],
        cta: 'Log a meal now',
        route: 'logging',
        closing: 'Remember the goal we set together? You’ve got this! 💪',
      },
      vi: {
        subject: `🍽️ Còn ${left} để nhận thêm 7 ngày Kallo Premium`,
        lines: [
          `Sắp về đích rồi! Nhiệm vụ 1 sẽ khép lại sau **${left}**, vào **${deadline}**. Ghi ít nhất 3 bữa mỗi ngày trong 2 ngày khác nhau để nhận thêm **7 ngày Kallo Premium** nhé!`,
          'Sau bữa ăn tiếp theo, bạn chỉ cần gõ vài từ như “bánh mì ốp la” hay “cà phê sữa đá”, rồi chỉnh lại khẩu phần cho đúng với lượng mình đã ăn. Chỉ mất khoảng 10 giây thôi!',
        ],
        cta: 'Ghi bữa ăn ngay',
        route: 'logging',
        closing:
          'Bạn còn nhớ mục tiêu tụi mình đã cùng đặt ra với nhau hông nè? Cố lên nhé! 💪',
      },
    },
    invite_friends: {
      en: {
        subject: `🤝 ${left} left to complete your Circle mission`,
        lines: [
          `Mission 2 ends in **${left}**, on **${deadline}**. If 2 friends accept your Circle invites before the deadline, we’ll add **7 days of Kallo Premium** to your account.`,
          'Think of two friends you often eat with. Open Circle, copy your invite link and send it to them. Next time you share a meal, you can log it together.',
          'Your meal log stays private unless you choose to share it.',
        ],
        cta: 'Send invites now',
        route: 'circle',
        closing: 'Thanks for being here with Kallo from the start!',
      },
      vi: {
        subject: `🤝 Còn ${left} để hoàn thành nhiệm vụ Vòng kết nối`,
        lines: [
          `Nhiệm vụ 2 sẽ khép lại sau **${left}**, vào **${deadline}**. Khi 2 người bạn chấp nhận lời mời vào Vòng kết nối trước hạn, tụi mình sẽ cộng thêm **7 ngày Kallo Premium** cho bạn.`,
          'Bạn hay đi ăn cùng hai người bạn nào nhất? Mở Vòng kết nối, sao chép liên kết mời rồi gửi cho hai bạn ấy nhé. Lần tới đi ăn chung, cả nhóm có thể cùng ghi lại bữa ăn trên Kallo.',
          'Nhật ký bữa ăn của bạn vẫn luôn riêng tư trừ khi bạn tự chọn chia sẻ.',
        ],
        cta: 'Gửi lời mời ngay',
        route: 'circle',
        closing:
          'Cảm ơn bạn đã đồng hành cùng Kallo trong những ngày đầu tiên này nhé!',
      },
    },
  };
  return renderLetter(
    {
      key: `mission_reminder_${kind}`,
      locale,
      vars: { deadline, time_left: left },
    },
    block[kind][locale],
    input.greeting ?? greeting(locale)
  );
}
