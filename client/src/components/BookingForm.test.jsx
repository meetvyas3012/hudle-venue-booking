import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BookingForm from './BookingForm';
import { api } from '../api/client';

const venue = { id: 1, name: 'Smash Arena', pricePerSlot: 600 };
const slot = { id: 5, startTime: '18:00', endTime: '19:00' };

describe('BookingForm', () => {
  afterEach(() => vi.restoreAllMocks());

  it('validates details before calling the API', async () => {
    const spy = vi.spyOn(api, 'createBooking');
    render(<BookingForm venue={venue} slot={slot} date="2030-01-01" onBooked={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(screen.getByText('Please enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('submits a booking and remembers the customer', async () => {
    const booking = { id: 9 };
    const spy = vi.spyOn(api, 'createBooking').mockResolvedValue(booking);
    const onBooked = vi.fn();
    render(<BookingForm venue={venue} slot={slot} date="2030-01-01" onBooked={onBooked} />);

    await userEvent.type(screen.getByLabelText('Full name'), 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Phone'), '9876543210');
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(spy).toHaveBeenCalledWith({
      venueId: 1, slotId: 5, date: '2030-01-01', name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210',
    });
    expect(onBooked).toHaveBeenCalledWith(booking);
    expect(JSON.parse(localStorage.getItem('playspot.customer')).email).toBe('asha@example.com');
  });

  it('shows the server error and refreshes slots when the slot was taken', async () => {
    const { ApiError } = await import('../api/client');
    vi.spyOn(api, 'createBooking').mockRejectedValue(new ApiError(409, 'Sorry, this slot was just booked by someone else'));
    const onConflict = vi.fn();
    localStorage.setItem('playspot.customer', JSON.stringify({ name: 'Asha', email: 'a@b.co', phone: '9876543210' }));
    render(<BookingForm venue={venue} slot={slot} date="2030-01-01" onBooked={() => {}} onConflict={onConflict} />);

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/just booked/);
    expect(onConflict).toHaveBeenCalled();
  });
});
