import type { FoodContent } from '@/lib/seo/food-pages/types';

export const food: FoodContent = {
  group: 'com-tam-banh-mi',
  meals: [
    {
      key: 'trung-pate',
      label: 'Một trứng ốp la, pate và 1 ổ bánh mì',
      text: 'Bánh mì chảo 1 quả trứng ốp la, 1 muỗng pate, 1 ổ bánh mì, ít dưa leo',
    },
    {
      key: 'xiu-mai',
      label: 'Trứng và xíu mại',
      text: 'Bánh mì chảo xíu mại: 1 quả trứng ốp la, 2 viên xíu mại sốt cà, 1 muỗng pate, 1 ổ bánh mì',
    },
    {
      key: 'day-du',
      label: 'Chảo đầy đủ, 2 trứng',
      text: 'Bánh mì chảo đầy đủ: 2 quả trứng ốp la, pate, xúc xích, chả lụa, thịt bò, 1 ổ bánh mì',
    },
    {
      key: 'bo-ne',
      label: 'Bò né, thêm 1 ổ bánh mì',
      text: 'Bò né 1 phần: 100g thịt bò, 1 quả trứng ốp la, pate, 1 cây xúc xích heo, ăn 2 ổ bánh mì',
    },
  ],
  copy: {
    name: 'Bánh mì chảo',
    title: 'Bánh mì chảo bao nhiêu calo?',
    metaTitle: (span) =>
      `Bánh mì chảo bao nhiêu calo? Có bò né: ${span} kcal một phần`,
    description: (span) =>
      `Khoảng ${span} calo một phần. Bốn chảo bánh mì: 1 trứng ốp la với pate, chảo xíu mại, chảo đầy đủ 2 trứng và bò né ăn 2 ổ bánh mì. Một ổ bánh mì 80 g khoảng 199 calo.`,
    lead: (span) =>
      `Từ khoảng ${span} calo một phần. Ổ bánh mì và trứng ốp la là phần nền; xúc xích, pate, xíu mại, thịt bò và ổ bánh mì thứ hai làm phần còn lại. Dưới đây là bốn phần thường gặp, mỗi phần gõ vào Kallo đúng như người ta vẫn kể.`,
    breakdownOf: 'day-du',
    breakdownLead:
      'Trong chảo bánh mì đầy đủ, ổ bánh mì 80 g là 199 calo và 2 quả trứng ốp la 191. Xúc xích, pate, chả lụa và thịt bò cộng lại thêm 377. Một trứng ốp la với pate và một ổ bánh mì là 336.',
    answers: [
      {
        question: '1 suất bánh mì chảo bao nhiêu calo?',
        answer:
          'Một suất bánh mì chảo có một trứng ốp la, pate, dưa leo và một ổ bánh mì nhỏ khoảng 336 calo. Riêng ổ bánh mì 69 g đã chiếm 152 calo. Nếu bạn ăn hết phần trong chảo và chỉ ăn nửa ổ bánh mì thì cả bữa khoảng 260 calo.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “bánh mì chảo 2 trứng, pate, thêm 1 cây xúc xích”, Kallo lo phần còn lại.',
  },
};
