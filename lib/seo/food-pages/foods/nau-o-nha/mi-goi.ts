import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'nau-o-nha',
  meals: [
    {
      key: 'mi-xao',
      label: 'Indomie Mi Goreng 80 g với 1 trứng ốp la',
      text: '1 gói mì trộn Indomie Mi Goreng 80g nguyên gói, ăn thêm 1 quả trứng ốp la',
    },
    {
      key: 'hai-trung',
      label: 'Một gói Hảo Hảo với 2 trứng',
      text: '1 gói Hảo Hảo tôm chua cay 75g, đập thêm 2 quả trứng gà, ăn cả mì lẫn nước',
    },
    {
      key: 'bo-gia-vi',
      label: 'Mì luộc với cải thìa, bỏ hết gia vị',
      text: 'Một vắt mì ăn liền cân khô 65g, luộc với 100g cải thìa, bỏ hết các gói gia vị và dầu, ăn cái bỏ nước',
    },
    {
      key: 'hai-goi',
      label: 'Hai vắt mì với trứng và cải thìa',
      text: 'Hai vắt mì ăn liền cân khô tổng cộng 130g, luộc với 100g cải thìa và một quả trứng gà, không dùng gói gia vị hay dầu',
    },
  ],
  copy: {
    name: 'Mì gói',
    title: 'Mì gói bao nhiêu calo?',
    metaTitle: (span) =>
      `Mì gói bao nhiêu calo? ${span} kcal, 4 lần nấu mì thật`,
    description: (span) =>
      `Bốn bữa mì gói từ ${span} calo. So sánh mì trộn Indomie Mi Goreng 80 g có và không có trứng ốp la, mì Hảo Hảo hai trứng và mì luộc với cải thìa.`,
    lead: (span) =>
      `Bốn bữa mì dưới đây có khoảng ${span} calo. Riêng một gói mì trộn Indomie Mi Goreng 80 g, Kallo ước tính khoảng 353 calo. Thêm một quả trứng ốp la, cả đĩa khoảng 468 calo.`,
    breakdownOf: 'mi-xao',
    breakdownLead:
      'Phần mì 80 g đã tính cả gia vị trong gói. Trứng gà thêm khoảng 71 calo và 5 g dầu dùng để chiên trứng thêm 44 calo.',
    answers: [
      {
        question: '1 gói mì trộn Indomie bao nhiêu calo?',
        answer:
          'Một gói Indomie Mi Goreng 80 g có khoảng 353 calo theo ước tính của Kallo. Hai gói cùng loại khoảng 705 calo trước khi thêm trứng. Kallo dùng dữ liệu mì ăn liền của USDA. Nếu trên bao bì ghi năng lượng cho cả gói, bạn có thể dùng số đó mà không cần cộng lại dầu và sốt đi kèm.',
      },
    ],
    tryLine:
      'Gõ vào Kallo như khi kể lại bữa ăn: “1 gói mì, 1 trứng, bỏ nửa gói dầu”, Kallo lo phần còn lại.',
  },
};
