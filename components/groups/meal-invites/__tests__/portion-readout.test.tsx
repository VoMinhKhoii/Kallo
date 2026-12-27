// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';
import { PortionReadout } from '@/components/groups/meal-invites/portion-readout';
import en from '@/messages/en/groups.json';
import viGroups from '@/messages/vi/groups.json';

vi.unmock('next-intl');

it.each([
  ['en', en, 'Shared out 65%', 'You 35%'],
  ['vi', viGroups, 'Đã chia 65%', 'Bạn 35%'],
] as const)(
  'shows both shares of an uneven split in %s',
  (locale, groups, rest, mine) => {
    render(
      <NextIntlClientProvider
        locale={locale}
        messages={{ groups }}
        timeZone="UTC"
      >
        <PortionReadout factor={0.35} />
      </NextIntlClientProvider>
    );

    expect(screen.getByText(rest)).toBeInTheDocument();
    expect(screen.getByText(mine)).toBeInTheDocument();
  }
);
