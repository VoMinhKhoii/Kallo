// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom');

const publicFile = (name: string) =>
  readFileSync(path.join(process.cwd(), 'public', name), 'utf8');
const offlineHtml = publicFile('offline.html');

const EN = {
  lang: 'en',
  title: "You're offline.",
  body: 'Reconnect to open this page.',
  retry: 'Try again',
};
const VI = {
  lang: 'vi',
  title: 'Bạn đang ngoại tuyến.',
  body: 'Kết nối lại để mở trang này.',
  retry: 'Thử lại',
};

function openOffline(pathname: string, language: string | undefined) {
  const errors: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error: Error) => errors.push(error.message));
  const { window } = new JSDOM(offlineHtml, {
    url: `https://kallo.fit${pathname}`,
    runScripts: 'dangerously',
    virtualConsole,
    beforeParse(target: Window) {
      Object.defineProperty(target.navigator, 'language', { value: language });
    },
  });
  const { document } = window;
  const text = (selector: string) =>
    document.querySelector(selector)?.textContent?.trim();
  return {
    window,
    errors,
    button: document.querySelector('button') as HTMLButtonElement,
    copy: {
      lang: document.documentElement.lang,
      title: text('h1'),
      body: text('p'),
      retry: text('button'),
    },
  };
}

describe('offline page', () => {
  it.each([
    ['/en/dashboard', 'en-US', EN],
    ['/vi/dashboard', 'vi-VN', VI],
    ['/vi/dashboard', 'en-US', VI],
    ['/en/dashboard', 'vi-VN', EN],
    ['/vi', 'en-US', VI],
    ['/dashboard', 'vi-VN', VI],
    ['/dashboard', 'en-US', EN],
    ['/dashboard/vi', 'en-US', EN],
    ['/video', 'en-US', EN],
    ['/', 'fr-FR', EN],
    ['/', undefined, EN],
  ])('%s in a %s browser', (pathname, language, expected) => {
    const page = openOffline(pathname, language);

    expect(page.copy).toEqual(expected);
    expect(page.window.document.querySelector('.art svg')).not.toBeNull();
    expect(page.errors).toEqual([]);
  });

  it('reloads the address the visitor asked for', () => {
    const page = openOffline('/vi/dashboard?date=2026-12-20#today', 'en-US');

    page.button.click();

    expect(page.errors).toEqual([
      expect.stringMatching(/not implemented: navigation/i),
    ]);
    expect(page.window.location.href).toBe(
      'https://kallo.fit/vi/dashboard?date=2026-12-20#today'
    );
  });

  it('gives retry a 44px target', () => {
    const page = openOffline('/en', 'en-US');

    expect(page.window.getComputedStyle(page.button).minHeight).toBe('44px');
  });
});

type CacheEntries = Map<string, Response>;
type WorkerEvent = Record<string, unknown>;

function startWorker(stores: Map<string, CacheEntries>) {
  const handlers: Record<string, (event: WorkerEvent) => void> = {};
  const network = vi.fn<(request: unknown) => Promise<Response>>();
  const skipWaiting = vi.fn();
  const claim = vi.fn();
  runInNewContext(publicFile('sw.js'), {
    Response,
    fetch: network,
    self: {
      addEventListener: (
        name: string,
        handler: (event: WorkerEvent) => void
      ) => {
        handlers[name] = handler;
      },
      skipWaiting,
      clients: { claim },
    },
    caches: {
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
      match: async (url: string) => {
        for (const store of stores.values()) {
          const hit = store.get(url);
          if (hit) return hit.clone();
        }
      },
      open: async (name: string) => {
        const store: CacheEntries = stores.get(name) ?? new Map();
        stores.set(name, store);
        return {
          addAll: async (urls: string[]) => {
            for (const url of urls) {
              store.set(
                url,
                new Response(url === '/offline.html' ? offlineHtml : url)
              );
            }
          },
        };
      },
    },
  });
  return {
    network,
    skipWaiting,
    claim,
    async run(name: 'install' | 'activate') {
      let work: unknown;
      handlers[name]?.({
        waitUntil: (promise: unknown) => {
          work = promise;
        },
      });
      await work;
    },
    async request(mode: string, method = 'GET') {
      let answer: Promise<Response> | undefined;
      handlers.fetch?.({
        request: { url: 'https://kallo.fit/vi/dashboard', mode, method },
        respondWith: (promise: Promise<Response>) => {
          answer = promise;
        },
      });
      return answer;
    },
  };
}

describe('offline worker', () => {
  it('replaces the page an earlier version cached', async () => {
    const stores = new Map<string, CacheEntries>([
      [
        'kallo-shell-v2',
        new Map([['/offline.html', new Response('old estimate promise')]]),
      ],
    ]);
    const worker = startWorker(stores);

    await worker.run('install');
    await worker.run('activate');
    worker.network.mockRejectedValue(new TypeError('connection lost'));

    expect([...stores.keys()]).toEqual(['kallo-shell-v3']);
    expect(worker.skipWaiting).toHaveBeenCalledOnce();
    expect(worker.claim).toHaveBeenCalledOnce();
    expect(await (await worker.request('navigate'))?.text()).toBe(offlineHtml);
  });

  it('caches only the offline page and brand icons', async () => {
    const stores = new Map<string, CacheEntries>();
    const worker = startWorker(stores);
    worker.network.mockResolvedValue(new Response('private dashboard'));

    await worker.run('install');
    const page = await worker.request('navigate');

    expect(await page?.text()).toBe('private dashboard');
    expect([...(stores.get('kallo-shell-v3')?.keys() ?? [])]).toEqual([
      '/offline.html',
      '/icon-192.png',
      '/icon-512.png',
      '/apple-icon.png',
    ]);
  });

  it('leaves data requests and writes to the network', async () => {
    const worker = startWorker(new Map());

    expect(await worker.request('cors')).toBeUndefined();
    expect(await worker.request('navigate', 'POST')).toBeUndefined();
    expect(worker.network).not.toHaveBeenCalled();
  });
});
