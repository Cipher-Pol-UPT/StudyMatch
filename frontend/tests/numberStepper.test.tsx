import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '../src/i18n';
import { NumberStepper } from '../src/studymatch-ui/components/inputs/NumberStepper';

// a form holding the value, so the test sees what reaches it
function Form({ start = 30 }: { start?: number }) {
  const [weight, setWeight] = useState(start);
  return (
    <>
      <NumberStepper label="Weight" value={weight} min={1} max={100} onValueChange={setWeight} />
      <output>form has {weight}</output>
    </>
  );
}

const field = () => screen.getByRole('spinbutton', { name: 'Weight' }) as HTMLInputElement;
const type = (value: string) => fireEvent.change(field(), { target: { value } });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(cleanup);

describe('number stepper', () => {
  it('takes a typed number in range straight away', () => {
    render(<Form />);

    type('70');

    expect(field().value).toBe('70');
    expect(screen.getByText('form has 70')).toBeTruthy();
    expect(field().getAttribute('aria-invalid')).toBeNull();
  });

  it('accepts the limits themselves', () => {
    render(<Form />);

    type('1');
    expect(screen.getByText('form has 1')).toBeTruthy();
    type('100');
    expect(screen.getByText('form has 100')).toBeTruthy();
  });

  it('shows an error above the maximum and keeps the last valid value in the form', () => {
    render(<Form />);

    type('101');

    expect(field().value).toBe('101');
    expect(screen.getByRole('alert').textContent).toBe('The maximum is 100.');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('form has 30')).toBeTruthy();
  });

  it('pulls a number out of range back to the limit when leaving the field', () => {
    render(<Form />);

    type('150');
    fireEvent.blur(field());

    expect(field().value).toBe('100');
    expect(screen.getByText('form has 100')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows an error below the minimum', () => {
    render(<Form />);

    type('0');

    expect(screen.getByRole('alert').textContent).toBe('The minimum is 1.');
    expect(screen.getByText('form has 30')).toBeTruthy();
  });

  it('says the field is required when it is emptied, and puts the value back on leaving', () => {
    render(<Form />);

    type('');
    expect(screen.getByRole('alert').textContent).toBe('This field is required.');
    fireEvent.blur(field());

    expect(field().value).toBe('30');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores letters', () => {
    render(<Form />);

    type('4a5');

    expect(field().value).toBe('45');
    expect(screen.getByText('form has 45')).toBeTruthy();
  });

  it('still steps with the buttons and the arrow keys, inside the limits', () => {
    render(<Form start={99} />);

    fireEvent.click(screen.getByRole('button', { name: 'Increase' }));
    expect(screen.getByText('form has 100')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(field(), { key: 'ArrowUp' });
    expect(screen.getByText('form has 100')).toBeTruthy();
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(screen.getByText('form has 99')).toBeTruthy();
    fireEvent.keyDown(field(), { key: 'Home' });
    expect(screen.getByText('form has 1')).toBeTruthy();
  });

  it('a button press after a wrong value clears the error', () => {
    render(<Form />);

    type('500');
    fireEvent.click(screen.getByRole('button', { name: 'Decrease' }));

    expect(field().value).toBe('29');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
