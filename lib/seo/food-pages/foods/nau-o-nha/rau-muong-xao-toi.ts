import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'nau-o-nha',
  meals: [
    {
      key: 'trung-chien',
      label: 'Một dĩa nhỏ, trứng chiên, 1 chén cơm',
      text: 'Rau muống xào tỏi 1 dĩa nhỏ ăn với 1 chén cơm và 1 quả trứng chiên',
    },
    {
      key: 'com-nha',
      label: 'Bữa cơm nhà, cá thu kho',
      text: 'Cơm nhà mẹ nấu: 2 bát cơm, 1 khúc cá thu kho, rau muống xào tỏi, canh bí nấu tôm',
    },
    {
      key: 'xao-bo',
      label: 'Rau muống xào bò',
      text: 'Rau muống xào bò 1 đĩa (100g thịt bò), 1 bát cơm',
    },
    {
      key: 'nhieu-dau',
      label: 'Đĩa lớn xào nhiều dầu',
      text: '1 đĩa lớn rau muống xào tỏi nhiều dầu ăn một mình, 1 bát cơm',
    },
  ],
  copy: {
    name: 'Rau muống xào tỏi',
    title: 'Rau muống xào tỏi bao nhiêu calo?',
    metaTitle: () => '1 đĩa rau muống xào tỏi bao nhiêu calo? 91 đến 182 kcal',
    description: (span) =>
      `Một đĩa rau muống xào tỏi khoảng 91 đến 182 calo, tùy lượng rau và dầu. Tính cả cơm và món ăn kèm, bốn bữa dưới đây có từ ${span} calo.`,
    lead: (span) =>
      `Riêng phần rau muống xào tỏi trong các ví dụ dưới đây khoảng 91 đến 182 calo một đĩa. Tính cả cơm và các món ăn kèm, mỗi bữa khoảng ${span} calo.`,
    breakdownOf: 'nhieu-dau',
    breakdownLead:
      'Trong đĩa lớn, 225 g rau muống góp 64 calo, tỏi thêm 15 calo và 12 g dầu thêm 103 calo. Riêng dầu đã chiếm hơn nửa số calo của đĩa rau.',
    answers: [
      {
        question: '1 đĩa rau muống xào tỏi bao nhiêu calo?',
        answer:
          'Đĩa nhỏ có 160 g rau muống xào với tỏi và 5 g dầu khoảng 91 calo. Đĩa lớn có 225 g rau và 12 g dầu khoảng 182 calo, chưa tính cơm. Nếu hai người chia đều đĩa lớn thì mỗi người ăn khoảng 91 calo từ phần rau xào. Thêm một chén cơm và một quả trứng chiên như ở bữa đầu, phần ăn của bạn vào khoảng 345 calo.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “rau muống xào tỏi ít dầu, 1 chén cơm, 1 quả trứng luộc”, Kallo lo phần còn lại.',
  },
};
