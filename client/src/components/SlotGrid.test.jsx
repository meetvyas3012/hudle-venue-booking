import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SlotGrid from './SlotGrid';

const slots = [
  { id: 1, startTime: '06:00', endTime: '07:00', status: 'available' },
  { id: 2, startTime: '07:00', endTime: '08:00', status: 'booked' },
  { id: 3, startTime: '08:00', endTime: '09:00', status: 'unavailable' },
];

describe('SlotGrid', () => {
  it('only lets the user pick available slots', async () => {
    const onSelect = vi.fn();
    render(<SlotGrid slots={slots} selectedId={null} onSelect={onSelect} />);

    const [available, booked, past] = screen.getAllByRole('radio');
    expect(available).toBeEnabled();
    expect(booked).toBeDisabled();
    expect(booked).toHaveTextContent('Booked');
    expect(past).toBeDisabled();

    await userEvent.click(available);
    expect(onSelect).toHaveBeenCalledWith(slots[0]);
  });

  it('marks the selected slot', () => {
    render(<SlotGrid slots={slots} selectedId={1} onSelect={() => {}} />);
    expect(screen.getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');
  });
});
