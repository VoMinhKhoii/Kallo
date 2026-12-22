import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'mon-nuoc',
  meals: [
    {
      key: 'day-du',
      label: 'Đầy đủ riêu, ốc, đậu, bắp bò',
      text: 'Bún riêu cua 1 bát đầy đủ: riêu cua, ốc, đậu phụ rán, bắp bò, thêm 1 thìa mắm tôm và ít ớt',
    },
    {
      key: 'to-nho',
      label: 'Tô nhỏ, chỉ riêu và cà chua',
      text: 'Bún riêu cua tô nhỏ, chỉ có riêu cua và cà chua, ăn hết bún, húp nửa nước',
    },
    {
      key: 'gio-heo',
      label: 'Tô lớn Sài Gòn, thêm giò heo',
      text: 'Bún riêu tô lớn kiểu Sài Gòn: riêu cua, huyết, chả lụa, 1 khúc giò heo, ăn với rau muống bào và giá',
    },
    {
      key: 'dac-biet',
      label: 'Tô đặc biệt, thêm chả và mỡ nước',
      text: 'Bún riêu cua tô đặc biệt: riêu cua, đậu phụ rán, chả lụa, bắp bò, thêm 1 thìa mỡ nước, húp hết nước',
    },
  ],
  copy: {
    name: 'Bún riêu',
    title: 'Bún riêu bao nhiêu calo?',
    metaTitle: (span) =>
      `1 tô bún riêu bao nhiêu calo? ${span} kcal, 4 tô bún riêu thật`,
    description: (span) =>
      `Khoảng ${span} calo một tô. Bốn tô bún riêu thật: bát đầy đủ riêu ốc đậu bắp bò, tô nhỏ chỉ riêu và cà chua, tô lớn kiểu Sài Gòn thêm giò heo, và tô đặc biệt thêm mỡ nước.`,
    lead: (span) =>
      `Một tô bún riêu cua có ốc, đậu phụ rán và bắp bò khoảng 609 calo. Bốn tô dưới đây dao động từ ${span} calo, tùy lượng bún và món ăn kèm.`,
    breakdownOf: 'dac-biet',
    breakdownLead:
      'Trong tô đặc biệt, đậu phụ rán (204 calo) và bắp bò (187 calo) cộng lại còn nhiều hơn cả bún và riêu cua (280 calo). Một thìa mỡ nước thêm 121 calo.',
    answers: [
      {
        question: '1 bát bún riêu bò bao nhiêu calo?',
        answer:
          'Bát bún riêu có ốc, đậu phụ rán và 40 g bắp bò trong ví dụ này khoảng 609 calo. Tô đặc biệt cũng có 200 g bún nhưng có tới 102 g bắp bò, thêm chả lụa và một thìa mỡ nước, tổng cộng khoảng 948 calo. Riêng phần bắp bò trong hai tô chênh nhau 111 calo.',
      },
      {
        question: '1 tô bún riêu bao nhiêu calo?',
        answer:
          'Tô nhỏ có 120 g bún, riêu cua và cà chua khoảng 223 calo nếu bạn húp nửa phần nước dùng. Tô đầy đủ có 200 g bún, thêm ốc, đậu phụ rán và bắp bò khoảng 609 calo. Lượng riêu trong hai tô gần bằng nhau, nhưng riêng 60 g đậu phụ rán ở tô đầy đủ đã thêm 175 calo.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “bún riêu tô nhỏ, thêm đậu, không mỡ nước”, Kallo lo phần còn lại.',
  },
};
