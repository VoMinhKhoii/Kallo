// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { TOOL_UI } from '@/lib/seo/tools/content';
import { ToolCalculator } from '../tool-calculator';

function calculator() {
  render(<ToolCalculator locale="en" slug="bmi-calculator" ui={TOOL_UI.en} />);
}

function setField(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('uses the visible feet and inches even before the first height edit', () => {
  calculator();
  fireEvent.click(screen.getByLabelText('Imperial'));
  expect(screen.getByLabelText('Height (ft)')).toHaveValue('5');
  expect(screen.getByLabelText('Height (in)')).toHaveValue('9');
  setField('Weight (lb)', '186');
  expect(screen.getByText('Moderate risk')).toBeInTheDocument();
  expect(screen.getByText('Malaysia').nextElementSibling).toHaveTextContent(
    'Overweight'
  );
  setField('Height (in)', '');
  setField('Height (in)', '9');
  expect(screen.getByText('Moderate risk')).toBeInTheDocument();
  setField('Height (ft)', '');
  expect(screen.queryByText('Malaysia')).toBeNull();
});

it('uses the visible pounds without overwriting the original metric inputs', () => {
  calculator();
  setField('Weight (kg)', '99.8');
  setField('Height (cm)', '190.5');
  expect(screen.getByText('High risk')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Imperial'));
  expect(screen.getByLabelText('Weight (lb)')).toHaveValue('220');
  expect(screen.getByText('Moderate risk')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Metric'));
  expect(screen.getByLabelText('Weight (kg)')).toHaveValue('99.8');
  expect(screen.getByText('High risk')).toBeInTheDocument();
});
