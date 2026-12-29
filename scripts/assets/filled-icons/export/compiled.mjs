import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { designs } from '../art/art.mjs';
import { reactName, syncRuntime } from './runtime.mjs';

export async function compiled(icons, plans = designs(icons)) {
  const library =
    await import('../../../../components/shared/filled-icons/filled-icons.ts');
  const variants = icons.map((icon) => {
    const Component = library[reactName(icon)];
    if (!Component) throw new Error('Missing React export for ' + icon.name);
    const markup = renderToStaticMarkup(createElement(Component));
    const d = markup.match(/\bd="([MLHVCQZ0-9 .-]+)"/)?.[1];
    if (!d || !/^M[^M]+Z(?:M[^M]+Z)*$/.test(d))
      throw new Error('Invalid filled path for ' + icon.name);
    return { ...icon, method: plans.get(icon.name).method, d };
  });
  syncRuntime(variants);
  return variants;
}
