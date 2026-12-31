import { names, normalize } from '../export/names.mjs';
import { inspector, svg } from './inspector.mjs';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const { icons, version, license, fontLicense } = JSON.parse(
  $('#payload').textContent
);
const byName = new Map(icons.map((icon) => [icon.name, icon]));
const outline = (name) => svg(byName.get(name), 18, true);
const format = (n) => n.toLocaleString('en-US');

$('#credit').textContent = `${format(icons.length)} icons · Lucide ${version}`;
$('#icon-license').textContent = license;
$('#font-license').textContent = fontLicense;
for (const el of $$('[data-icon]')) el.innerHTML = outline(el.dataset.icon);
const inspect = inspector(license, outline('copy'));

const color = $('#color');
const root = document.documentElement;
function tint(value) {
  root.style.setProperty('--glyph', value);
  $('#reset-color').hidden = !value;
  if (!value)
    color.value = getComputedStyle(root).getPropertyValue('--text').trim();
}
function theme(dark) {
  root.toggleAttribute('data-dark', dark);
  $('#theme').setAttribute('aria-pressed', String(dark));
  $('#theme').innerHTML = outline(dark ? 'sun' : 'moon');
  if ($('#reset-color').hidden) tint('');
}
color.oninput = () => tint(color.value);
$('#reset-color').onclick = () => tint('');
$('#theme').onclick = () => theme(!root.hasAttribute('data-dark'));
theme(matchMedia('(prefers-color-scheme: dark)').matches);

const scopes = {
  all: () => true,
  kallo: (icon) => icon.web || icon.mobile,
  filled: (icon) => icon.webFilled || icon.mobileFilled,
  review: (icon) => Boolean(icon.review),
};
for (const button of $$('#scope button')) {
  button.querySelector('span').textContent = format(
    icons.filter(scopes[button.value]).length
  );
}
const priority = ['house', 'pencil-line', 'apple', 'users'];
function order(icon) {
  const rank = priority.indexOf(icon.name);
  return rank >= 0 ? rank : scopes.kallo(icon) ? 4 : 5;
}
icons.sort((a, b) => order(a) - order(b));

const tiles = $('#tiles');
const size = $('#size');
const search = $('.search input');
const method = $('#method');
const limit = 60;
let page = 0;
let selected;
let matches = [];
const active = (group) => $(group + ' [aria-pressed=true]').value;
const resolve = names(icons);

function choose(name, open = false) {
  if (selected?.name !== name) $('#dock').scrollTop = 0;
  selected = byName.get(name);
  $('#dock').hidden = !selected;
  for (const tile of tiles.children)
    tile.setAttribute('aria-pressed', String(tile.dataset.name === name));
  inspect(selected, size.value, open);
}

function layout() {
  const large = active('#view') === 'pair' && Number(size.value) > 32;
  tiles.style.setProperty('--cell', large ? '148px' : '127px');
  tiles.style.setProperty('--columns', large ? '2' : '3');
}

function resize() {
  layout();
  for (const glyph of tiles.querySelectorAll('svg')) {
    glyph.setAttribute('width', size.value);
    glyph.setAttribute('height', size.value);
  }
  inspect(selected, size.value);
}

function render() {
  layout();
  const px = Number(size.value);
  const view = active('#view');
  const pair = view === 'pair';
  const first = page * limit;
  const shown = matches.slice(first, first + limit);
  const total = matches.length;
  $('#empty').hidden = total > 0;
  $('#count').textContent = total
    ? `${format(first + 1)}–${format(first + shown.length)} of ${format(total)}`
    : '0 results';
  $('#legend').hidden = !total;
  $('#pair-label').hidden = !pair;
  $('.bottom').hidden = total <= limit;
  $('#page').textContent = `Page ${page + 1} of ${Math.ceil(total / limit)}`;
  for (const button of $$('[data-page]')) {
    const next = page + Number(button.dataset.page);
    button.disabled = next < 0 || next * limit >= total;
  }
  tiles.innerHTML = shown
    .map((icon) => {
      const line = view === 'fill' ? '' : svg(icon, px, true);
      const fill = view === 'line' ? '' : svg(icon, px);
      return `<button data-name="${icon.name}" title="${icon.name}"><span class="glyphs">${line}${fill}</span>
      <span class="tile-name">${icon.name}</span></button>`;
    })
    .join('');
  choose(shown.includes(selected) ? selected.name : shown[0]?.name);
}

function filter() {
  const query = normalize(resolve(search.value) ?? search.value);
  const inScope = scopes[active('#scope')];
  const rank = (icon) => {
    const keys = [icon.name, ...icon.aliases].map(normalize);
    return keys.includes(query)
      ? 0
      : keys.some((key) => key.startsWith(query))
        ? 1
        : keys.some((key) => key.includes(query))
          ? 2
          : 3;
  };
  matches = icons.filter(
    (icon) =>
      inScope(icon) && (method.value === 'all' || method.value === icon.method)
  );
  if (query)
    matches = matches
      .map((icon) => ({ icon, rank: rank(icon) }))
      .filter((hit) => hit.rank < 3)
      .sort((a, b) => a.rank - b.rank)
      .map((hit) => hit.icon);
  method.style.setProperty(
    '--select-width',
    method.selectedOptions[0].text.length + 'ch'
  );
  page = 0;
  $('#dock').scrollTop = 0;
  selected = matches[0];
  render();
  window.scrollTo(0, 0);
}

function press(button) {
  for (const sibling of button.parentElement.children)
    sibling.setAttribute('aria-pressed', String(sibling === button));
}
for (const button of $$('#view button'))
  button.onclick = () => {
    press(button);
    render();
  };
for (const button of $$('#scope button'))
  button.onclick = () => {
    press(button);
    filter();
  };
for (const button of $$('[data-page]'))
  button.onclick = () => {
    page += Number(button.dataset.page);
    render();
    window.scrollTo(0, 0);
  };
$('#weight').onchange = (event) => {
  const value = event.target.value;
  if (value === 'web') root.removeAttribute('data-weight');
  else root.dataset.weight = value;
};
method.onchange = filter;
size.onchange = resize;
$('#strip').onclick = (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  size.value = button.value;
  resize();
};
search.oninput = filter;
tiles.onclick = (event) => {
  const tile = event.target.closest('button');
  if (tile) choose(tile.dataset.name, true);
};
$('#clear').onclick = () => {
  search.value = '';
  method.value = 'all';
  press($('#scope button[value=all]'));
  filter();
  search.focus();
};
document.onkeydown = (event) => {
  if ($('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey)
    return;
  if (event.key === '/' && document.activeElement !== search) {
    event.preventDefault();
    search.focus();
    search.select();
  }
  if (
    event.key === 'Enter' &&
    document.activeElement === search &&
    matches.length
  ) {
    event.preventDefault();
    tiles.firstElementChild.focus();
    choose(tiles.firstElementChild.dataset.name, true);
  }
};
function openLink() {
  const name = resolve(location.hash.slice(1));
  search.value = name ?? '';
  method.value = 'all';
  press($('#scope button[value=all]'));
  filter();
  if (name) choose(name, true);
}
window.onhashchange = openLink;
openLink();
