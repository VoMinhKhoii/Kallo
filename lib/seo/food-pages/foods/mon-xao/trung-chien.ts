import type { FoodContent } from '@/lib/seo/food-pages/types';

export const food: FoodContent = {
  group: 'mon-xao',
  meals: [
    {
      key: 'mot-qua',
      label: 'Một quả ốp la, 1 thìa cà phê dầu',
      text: '1 quả trứng gà chiên ốp la, chiên với 1 muỗng cà phê dầu ăn',
    },
    {
      key: 'hai-qua-ran-hanh',
      label: 'Trứng rán hành 2 quả',
      text: 'Trứng rán hành 2 quả trứng gà, rán với 1 thìa canh dầu',
    },
    {
      key: 'khong-dau',
      label: 'Hai quả, chảo chống dính không dầu',
      text: '2 quả trứng gà chiên bằng chảo chống dính, không dùng dầu',
    },
    {
      key: 'thit-bam-com',
      label: 'Trứng chiên thịt bằm với cơm',
      text: 'Trứng chiên thịt bằm: 2 quả trứng gà, 50g thịt heo bằm, hành lá, 1 muỗng canh dầu, ăn với 1 chén cơm',
    },
  ],
  copy: {
    name: 'Trứng chiên',
    title: 'Trứng chiên bao nhiêu calo?',
    metaTitle: () =>
      '1 quả trứng chiên (trứng rán) bao nhiêu calo? Khoảng 111 kcal',
    description: (span) =>
      `Khoảng ${span} calo. Bốn lần ăn: một quả ốp la, hai quả rán hành, hai quả chiên không dầu và trứng chiên thịt bằm với cơm. Một quả ốp la khoảng 111 calo.`,
    lead: (span) =>
      `Từ khoảng ${span} calo. Một quả trứng gà 45 g khoảng 67 calo; dầu chiên mới làm con số đổi nhiều nhất, một thìa canh dầu đã hơn 100. Dưới đây là bốn lần ăn thường gặp, mỗi lần gõ vào Kallo đúng như người ta vẫn kể.`,
    breakdownOf: 'hai-qua-ran-hanh',
    breakdownLead:
      'Ở đĩa trứng rán hành hai quả, 89 g trứng là 133 calo và một thìa canh dầu (13 g) là 117, gần bằng nhau. Hai quả trứng chiên bằng chảo chống dính không dầu chỉ 141 calo.',
    answers: [
      {
        question: '2 quả trứng gà rán bao nhiêu calo?',
        answer:
          'Hai quả trứng gà rán hành với một thìa canh dầu ăn có khoảng 254 calo. Riêng thìa dầu đã góp 117 calo. Nếu hai người chia đều đĩa trứng này thì mỗi người ăn khoảng 127 calo.',
      },
      {
        question: '2 quả trứng chiên không dầu bao nhiêu calo?',
        answer:
          'Hai quả trứng gà chiên trên chảo chống dính không dầu có khoảng 141 calo. Phần này gồm 97 g trứng, không thêm hành hay thịt bằm.',
      },
      {
        question: '3 quả trứng chiên bao nhiêu calo?',
        answer:
          'Ba quả trứng gà chiên không dầu có khoảng 212 calo. Nếu dùng một thìa cà phê dầu (5 g) cho cả ba quả và ăn hết phần dầu đó, bạn sẽ ăn khoảng 257 calo. Cách tính này dựa trên phần hai quả không dầu ở trên (141 calo). Với trứng cùng cỡ, bốn quả chiên không dầu có khoảng 282 calo.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “2 quả trứng ốp la ít dầu, 1 ổ bánh mì”, Kallo lo phần còn lại.',
  },
};
