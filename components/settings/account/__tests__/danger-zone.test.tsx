// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { DangerZone } from '../danger-zone';
import type { DeleteProblem } from '../use-account-actions';

function renderZone(
  overrides: Partial<{
    managementUrl: string | null;
    problem: DeleteProblem | null;
  }> = {}
) {
  const props = {
    onDelete: vi.fn(),
    onDismissProblem: vi.fn(),
    deleting: false,
    managementUrl: null,
    problem: null,
    ...overrides,
  };
  const view = render(<DangerZone {...props} />);
  return { props, view };
}

async function openDialog() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'deleteAction' }));
  return user;
}

it('keeps a subscription reminder when there is no management link', async () => {
  renderZone();
  await openDialog();

  expect(screen.getByText('deleteSubscriptionReminder')).toBeInTheDocument();
  expect(
    screen.queryByText('deleteManageSubscription')
  ).not.toBeInTheDocument();
});

it('shows the full warning and link when a management link exists', async () => {
  renderZone({ managementUrl: 'https://billing.example.invalid' });
  await openDialog();

  expect(screen.getByText('deleteSubscriptionWarning')).toBeInTheDocument();
  expect(screen.getByText('deleteManageSubscription')).toBeInTheDocument();
  expect(
    screen.queryByText('deleteSubscriptionReminder')
  ).not.toBeInTheDocument();
});

it('keeps the typed word and shows an unconfirmed failure above the actions', async () => {
  const { props, view } = renderZone();
  const user = await openDialog();
  const field = screen.getByRole('textbox');
  await user.type(field, 'deleteConfirmWord');
  await user.click(screen.getByRole('button', { name: 'deleteConfirmAction' }));
  expect(props.onDelete).toHaveBeenCalledTimes(1);

  view.rerender(<DangerZone {...props} problem="unconfirmed" />);

  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('deleteError');
  expect(screen.getByRole('textbox')).toHaveValue('deleteConfirmWord');
  expect(
    screen.getByRole('button', { name: 'deleteConfirmAction' })
  ).toBeEnabled();
  expect(
    alert.compareDocumentPosition(
      screen.getByRole('button', { name: 'deleteConfirmAction' })
    ) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

it.each([
  ['checkFailed', 'deleteCheckFailed'],
  ['accountChanged', 'deleteAccountChanged'],
] as const)('names a blocked repeat (%s)', async (problem, copy) => {
  renderZone({ problem });
  await openDialog();

  expect(screen.getByRole('alert')).toHaveTextContent(copy);
});

it('clears the failure when the dialog closes', async () => {
  const { props } = renderZone({ problem: 'unconfirmed' });
  const user = await openDialog();

  await user.click(screen.getByRole('button', { name: 'deleteCancel' }));

  expect(props.onDismissProblem).toHaveBeenCalledTimes(1);
});
