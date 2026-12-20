import type { FoodContent } from '@/lib/seo/food-pages/types';

export const food: FoodContent = {
  group: 'banh-an-vat',
  meals: [
    {
      key: 'dia-10-cai',
      label: 'Đĩa 10 cái nhân tôm, rau sống',
      text: '1 đĩa bánh khọt 10 cái nhân tôm, ăn kèm rau sống, chấm nước mắm chua ngọt',
    },
    {
      key: 'chay',
      label: 'Bánh khọt chay nhân đậu xanh, nấm',
      text: '1 đĩa bánh khọt chay 10 cái nhân đậu xanh và nấm, ăn với rau sống, chấm nước tương',
    },
    {
      key: 'tom-muc',
      label: 'Bánh khọt tôm mực, nước cốt dừa',
      text: '1 phần bánh khọt 8 cái nhân tôm và mực, rắc tôm khô, rưới nước cốt dừa và mỡ hành',
    },
    {
      key: 'tu-do',
      label: 'Tự đổ ở nhà, 12 cái',
      text: 'Tự đổ bánh khọt ở nhà, ăn 12 cái nhân tôm, rưới 1 muỗng canh mỡ hành (dầu ăn phi hành lá), kèm rau cải và đồ chua',
    },
  ],
  copy: {
    name: 'Bánh khọt',
    title: 'Bánh khọt bao nhiêu calo?',
    metaTitle: (span) =>
      `Bánh khọt bao nhiêu calo? Tôm, mực, chay: ${span} kcal một đĩa`,
    description: (span) =>
      `Khoảng ${span} calo một đĩa. Bốn đĩa bánh khọt: 10 cái nhân tôm, 10 cái chay, 8 cái tôm mực và 12 cái tự đổ ở nhà. Mỗi cái bánh khọt tôm khoảng 59 calo, chưa tính nước chấm.`,
    lead: (span) =>
      `Từ khoảng ${span} calo một đĩa. Bột gạo và dầu đổ khuôn là hai phần lớn nhất, rồi đến nước cốt dừa; tôm gần như không đáng kể. Dưới đây là bốn đĩa thường gặp, mỗi đĩa gõ vào Kallo đúng như người ta vẫn kể.`,
    breakdownOf: 'tom-muc',
    breakdownLead:
      'Trong phần 8 cái bánh khọt tôm mực, 73 g bột gạo là 216 calo và 15 g dầu là 108; nước cốt dừa thêm 73. Tôm, mực và tôm khô cộng lại chỉ 55 calo.',
    answers: [
      {
        question: '1 cái bánh khọt bao nhiêu calo?',
        answer:
          'Một cái bánh khọt nhân tôm khoảng 59 calo, chưa tính rau sống và nước chấm. Cả 10 cái có 592 calo, nên nếu chia đôi đĩa thì mỗi người ăn khoảng 296 calo từ bánh. Với đĩa 10 cái bánh khọt chay nhân đậu xanh và nấm, mỗi cái khoảng 44 calo, chưa tính rau và nước tương.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “1 đĩa bánh khọt 6 cái, ít dầu, nhiều rau sống”, Kallo lo phần còn lại.',
  },
};
