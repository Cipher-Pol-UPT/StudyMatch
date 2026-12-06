import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { NumberStepper } from '../src/studymatch-ui/components/inputs/NumberStepper';

// a form holding the value, so the test sees what reaches it and what it sends
function Form({ start = 30, min = 1, onSend = () => undefined }: { start?: number; min?: number; onSend?: (weight: number) => void }) {
  const [weight, setWeight] = useState(start);
  return (
    <form noValidate onSubmit={event => { event.preventDefault(); onSend(weight); }}>
      <NumberStepper label="Weight" value={weight} min={min} max={100} onValueChange={setWeight} />
      <output>form has {weight}</output>
      <button type="submit">Save</button>
    </form>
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

  it('keeps a number out of range and its error after leaving the field', () => {
    render(<Form />);

    type('150');
    fireEvent.blur(field());

    expect(field().value).toBe('150');
    expect(screen.getByRole('alert').textContent).toBe('The maximum is 100.');
    expect(screen.getByText('form has 30')).toBeTruthy();
  });

  it("doesn't send the form with Save or Enter while the value is wrong, and sends it once it's fixed", () => {
    const onSend = vi.fn();
    render(<Form onSend={onSend} />);

    type('150');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSend).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field());
    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false);
    expect(field().value).toBe('150');
    expect(screen.getByRole('alert').textContent).toBe('The maximum is 100.');

    type('80');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith(80);
  });

  it('shows an error below the minimum', () => {
    render(<Form />);

    type('0');

    expect(screen.getByRole('alert').textContent).toBe('The minimum is 1.');
    expect(screen.getByText('form has 30')).toBeTruthy();
  });

  it('says the field is required when it is emptied, also after leaving it', () => {
    const onSend = vi.fn();
    render(<Form onSend={onSend} />);

    type('');
    fireEvent.blur(field());

    expect(field().value).toBe('');
    expect(screen.getByRole('alert').textContent).toBe('This field is required.');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('takes no minus when the range has no negative numbers', () => {
    render(<Form />);

    type('-');
    expect(field().value).toBe('');
    type('4-5');
    expect(field().value).toBe('45');
  });

  it('says a minus in the wrong place is not a whole number', () => {
    render(<Form min={-10} />);

    type('4-5');

    expect(screen.getByRole('alert').textContent).toBe('Enter a whole number.');
    expect(screen.getByText('form has 30')).toBeTruthy();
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
