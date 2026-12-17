// Remember the customer's details so "My bookings" and the booking form are pre-filled.
const KEY = 'playspot.customer';

export function loadCustomer() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function saveCustomer(customer) {
  localStorage.setItem(KEY, JSON.stringify(customer));
}

const ADMIN_KEY = 'playspot.adminKey';
export const loadAdminKey = () => sessionStorage.getItem(ADMIN_KEY) || '';
export const saveAdminKey = (k) => (k ? sessionStorage.setItem(ADMIN_KEY, k) : sessionStorage.removeItem(ADMIN_KEY));
