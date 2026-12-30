import { Children, type CSSProperties, type PropsWithChildren } from 'react';

const height = 58;
const inset = 4;
const button = 56;
const well = button + inset;
const cap = height / 2 - inset;
const radius = button / 2 + inset;
const lift = Math.sqrt((cap + radius + inset) ** 2 - (cap + well / 2) ** 2);
const shoulder = 22;
const centerY = height / 2 - lift;
const dy = shoulder - centerY;
const span = Math.sqrt((shoulder + radius) ** 2 - dy ** 2);
const tangentX = (span * radius) / (shoulder + radius);
const tangentY = centerY + (dy * radius) / (shoulder + radius);
const maxWidth = 420;
const middle = 2;
export const mobileTabFrame =
  'shrink-0 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] md:hidden';
const profile = [
  `M${-maxWidth / 2} 0 H${-span}`,
  `A${shoulder} ${shoulder} 0 0 1 ${-tangentX} ${tangentY}`,
  `A${radius} ${radius} 0 0 0 ${tangentX} ${tangentY}`,
  `A${shoulder} ${shoulder} 0 0 1 ${span} 0`,
  `H${maxWidth / 2} V${height} H${-maxWidth / 2} Z`,
].join(' ');

const railStyle = {
  maxWidth,
  height,
  marginTop: lift - height / 2 + button / 2,
  '--well': `${well}px`,
  '--pitch': `calc((100% + ${well - 2 * inset}px) / 6)`,
} as CSSProperties;

function targetStyle(slot: number, current: number): CSSProperties | undefined {
  if (slot === middle) {
    return {
      width: button,
      height: button,
      transform: `translateY(-${lift}px)`,
    };
  }
  if (current < 0) return;
  if (slot === current) return { width: 'max(100%, 200% - var(--well))' };
  if (Math.abs(slot - current) === 1)
    return { width: 'min(100%, var(--well))' };
}

export function MobileTabRail({
  children,
  current,
}: PropsWithChildren<{ current: number }>) {
  const offset = current - middle;
  return (
    <div className="relative isolate mx-auto" style={railStyle}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 drop-shadow-[0_5px_10px_rgb(20_20_19/0.09)] dark:drop-shadow-none"
      >
        <svg
          viewBox={`${-maxWidth / 2} 0 ${maxWidth} ${height}`}
          preserveAspectRatio="xMidYMid slice"
          className="size-full overflow-hidden rounded-full fill-popover"
        >
          <path d={profile} />
        </svg>
      </div>
      {current >= 0 && (
        <span
          key={Math.sign(offset)}
          aria-hidden="true"
          data-tab-selection=""
          className="pointer-events-none absolute -translate-x-1/2 rounded-full bg-kallo-hover motion-safe:transition-[left] motion-safe:duration-200 motion-safe:ease-out dark:bg-(--kallo-chart-muted)"
          style={{
            top: inset,
            bottom: inset,
            width: 'calc(2 * var(--pitch) - var(--well))',
            left: `calc(50% + ${offset} * var(--pitch))`,
          }}
        />
      )}
      {children ? (
        <ul
          className="relative grid h-full place-items-center justify-center"
          style={{ gridTemplateColumns: 'repeat(5, var(--pitch))' }}
        >
          {Children.map(children, (child, index) => (
            <li
              className="flex size-full items-center justify-center"
              style={targetStyle(index, current)}
            >
              {child}
            </li>
          ))}
        </ul>
      ) : (
        <span
          className="absolute top-1/2 left-1/2 -translate-1/2 rounded-full bg-kallo-track"
          style={targetStyle(middle, current)}
        />
      )}
    </div>
  );
}
