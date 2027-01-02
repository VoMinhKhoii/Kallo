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

it('keeps a second decimal when typing through an imperial cut-off', () => {
  calculator();
  fireEvent.click(screen.getByLabelText('Imperial'));
  setField('Weight (lb)', '186.2');
  expect(screen.getByText('Moderate risk')).toBeInTheDocument();
  setField('Weight (lb)', '186.23');
  const input = screen.getByLabelText('Weight (lb)');
  fireEvent.blur(input);
  expect(input).toHaveValue('186.23');
  expect(screen.getByText('27.5')).toBeInTheDocument();
  expect(screen.getByText('Malaysia').nextElementSibling).toHaveTextContent(
    'Obese'
  );
  expect(screen.getByText('High risk')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Metric'));
  fireEvent.click(screen.getByLabelText('Imperial'));
  expect(screen.getByLabelText('Weight (lb)')).toHaveValue('186.23');
  expect(screen.getByText('High risk')).toBeInTheDocument();
});

it('keeps a pasted pound value and discards it when the user edits kilograms', () => {
  calculator();
  fireEvent.click(screen.getByLabelText('Imperial'));
  setField('Weight (lb)', '186.23');
  expect(screen.getByLabelText('Weight (lb)')).toHaveValue('186.23');
  expect(screen.getByText('High risk')).toBeInTheDocument();
  setField('Weight (lb)', '');
  expect(screen.queryByText('Singapore')).toBeNull();
  setField('Weight (lb)', '186.23');
  fireEvent.click(screen.getByLabelText('Metric'));
  setField('Weight (kg)', '74');
  fireEvent.click(screen.getByLabelText('Imperial'));
  expect(screen.getByLabelText('Weight (lb)')).toHaveValue('163.1');
  expect(screen.getByText('Moderate risk')).toBeInTheDocument();
});

it('keeps a pound value just below the WHO overweight cut-off', () => {
  calculator();
  fireEvent.click(screen.getByLabelText('Imperial'));
  setField('Weight (lb)', '169.26');
  expect(screen.getByLabelText('Weight (lb)')).toHaveValue('169.26');
  expect(screen.getByText('WHO').nextElementSibling).toHaveTextContent(
    'Normal'
  );
  expect(screen.getByText('< 25.0')).toBeInTheDocument();
});
