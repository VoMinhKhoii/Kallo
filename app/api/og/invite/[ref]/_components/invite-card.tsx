import { KALLO_WORDMARK_D, KALLO_WORDMARK_VIEWBOX } from '@/lib/brand/kallo';
import { OG_COLORS } from '@/lib/seo/og/palette';

const nameSize = (name: string) => {
  if (name.length <= 12) return 148;
  return name.length <= 24 ? 112 : 84;
};

const NOTE = {
  display: 'block',
  maxWidth: 1040,
  fontSize: 56,
  lineHeight: 1.3,
  lineClamp: 2,
  color: OG_COLORS.textMuted,
};

export function InviteCard({
  above,
  name,
  below,
}: {
  above?: string;
  name: string;
  below?: string;
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        backgroundColor: OG_COLORS.wash,
        fontFamily: 'Lora',
        padding: '64px 80px 56px',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 20,
        }}
      >
        {above && <div style={NOTE}>{above}</div>}
        <div
          style={{
            display: 'block',
            maxWidth: 1040,
            fontSize: nameSize(name),
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
            lineClamp: 2,
            color: OG_COLORS.text,
          }}
        >
          {name}
        </div>
        {below && <div style={NOTE}>{below}</div>}
      </div>
      <svg
        width={129}
        height={48}
        viewBox={KALLO_WORDMARK_VIEWBOX}
        fill={OG_COLORS.text}
      >
        <path d={KALLO_WORDMARK_D} />
      </svg>
    </div>
  );
}
