import { escapeMarkup, standalone } from '../export/markup.mjs';

const $ = (selector) => document.querySelector(selector);

export function svg(icon, size, outline = false) {
  const shape = outline
    ? `fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" data-original>${icon.outline}`
    : `fill="currentColor"><path fill-rule="evenodd" d="${icon.d}"/>`;
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" ${shape}</svg>`;
}

function figure(icon, px, label, outline = false) {
  return `<figure>${svg(icon, px, outline)}<figcaption>${label}</figcaption></figure>`;
}

let dismiss;
async function copy(source, type) {
  try {
    await navigator.clipboard.writeText(source);
    clearTimeout(dismiss);
    const status = $('#status');
    ($('#detail').open ? $('#detail') : document.body).append(status);
    status.textContent = type + ' copied';
    dismiss = setTimeout(() => {
      status.textContent = '';
    }, 1800);
  } catch {
    const area = $('#manual textarea');
    area.value = source;
    $('#manual').showModal();
    area.focus();
    area.select();
  }
}

function snippet(language, usage, imports, copyIcon) {
  const row = document.createElement('div');
  row.className = 'snippet';
  row.innerHTML = `<div><strong>${language}</strong><code>${escapeMarkup(usage)}</code></div>
    <button aria-label="Copy ${language} code" title="Copy code with import">${copyIcon}</button>`;
  row.querySelector('button').onclick = () =>
    copy(imports + '\n\n' + usage, language);
  return row;
}

function optional(selector, text) {
  const el = $(selector);
  el.hidden = !text;
  el.textContent = text;
}

export function inspector(license, copyIcon) {
  const notice = escapeMarkup(license);
  const compact = matchMedia('(max-width:880px)');
  const samples = [14, 18, 20, 24, 32].map((px) => {
    const button = document.createElement('button');
    button.value = String(px);
    button.setAttribute('aria-label', `Use ${px} px`);
    button.innerHTML = `<span>${px} px</span>`;
    $('#strip').append(button);
    return button;
  });
  function move() {
    if (!compact.matches && $('#detail').open) $('#detail').close();
    $(compact.matches ? '#detail' : '#dock').append($('#inspector'));
  }
  move();
  compact.onchange = move;
  for (const id of ['detail', 'license', 'manual'])
    $('#close-' + id).onclick = () => $('#' + id).close();
  $('#notices').onclick = () => $('#license').showModal();

  return (icon, size, open = false) => {
    if (!icon) return;
    const {
      name,
      web,
      mobile,
      webFilled,
      mobileFilled,
      dart,
      react,
      aliases,
      method,
      review,
    } = icon;
    $('#selected').textContent =
      name[0].toUpperCase() + name.slice(1).replaceAll('-', ' ');
    const label = $(`#method option[value="${method}"]`).textContent;
    $('#meta').textContent = [
      label,
      web && (webFilled ? 'Web fill' : 'Web outline'),
      mobile && (mobileFilled ? 'Flutter fill' : 'Flutter outline'),
    ]
      .filter(Boolean)
      .join(' · ');
    $('#large').innerHTML =
      figure(icon, 88, 'Lucide', true) + figure(icon, 88, 'Kallo Filled');
    for (const sample of samples) {
      sample.setAttribute('aria-pressed', String(sample.value === size));
      sample.querySelector('svg')?.remove();
      sample.insertAdjacentHTML('afterbegin', svg(icon, sample.value));
    }
    optional('#note', review);
    optional(
      '#aliases',
      aliases.length ? 'Also known as ' + aliases.join(', ') : ''
    );
    $('#snippets').replaceChildren(
      snippet(
        'React',
        `<${react} size={${size}} />`,
        `import { ${react} } from '@kallo/icons';`,
        copyIcon
      ),
      snippet(
        'Flutter',
        `const Icon(FilledIcons.${dart}, size: ${size})`,
        "import 'package:kallo_icons/kallo_icons.dart';",
        copyIcon
      )
    );
    const source = standalone(icon.d, notice);
    $('#copy-svg').onclick = () => copy(source, 'SVG');
    $('#download').onclick = () => {
      const link = document.createElement('a');
      link.download = name + '.svg';
      link.href = URL.createObjectURL(
        new Blob([source], { type: 'image/svg+xml' })
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
    if (open && compact.matches) {
      $('#detail').showModal();
      $('#detail').scrollTop = 0;
    }
  };
}
