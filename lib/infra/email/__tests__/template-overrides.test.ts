import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/infra/db/client', () => ({ db: {} }));

import {
  __resetTemplateOverridesForTests,
  applyTemplateOverride,
  type TemplateOverride,
} from '@/lib/infra/email/template-overrides';
import { authOtpEmail } from '@/lib/infra/email/templates/auth-otp';
import { launchWelcomeEmail } from '@/lib/infra/email/templates/launch';

function loader(entries: Record<string, TemplateOverride>) {
  return vi.fn(async () => new Map(Object.entries(entries)));
}

describe('admin-edited email templates', () => {
  let errorLog: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    __resetTemplateOverridesForTests();
    errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => errorLog.mockRestore());

  it('sends the edited version with the values filled in, escaped in HTML only', async () => {
    const load = loader({
      'launch_welcome:en': {
        subject: 'Number {{lucky_number}} <3',
        html: '<p>Your number: {{lucky_number}}</p>',
        text: 'Your number: {{lucky_number}}',
      },
    });
    const draft = launchWelcomeEmail('en', { luckyNumber: '<42>' });

    const message = await applyTemplateOverride(draft, { load });

    expect(message.subject).toBe('Number <42> <3');
    expect(message.html).toBe('<p>Your number: &lt;42&gt;</p>');
    expect(message.text).toBe('Your number: <42>');
  });

  it('keeps the built-in email when an edit drops a required placeholder', async () => {
    const load = loader({
      'auth_otp_signin:en': {
        subject: 'Your code',
        html: '<p>Open the app</p>',
        text: 'Your code is {{code}}',
      },
    });
    const draft = authOtpEmail('en', '123456', 'signin');

    const message = await applyTemplateOverride(draft, { load });

    expect(message).toBe(draft);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining('{{code}} is missing')
    );
  });

  it('only replaces the locale that was edited', async () => {
    const load = loader({
      'auth_otp_signin:vi': {
        subject: 'Mã {{code}}',
        html: '<p>{{code}}</p>',
        text: '{{code}}',
      },
    });
    const english = authOtpEmail('en', '123456', 'signin');

    expect(await applyTemplateOverride(english, { load })).toBe(english);
  });

  it('sends the built-in email when the edits cannot be loaded', async () => {
    const load = vi.fn(async () => {
      throw new Error('db down');
    });
    const draft = authOtpEmail('en', '123456', 'signin');

    expect(await applyTemplateOverride(draft, { load })).toBe(draft);
  });

  it('loads the edits once and reuses them for a minute', async () => {
    const load = loader({});
    const draft = authOtpEmail('en', '123456', 'signin');

    await applyTemplateOverride(draft, { load, now: 1_000 });
    await applyTemplateOverride(draft, { load, now: 2_000 });

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('leaves an email without a template key untouched and never loads', async () => {
    const load = loader({});
    const plain = { subject: 's', html: 'h', text: 't' };

    expect(await applyTemplateOverride(plain, { load })).toBe(plain);
    expect(load).not.toHaveBeenCalled();
  });
});
