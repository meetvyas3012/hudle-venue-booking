// Map snake_case DB rows to the camelCase shape the API returns.

export const venueOut = (r) => ({
  id: r.id,
  name: r.name,
  sport: r.sport,
  location: r.location,
  address: r.address,
  description: r.description,
  pricePerSlot: r.price_per_slot,
  imageUrl: r.image_url,
  isActive: r.is_active,
  ...(r.slot_count !== undefined && { slotCount: Number(r.slot_count) }),
});

export const slotOut = (r) => ({
  id: r.id,
  venueId: r.venue_id,
  startTime: r.start_time.slice(0, 5),
  endTime: r.end_time.slice(0, 5),
  isActive: r.is_active,
});

export const bookingOut = (r) => ({
  id: r.id,
  venueId: r.venue_id,
  venueName: r.venue_name,
  venueLocation: r.venue_location,
  sport: r.sport,
  slotId: r.slot_id,
  date: r.booking_date,
  startTime: r.start_time.slice(0, 5),
  endTime: r.end_time.slice(0, 5),
  customerName: r.customer_name,
  customerEmail: r.customer_email,
  customerPhone: r.customer_phone,
  amount: r.amount,
  status: r.status,
  createdAt: r.created_at,
  cancelledAt: r.cancelled_at,
});

export const BOOKING_SELECT = `
  SELECT b.*, v.name AS venue_name, v.location AS venue_location, v.sport
  FROM bookings b JOIN venues v ON v.id = b.venue_id`;
