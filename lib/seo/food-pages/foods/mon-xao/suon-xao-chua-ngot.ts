import type { FoodContent } from '@/lib/seo/food-pages/types';

export const food: FoodContent = {
  group: 'mon-xao',
  meals: [
    {
      key: 'com-nha',
      label: 'Năm miếng sườn, 2 bát cơm',
      text: 'Sườn xào chua ngọt 5 miếng sườn non, 2 bát cơm, canh bí nấu tôm',
    },
    {
      key: 'com-hop',
      label: 'Cơm văn phòng, 4 miếng sườn',
      text: 'Cơm văn phòng 1 hộp: cơm, sườn xào chua ngọt 4 miếng, rau cải luộc',
    },
    {
      key: 'chi-suon',
      label: 'Chỉ ăn sườn, không cơm',
      text: '6 miếng sườn non (khoảng 250g cả xương) xào chua ngọt, không ăn cơm, thêm đĩa dưa leo',
    },
    {
      key: 'chay',
      label: 'Sườn chay xào chua ngọt',
      text: 'Sườn chay xào chua ngọt 1 đĩa nhỏ, 1 chén cơm, 1 đĩa rau muống luộc',
    },
  ],
  copy: {
    name: 'Sườn xào chua ngọt',
    title: 'Sườn xào chua ngọt bao nhiêu calo?',
    metaTitle: (span) =>
      `Sườn xào chua ngọt bao nhiêu calo? ${span} kcal một bữa`,
    description: (span) =>
      `Khoảng ${span} calo một bữa. Bốn bữa: năm miếng sườn với hai bát cơm, cơm văn phòng, chỉ ăn sườn không cơm và sườn chay. Đĩa năm miếng sườn non khoảng 657 calo.`,
    lead: (span) =>
      `Từ khoảng ${span} calo một bữa. Sườn non nhiều mỡ là phần nặng nhất, rồi đến cơm; dầu và đường trong nước sốt thêm phần còn lại. Dưới đây là bốn bữa thường gặp, mỗi bữa gõ vào Kallo đúng như người ta vẫn kể.`,
    breakdownOf: 'com-nha',
    breakdownLead:
      'Ở bữa năm miếng sườn, 190 g sườn non đã là 504 calo; dầu xào (90) và đường (50) đưa đĩa sườn lên 657. Hai bát cơm, 208 g, thêm 253 calo.',
    answers: [
      {
        question: '1 miếng sườn xào chua ngọt bao nhiêu calo?',
        answer:
          'Một miếng sườn xào chua ngọt trong đĩa 5 miếng ở bữa cơm nhà có khoảng 131 calo, tính cả nước sốt. Ở đĩa 6 miếng, mỗi miếng nhỏ hơn và có khoảng 86 calo. Đĩa 5 miếng có 190 g thịt và 10 g dầu xào, còn đĩa 6 miếng chỉ có 138 g thịt và 4 g dầu.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “sườn xào chua ngọt 3 miếng, 1 bát cơm, rau luộc”, Kallo lo phần còn lại.',
  },
};
