export function recordLayoutShifts() {
  window.__layoutShifts = [];
  new PerformanceObserver((list) => {
    for (const { hadRecentInput, value, sources } of list.getEntries()) {
      if (hadRecentInput) continue;
      const [largest] = sources;
      const node = largest?.node;
      const element = node instanceof Element ? node : node?.parentElement;
      const classes = [...(element?.classList ?? [])].slice(0, 3);
      window.__layoutShifts.push({
        score: value,
        element: element
          ? `<${[element.localName, ...classes].join('.')}>`
          : 'an element since removed',
        text: element?.textContent.trim().replace(/\s+/g, ' ').slice(0, 40),
        movedPx: largest
          ? Math.round(largest.currentRect.top - largest.previousRect.top)
          : 0,
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
}
