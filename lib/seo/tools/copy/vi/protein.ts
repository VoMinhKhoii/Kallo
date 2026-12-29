import type { ToolCopy } from '../../types';
import { SOURCES } from '../sources';

export const protein: ToolCopy = {
  name: 'Tính protein',
  blurb: 'Mỗi ngày cần bao nhiêu gram đạm theo cân nặng và mục tiêu.',
  metaTitle: 'Tính protein – mỗi ngày và mỗi bữa cần bao nhiêu đạm?',
  description:
    'Nhập cân nặng và chọn mục tiêu để ước tính lượng đạm mỗi ngày. Thử chia đều cho 2, 3, 4 hoặc 5 bữa để xem mỗi bữa có bao nhiêu gram đạm.',
  title: 'Tính protein',
  lead: 'Chọn mục tiêu và nhập cân nặng để ước tính lượng đạm mỗi ngày. Thay đổi số bữa để xem mỗi bữa có bao nhiêu gram đạm nếu chia đều.',
  sections: [
    {
      heading: 'Các mức khuyến nghị và nguồn gốc',
      paragraphs: [
        'Để khỏe mạnh bình thường, mức tối thiểu chính thức (RDA) là 0,8 g cho mỗi kg cân nặng mỗi ngày. Đây là mức để không bị thiếu đạm, không phải mức để tăng hay giữ cơ.',
        'Nếu bạn tập tạ hoặc tập thể thao đều, Hiệp hội Dinh dưỡng Thể thao Quốc tế (ISSN) khuyến nghị 1,4–2,0 g mỗi kg. Một phân tích tổng hợp 49 nghiên cứu năm 2018 (Morton và cộng sự) cho thấy trung bình ăn quá khoảng 1,6 g/kg thì cơ không tăng thêm, dù một số người vẫn hưởng lợi đến khoảng 2,2 g/kg.',
        'Khi ăn thâm hụt calo, đạm giúp giữ lại phần cơ bạn đang có. Với người đã tập tạ và khá gọn, ISSN gợi ý 2,3–3,1 g cho mỗi kg khối nạc (cân nặng trừ mỡ). Nhập tỷ lệ mỡ cơ thể để dùng khoảng này; nếu không nhập, công cụ tính theo cân nặng.',
      ],
    },
    {
      heading: 'Mỗi bữa cần bao nhiêu gram đạm?',
      paragraphs: [
        'Nếu mục tiêu là 120 g đạm mỗi ngày, chia đều cho 3 bữa thì mỗi bữa có 40 g, còn chia cho 4 bữa thì mỗi bữa có 30 g. Bạn cũng có thể ăn ít đạm hơn vào bữa sáng rồi ăn bù vào các bữa sau.',
        'Bạn nữ nặng 55 kg: khoảng 44 g mỗi ngày để khỏe bình thường, 77–110 g nếu tập đều (khoảng 88 g ở mức 1,6 g/kg).',
        'Bạn nam nặng 70 kg, mỡ 20%, đang siết cân: khối nạc 56 kg, nên khoảng 129–174 g đạm mỗi ngày.',
      ],
    },
    {
      heading: '88 g đạm trông như thế nào trong bữa ăn Việt?',
      paragraphs: [
        'Khoảng: 2 quả trứng buổi sáng (12 g), một tô phở bò có khoảng 70 g thịt (khoảng 18 g), 1 hộp sữa chua không đường (khoảng 4 g), bữa tối 150 g ức gà hoặc cá (khoảng 40 g) và 100 g đậu phụ sốt cà chua (khoảng 11 g). Phần còn lại đến từ cơm, sữa, các loại đậu. Chia đều cho 3–4 bữa sẽ tốt hơn dồn vào một bữa.',
      ],
    },
    {
      heading: 'Ăn nhiều đạm có hại thận không?',
      paragraphs: [
        'Với người trưởng thành khỏe mạnh, ăn trong các khoảng trên chưa được chứng minh là gây hại thận hay xương. Nếu bạn đã có bệnh thận, hãy hỏi bác sĩ trước khi tăng đạm. Giới hạn thực tế thường là tiền và cảm giác ngán, không phải sức khỏe.',
      ],
    },
  ],
  sources: [SOURCES.dri, SOURCES.issn, SOURCES.morton],
};
