import type { ToolCopy } from '../../types';
import { SOURCES } from '../sources';

export const bmiCopy: ToolCopy = {
  name: 'Tính BMI',
  blurb: 'Chỉ số BMI theo cả thang WHO và thang châu Á.',
  metaTitle: 'Tính BMI Chuẩn Châu Á Và WHO: Bạn Có Thừa Cân?',
  description:
    'Tính BMI cho người lớn, so sánh thang châu Á và WHO với cách phân loại ở Hàn Quốc, Malaysia và mức nguy cơ sức khỏe ở Singapore.',
  title: 'Tính BMI',
  lead: 'Nhập chiều cao và cân nặng để so sánh BMI theo thang châu Á, WHO và hướng dẫn của Hàn Quốc, Malaysia, Singapore. Chỉ số khối cơ thể (BMI) giúp sàng lọc nguy cơ ở người lớn. Chỉ số này không đủ để chẩn đoán bệnh.',
  sections: [
    {
      heading: 'Hàn Quốc, Malaysia và Singapore phân loại BMI thế nào?',
      paragraphs: [
        'Nếu bạn cao 1,70 m và nặng 75 kg, BMI của bạn là 26,0. Mức này thuộc nhóm béo phì theo thang Hàn Quốc, thừa cân theo thang Malaysia và nguy cơ trung bình theo thang Singapore.',
        'Hàn Quốc và Malaysia đều lấy BMI 23 làm ngưỡng thừa cân ở người lớn. Ngưỡng béo phì ở Hàn Quốc là 25, còn ở Malaysia là 27,5.',
        'Singapore phân nhóm theo nguy cơ mắc các bệnh liên quan đến cân nặng. BMI từ 18,5 đến dưới 23 là nguy cơ thấp, từ 23 đến dưới 27,5 là nguy cơ trung bình và từ 27,5 trở lên là nguy cơ cao. BMI dưới 18,5 thuộc nhóm gầy.',
        'Các thang này dùng chung ngưỡng BMI cho nam và nữ trưởng thành. Công cụ phân loại theo BMI trước khi làm tròn số để hiển thị.',
      ],
    },
    {
      heading: 'Cách tính BMI',
      paragraphs: [
        'BMI = cân nặng (kg) ÷ (chiều cao tính bằng mét)². Ví dụ cao 1,60 m, nặng 60 kg: 60 ÷ (1,6 × 1,6) = 23,4.',
      ],
    },
    {
      heading: 'Thang WHO và thang châu Á khác nhau thế nào?',
      paragraphs: [
        'Thang WHO quốc tế: dưới 18,5 là gầy, 18,5–24,9 bình thường, 25–29,9 thừa cân, từ 30 trở lên béo phì.',
        'Người châu Á thường có tỷ lệ mỡ cao hơn và mắc tiểu đường type 2, bệnh tim mạch ở mức BMI thấp hơn người châu Âu. Vì vậy năm 2000, Văn phòng WHO khu vực Tây Thái Bình Dương cùng IASO và IOTF đề xuất thang châu Á - Thái Bình Dương (hay gọi là thang IDI & WPRO): 18,5–22,9 bình thường, 23–24,9 thừa cân, từ 25 trở lên béo phì. Các bệnh viện ở Việt Nam dùng thang này.',
        'Người cao 1,60 m nặng 60 kg ở ví dụ trên là "bình thường" theo WHO nhưng "thừa cân" theo thang châu Á. Với chiều cao này, cân nặng bình thường theo thang châu Á là khoảng 47–59 kg.',
      ],
    },
    {
      heading: 'BMI không nói được gì?',
      paragraphs: [
        'BMI không phân biệt được cơ và mỡ, nên người tập tạ nhiều cơ hay bị xếp vào "thừa cân". BMI cũng không cho biết mỡ nằm ở đâu, trong khi mỡ bụng nguy hiểm hơn mỡ ở hông, đùi. Vòng eo là phép đo thứ hai nên làm: cùng báo cáo châu Á - Thái Bình Dương đặt ngưỡng nguy cơ ở 90 cm với nam và 80 cm với nữ.',
        'BMI cũng không dùng cho trẻ em, phụ nữ mang thai, hay người lớn tuổi đang mất cơ; các trường hợp này cần biểu đồ riêng.',
      ],
    },
    {
      heading: 'Muốn đưa BMI về mức bình thường',
      paragraphs: [
        'BMI chỉ thay đổi khi cân nặng thay đổi, mà cân nặng đi theo lượng calo qua nhiều tuần. Công cụ tính TDEE cho biết mức calo duy trì; công cụ tính thâm hụt calo cho số calo mỗi ngày và ngày dự kiến đạt mục tiêu. Việc còn lại là biết mình thật sự ăn bao nhiêu.',
      ],
    },
  ],
  sources: [
    SOURCES.asiaPacific,
    SOURCES.whoAsia,
    SOURCES.koreaBmi,
    SOURCES.malaysiaBmi,
    SOURCES.singaporeBmi,
  ],
};
