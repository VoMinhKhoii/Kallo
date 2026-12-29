import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'mon-nuoc',
  meals: [
    {
      key: 'day-du',
      label: 'Bát đầy đủ, thêm 2 quẩy',
      text: 'Cháo lòng 1 bát đầy đủ (lòng, dồi, tim, gan, huyết), thêm 2 cái quẩy',
    },
    {
      key: 'dia-doi',
      label: 'Bát cháo và đĩa dồi lòng chấm mắm tôm',
      text: 'Cháo lòng 1 bát, gọi thêm 1 đĩa nhỏ dồi và lòng luộc chấm mắm tôm',
    },
    {
      key: 'to-nho',
      label: 'Tô nhỏ, chỉ huyết và gan',
      text: 'Cháo lòng tô nhỏ chỉ có huyết và gan, không quẩy',
    },
    {
      key: 'sai-gon',
      label: 'Tô lớn Sài Gòn, thêm giò cháo quẩy',
      text: 'Cháo lòng tô lớn kiểu Sài Gòn, có lòng non, gan, huyết, thêm 1 cái giò cháo quẩy',
    },
  ],
  copy: {
    name: 'Cháo lòng',
    title: 'Cháo lòng bao nhiêu calo?',
    metaTitle: (span) =>
      `1 bát cháo lòng bao nhiêu calo? ${span} kcal tùy món ăn kèm`,
    description: (span) =>
      `Một bát cháo lòng đầy đủ khoảng 302 calo, ăn thêm hai cái quẩy là 653 calo. Xem cách tính cho bốn phần cháo từ ${span} calo.`,
    lead: (span) =>
      `Một tô nhỏ chỉ có huyết và gan khoảng 193 calo. Bát đầy đủ có thêm lòng, dồi và tim khoảng 302 calo khi chưa tính quẩy. Tính cả món gọi thêm, bốn phần cháo lòng dưới đây dao động từ ${span} calo.`,
    breakdownOf: 'day-du',
    breakdownLead:
      'Hai cái quẩy trong phần này nặng tổng cộng 120 g. Riêng quẩy đã nhiều calo hơn cả bát cháo. Nếu chia đôi phần quẩy với người ăn cùng, mỗi người ăn thêm khoảng 176 calo.',
    answers: [
      {
        question: '1 bát cháo lòng đầy đủ bao nhiêu calo?',
        answer:
          'Bát cháo có lòng, dồi, tim, gan và huyết trong ví dụ đầu tiên khoảng 302 calo. Hai cái quẩy thêm 351 calo, nâng tổng cả phần lên 653 calo. Ở bữa thứ hai, riêng bát cháo là 231 calo, còn đĩa dồi và lòng luộc chấm mắm tôm gọi thêm là 391 calo.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “cháo lòng bát vừa, thêm 1 cái quẩy, không dồi”, Kallo lo phần còn lại.',
  },
};
