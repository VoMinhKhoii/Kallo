import type { ComponentType, SVGProps } from 'react';

export type FilledIconProps = Omit<
  SVGProps<SVGSVGElement>,
  | 'children'
  | 'dangerouslySetInnerHTML'
  | 'fill'
  | 'stroke'
  | 'strokeWidth'
  | 'viewBox'
> & {
  size?: number | string;
  title?: string;
};

export type FilledIcon = ComponentType<FilledIconProps>;

export function renderFilledIcon(
  { size = 24, title, ...attrs }: FilledIconProps,
  path: string
) {
  const labelled = Boolean(
    title || attrs['aria-label'] || attrs['aria-labelledby']
  );
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="none"
      aria-hidden={labelled ? undefined : true}
      role={labelled ? 'img' : undefined}
      {...attrs}
    >
      {title && <title>{title}</title>}
      <path fillRule="evenodd" d={path} />
    </svg>
  );
}
