// Thin fetch wrapper. All errors become ApiError with the server's message and field details.

const BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

async function request(path, { method = 'GET', body, headers } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.details);
  return data;
}

const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
  return s ? `?${s}` : '';
};

export const api = {
  venues: (filters = {}) => request(`/venues${qs(filters)}`),
  sports: () => request('/venues/sports'),
  venue: (id) => request(`/venues/${id}`),
  slots: (id, date) => request(`/venues/${id}/slots${qs({ date })}`),
  createBooking: (payload) => request('/bookings', { method: 'POST', body: payload }),
  myBookings: (email) => request(`/bookings${qs({ email })}`),
  cancelBooking: (id, email) => request(`/bookings/${id}/cancel`, { method: 'PATCH', body: { email } }),
};

export const adminApi = (key) => {
  const headers = { 'x-admin-key': key };
  const r = (path, opts = {}) => request(`/admin${path}`, { ...opts, headers });
  return {
    login: () => r('/login', { method: 'POST' }),
    venues: () => r('/venues'),
    createVenue: (v) => r('/venues', { method: 'POST', body: v }),
    updateVenue: (id, v) => r(`/venues/${id}`, { method: 'PUT', body: v }),
    slots: (venueId) => r(`/venues/${venueId}/slots`),
    createSlot: (venueId, s) => r(`/venues/${venueId}/slots`, { method: 'POST', body: s }),
    updateSlot: (id, s) => r(`/slots/${id}`, { method: 'PATCH', body: s }),
    deleteSlot: (id) => r(`/slots/${id}`, { method: 'DELETE' }),
    bookings: (filters = {}) => r(`/bookings${qs(filters)}`),
    cancelBooking: (id) => r(`/bookings/${id}/cancel`, { method: 'PATCH' }),
  };
};
