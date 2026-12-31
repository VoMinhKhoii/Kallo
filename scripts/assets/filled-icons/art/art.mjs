import { compose, layer, paths, stroke } from '../geometry/geometry.mjs';
import { crossedOut } from './crossed-out.mjs';
import { communication } from './families/communication.mjs';
import { dates } from './families/dates.mjs';
import { devices } from './families/devices.mjs';
import { hardware } from './families/hardware.mjs';
import { layout } from './families/layout.mjs';
import { media } from './families/media.mjs';
import { organize } from './families/organize.mjs';
import { people } from './families/people.mjs';
import { symbols } from './families/symbols.mjs';
import { weather } from './families/weather.mjs';
import { files } from './files.mjs';
import { frames } from './frames.mjs';
import { controls } from './interface.mjs';
import { kallo } from './kallo.mjs';
import { marks } from './marks.mjs';
import { stationery } from './stationery.mjs';
import { commerce } from './subjects/commerce.mjs';
import { food } from './subjects/food.mjs';
import { health } from './subjects/health.mjs';
import { household } from './subjects/household.mjs';
import { nature } from './subjects/nature.mjs';
import { places } from './subjects/places.mjs';
import { recreation } from './subjects/recreation.mjs';
import { toolsArt } from './subjects/tools.mjs';
import { travel } from './subjects/travel.mjs';
import { vehicles } from './subjects/vehicles.mjs';

export function designs(icons) {
  const recipes = new Map();
  function add(names, method, paint) {
    for (const name of names.trim().split(/\s+/)) {
      if (recipes.has(name)) throw new Error('Duplicate design ' + name);
      recipes.set(name, { method, paint });
    }
  }
  add.group = (base, suffixes, method, paint) =>
    add(
      suffixes
        .split(' ')
        .map((id) => base + '-' + id)
        .join(' '),
      method,
      paint
    );
  const byName = new Map(icons.map((icon) => [icon.name, icon]));
  add.base = (name) => {
    const icon = byName.get(name);
    const recipe = recipes.get(name);
    if (!icon || !recipe) throw new Error('Missing base design ' + name);
    return recipe.paint(paths(icon), icon);
  };
  add.overlay = (base, parts, width = 2.3) => {
    for (const [suffix, indices] of Object.entries(parts)) {
      add(base + '-' + suffix, 'layered', (p) =>
        layer(
          add.base(base),
          stroke(
            indices.map((i) => p[i]),
            width
          )
        )
      );
    }
  };
  kallo(add);
  marks(add);
  dates(add);
  files(add);
  frames(add);
  controls(add);
  recreation(add);
  toolsArt(add);
  health(add);
  nature(add);
  travel(add);
  vehicles(add);
  household(add);
  places(add);
  organize(add);
  symbols(add);
  commerce(add);
  hardware(add);
  food(add);
  media(add);
  weather(add);
  devices(add);
  layout(add);
  people(add);
  communication(add);
  stationery(add);
  crossedOut(add);
  const offBases = { 'headphone-off': 'headphones', 'volume-off': 'volume-2' };
  for (const { name } of icons) {
    if (!name.endsWith('-off') || recipes.has(name)) continue;
    const base = offBases[name] ?? name.slice(0, -4);
    const slash =
      name === 'phone-off' || name === 'mouse-pointer-2-off'
        ? 'M22 2L2 22'
        : 'M2 2L22 22';
    if (!recipes.has(base)) throw new Error('Missing base for ' + name);
    add(name, 'layered', () => layer(add.base(base), stroke(slash, 2.35), 1.5));
  }
  return recipes;
}

export function draw(icon, recipe) {
  return { ...icon, method: recipe.method, d: compose(icon, recipe.paint) };
}
