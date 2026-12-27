// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedbackPanel } from '../feedback-panel';
import { MAX_BYTES } from '../use-feedback-form';

const UPLOAD = '/api/v1/feedback/screenshot';
const REPORT = '/api/v1/feedback';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

type Answer = () => Response | Promise<Response>;

const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status });
const failure = (status: number, code: string) => () =>
  json(status, { error: { code } });
const dropped: Answer = () => Promise.reject(new TypeError('Failed to fetch'));

let uploads: Answer[];
let reports: Answer[];
let uploaded: number;
let sent: Record<string, unknown>[];

function image(name = 'plan.png', size = 3) {
  const file = new File(['png'], name, { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

const textbox = () => screen.getByRole('textbox');
const button = (name: string) => screen.getByRole('button', { name });
const write = (value: string) =>
  fireEvent.change(textbox(), { target: { value } });

function pick(file: File) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('no file input');
  fireEvent.change(input, { target: { files: [file] } });
}

async function press(name: string) {
  await act(async () => {
    fireEvent.click(button(name));
  });
}

beforeEach(() => {
  uploads = [];
  reports = [];
  uploaded = 0;
  sent = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === UPLOAD) {
        uploaded += 1;
        const answer = uploads.shift();
        return answer ? answer() : json(200, { path: `me/${uploaded}.png` });
      }
      expect(url).toBe(REPORT);
      sent.push(JSON.parse(String(init.body)));
      const answer = reports.shift();
      return answer ? answer() : json(200, { id: 'stored' });
    })
  );
  render(<FeedbackPanel />);
  write('The yearly price is missing.');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a screenshot over 5 MB', () => {
  beforeEach(() => pick(image('large.png', MAX_BYTES + 1)));

  it('is not attached, and the report can go without it', async () => {
    expect(screen.getByRole('alert')).toHaveTextContent('screenshotTooLarge');
    expect(button('addScreenshot')).toBeEnabled();

    await press('submitWithoutScreenshot');

    expect(uploaded).toBe(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toHaveProperty('screenshotPath');
  });

  it('gives way to a smaller image', async () => {
    pick(image());

    expect(screen.queryByRole('alert')).toBeNull();
    await press('submit');
    expect(sent[0]).toMatchObject({ screenshotPath: 'me/1.png' });
  });

  it('does not hide why sending without it then failed', async () => {
    reports = [dropped];

    await press('submitWithoutScreenshot');

    expect(screen.getByRole('alert')).toHaveTextContent('unconfirmedError');
  });
});

describe('a screenshot that will not upload', () => {
  beforeEach(() => pick(image()));

  it.each([
    ['the service is down', failure(503, 'STORAGE_PAUSED')],
    ['the connection drops', dropped],
    ['uploads are limited', failure(429, 'RATE_LIMITED')],
  ])(
    'blames the upload when %s and retries it on Send',
    async (_why, answer) => {
      uploads = [answer];

      await press('submit');

      expect(screen.getByRole('alert')).toHaveTextContent('uploadError');
      expect(screen.getByText('plan.png')).toBeInTheDocument();
      expect(textbox()).toHaveValue('The yearly price is missing.');
      expect(sent).toHaveLength(0);

      await press('submit');

      expect(uploaded).toBe(2);
      expect(sent).toHaveLength(1);
      expect(screen.getByText('successTitle')).toBeInTheDocument();
    }
  );

  it('clears the error when the screenshot is removed', async () => {
    uploads = [dropped];
    await press('submit');

    await press('removeScreenshot');

    expect(screen.queryByRole('alert')).toBeNull();
    await press('submit');
    expect(uploaded).toBe(1);
    expect(sent[0]).not.toHaveProperty('screenshotPath');
  });
});

describe('while a report is on its way', () => {
  it('locks the draft, shows progress on Send and sends what was on screen', async () => {
    let release: (res: Response) => void = () => undefined;
    uploads = [
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    ];
    pick(image());
    await press('submit');

    const send = button('submit');
    expect(send).toBeDisabled();
    expect(send).toHaveAttribute('aria-busy', 'true');
    expect(send.querySelector('.animate-spin')).not.toBeNull();
    expect(document.querySelectorAll('.animate-spin')).toHaveLength(1);
    expect(textbox()).toHaveAttribute('readonly');
    expect(button('removeScreenshot')).toBeDisabled();

    await press('types.idea');
    write('Something else');
    pick(image('other.png'));
    await press('removeScreenshot');
    await press('submit');

    expect(button('types.bug')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('plan.png')).toBeInTheDocument();

    await act(async () => release(json(200, { path: 'me/1.png' })));

    expect(uploaded).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      type: 'bug',
      message: 'The yearly price is missing.',
      screenshotPath: 'me/1.png',
    });
  });

  it('unlocks the same draft after a failure', async () => {
    reports = [dropped];
    await press('submit');

    expect(button('submit')).toBeEnabled();
    expect(textbox()).not.toHaveAttribute('readonly');
    await press('types.idea');
    expect(button('types.idea')).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('a report that did not go through', () => {
  it.each([
    ['the connection drops', dropped, 'unconfirmedError'],
    ['the server fails', failure(500, 'INTERNAL'), 'unconfirmedError'],
    [
      'the hourly limit is reached',
      failure(429, 'RATE_LIMITED'),
      'rateLimitError',
    ],
    ['the server refuses it', failure(400, 'VALIDATION_FAILED'), 'error'],
  ])('says so when %s', async (_why, answer, message) => {
    reports = [answer];

    await press('submit');

    expect(screen.getByRole('alert').textContent).toBe(message);
    expect(textbox()).toHaveValue('The yearly price is missing.');
  });

  it('retries the identical report and screenshot', async () => {
    reports = [dropped];
    pick(image());

    await press('submit');
    await press('submit');

    expect(uploaded).toBe(1);
    expect(sent).toHaveLength(2);
    expect(sent[0].reportId).toMatch(UUID);
    expect(sent[1]).toEqual(sent[0]);
  });

  it.each([
    ['message', () => write('Another message')],
    ['topic', () => press('types.idea')],
    ['screenshot', async () => pick(image())],
  ])('takes a new id when the %s changes', async (_what, change) => {
    reports = [dropped];
    await press('submit');

    await act(async () => {
      await change();
    });
    await press('submit');

    expect(sent).toHaveLength(2);
    expect(sent[1].reportId).toMatch(UUID);
    expect(sent[1].reportId).not.toBe(sent[0].reportId);
  });

  it('takes a new id after a success, even for the same words', async () => {
    await press('submit');
    await press('sendAnother');
    write('The yearly price is missing.');
    await press('submit');

    expect(sent).toHaveLength(2);
    expect(sent[1].reportId).not.toBe(sent[0].reportId);
  });
});
