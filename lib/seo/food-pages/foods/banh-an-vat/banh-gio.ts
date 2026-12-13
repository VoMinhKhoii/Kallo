import type { FoodContent } from '@/lib/seo/food-pages/types';

export const food: FoodContent = {
  group: 'banh-an-vat',
  meals: [
    {
      key: 'mot-cai',
      label: 'Một cái bánh giò, nhân thịt trứng cút',
      text: '1 cái bánh giò cỡ vừa nhân thịt băm, mộc nhĩ, 1 quả trứng cút',
    },
    {
      key: 'kem-cha',
      label: 'Bánh giò kèm 2 lát chả lụa',
      text: '1 cái bánh giò nhân thịt kèm 2 lát chả lụa, chấm tương ớt',
    },
    {
      key: 'hai-cai-nho',
      label: 'Hai cái nhỏ, không trứng',
      text: '2 cái bánh giò nhỏ nhân thịt băm mộc nhĩ, không có trứng',
    },
    {
      key: 'dac-biet',
      label: 'Bánh giò cỡ lớn, lạp xưởng',
      text: '1 cái bánh giò cỡ lớn khoảng 250g, nhân thịt băm, 2 quả trứng cút, lạp xưởng, nấm hương',
    },
  ],
  copy: {
    name: 'Bánh giò',
    title: 'Bánh giò bao nhiêu calo?',
    metaTitle: (span) =>
      `1 cái bánh giò bao nhiêu calo? ${span} kcal, có trứng cút`,
    description: (span) =>
      `Khoảng ${span} calo một lần ăn. Bốn phần bánh giò: một cái cỡ vừa có trứng cút, bánh giò kèm chả lụa, hai cái nhỏ không trứng và một cái cỡ lớn có lạp xưởng.`,
    lead: (span) =>
      `Từ khoảng ${span} calo. Cỡ bánh và số cái quyết định phần lớn con số; lạp xưởng hay chả lụa ăn kèm thêm phần còn lại. Dưới đây là bốn lần ăn thường gặp, mỗi lần gõ vào Kallo đúng như người ta vẫn kể.`,
    breakdownOf: 'dac-biet',
    breakdownLead:
      'Cái bánh giò cỡ lớn có lạp xưởng là 469 calo, gần gấp đôi một cái cỡ vừa có trứng cút (251). Lạp xưởng chỉ 16 g nhưng thêm 91 calo, còn hai quả trứng cút chỉ 28. Hai cái nhỏ không trứng cộng lại là 400.',
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “1 cái bánh giò nhân thịt, 1 ly sữa đậu nành”, Kallo lo phần còn lại.',
  },
};
