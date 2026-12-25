import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'mon-nuoc',
  meals: [
    {
      key: 'nam-vang-kho',
      label: 'Nam Vang khô tô lớn, tôm gan cật',
      text: 'Hủ tiếu Nam Vang khô tô lớn, có tôm, gan, cật, thịt bằm, trứng cút, trộn dầu tỏi và nước tương',
    },
    {
      key: 'go',
      label: 'Hủ tiếu gõ, nửa hủ tiếu nửa mì',
      text: 'Hủ tiếu gõ 1 tô nước, nửa hủ tiếu nửa mì, mấy lát xá xíu, 3 viên bò viên, hẹ, giá',
    },
    {
      key: 'nuoc-thuong',
      label: 'Nam Vang nước tô thường, húp nửa nước',
      text: 'Hủ tiếu Nam Vang nước tô thường, thịt bằm, 2 con tôm, giá hẹ, ăn hết bánh, húp nửa nước',
    },
    {
      key: 'xao-nha',
      label: 'Tự xào bò ở nhà, hủ tiếu cân khô',
      text: 'Tự nấu hủ tiếu xào bò: 120g hủ tiếu khô (cân trước khi trụng), 100g thịt bò sống ướp tỏi, 1 nắm cải ngọt, đập 1 quả trứng đảo chung, 1 muỗng canh dầu ăn',
    },
  ],
  copy: {
    name: 'Hủ tiếu',
    title: 'Hủ tiếu bao nhiêu calo?',
    metaTitle: (span) =>
      `Hủ tiếu bao nhiêu calo? Khô, gõ, Nam Vang: ${span} kcal một tô`,
    description: (span) =>
      `Khoảng ${span} calo một tô. Bốn tô hủ tiếu: Nam Vang khô tô lớn, hủ tiếu gõ nửa hủ tiếu nửa mì, Nam Vang nước tô thường và hủ tiếu xào bò tự nấu. 100 g hủ tiếu luộc khoảng 105 calo.`,
    lead: (span) =>
      `Từ khoảng ${span} calo một tô. Sợi hủ tiếu là phần lớn nhất; thịt bằm, bò viên, xá xíu và dầu tỏi làm nên phần còn lại. Dưới đây là bốn tô thường gặp, mỗi tô gõ vào Kallo đúng như người ta vẫn kể.`,
    breakdownOf: 'xao-nha',
    breakdownLead:
      'Ở dĩa hủ tiếu xào tự nấu, 120 g hủ tiếu cân khô là 420 calo, nhiều hơn thịt bò (187) và một muỗng canh dầu (90) cộng lại.',
    answers: [
      {
        question: '100g sợi hủ tiếu bao nhiêu calo?',
        answer:
          '100 g sợi hủ tiếu khô có khoảng 350 calo. Tô Nam Vang khô ở trên có tổng cộng 655 calo, trong đó 280 calo đến từ 80 g sợi tính theo cân khô.',
      },
      {
        question: '100g hủ tiếu luộc bao nhiêu calo?',
        answer:
          '100 g hủ tiếu luộc để ráo nước có khoảng 105 calo. Trong tô hủ tiếu gõ ở trên, riêng 150 g sợi hủ tiếu có 158 calo, chưa tính mì và nước dùng. Khi luộc, sợi hút nước nên nặng hơn dù lượng calo không đổi.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “hủ tiếu nam vang nước tô nhỏ, không gan, húp nửa nước”, Kallo lo phần còn lại.',
  },
};
