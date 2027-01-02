import type { ToolCopy } from '../../types';
import { SOURCES } from '../sources';

export const bmiCopy: ToolCopy = {
  name: 'BMI calculator',
  blurb: 'BMI with both the WHO and the Asian cut-offs.',
  metaTitle: 'Asian BMI Calculator (Asia-Pacific and WHO Cut-Offs)',
  description:
    'Calculate your adult BMI once. Compare WHO and Asia-Pacific ranges, Korean and Malaysian BMI categories and Singapore’s health risk bands.',
  title: 'BMI calculator',
  lead: 'Enter your height and weight to compare adult BMI ranges in South Korea, Malaysia and Singapore alongside the WHO and Asia-Pacific ranges. Body mass index (BMI) helps screen for health risks. It cannot diagnose a condition.',
  sections: [
    {
      heading: 'How do Korean, Malaysian and Singapore BMI ranges compare?',
      paragraphs: [
        'At 170 cm and 75 kg, your BMI is 26.0. That falls in the obesity range in South Korea, the overweight range in Malaysia and the moderate risk range in Singapore.',
        'South Korea and Malaysia both use 23 as the overweight threshold for adults. The Korean obesity range starts at 25 and the Malaysian range starts at 27.5.',
        'Singapore’s chart describes the risk of weight-related health problems. From 18.5 up to 23 the risk is low, from 23 up to 27.5 it is moderate, and from 27.5 it is high. A BMI below 18.5 falls in the underweight range.',
        'These charts use the same BMI cut-offs for adult women and men. The calculator checks your BMI before rounding it for display.',
      ],
    },
    {
      heading: 'The formula',
      paragraphs: [
        'BMI = weight in kg ÷ (height in metres)². At 175 cm and 74 kg: 74 ÷ (1.75 × 1.75) = 24.2.',
      ],
    },
    {
      heading: 'Two sets of cut-offs',
      paragraphs: [
        'The WHO international bands: under 18.5 underweight, 18.5 to 24.9 normal, 25 to 29.9 overweight, 30 and over obese.',
        "People of Asian descent tend to carry more body fat, and develop type 2 diabetes and heart disease, at a lower BMI. The Asia-Pacific bands proposed by WHO's Western Pacific office in 2000 put overweight at 23 and obese at 25. Hospitals in Vietnam use them, as do health services in several other Asian countries. A 2004 WHO expert consultation kept the international bands for global comparison but added 23 and 27.5 as action points for Asian populations.",
        'The 175 cm, 74 kg person above is "normal" by WHO and "overweight" by the Asia-Pacific bands. Neither is wrong; they answer different questions.',
      ],
    },
    {
      heading: 'What BMI misses',
      paragraphs: [
        'BMI cannot tell muscle from fat, so strong, muscular people often read as overweight. It says nothing about where fat sits, and fat around the waist carries more risk than fat on the hips. A waist measurement is a useful second check: the same Asia-Pacific report puts the risk line at 90 cm for men and 80 cm for women.',
        'It is also not meant for children, pregnancy, or older adults losing muscle; those need different charts.',
      ],
    },
    {
      heading: 'If you want to change it',
      paragraphs: [
        'BMI only moves when your weight does, and weight moves with calories over weeks. The TDEE calculator gives your maintenance; the calorie deficit calculator gives a daily target and a date. Then the work is knowing what you actually eat.',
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
