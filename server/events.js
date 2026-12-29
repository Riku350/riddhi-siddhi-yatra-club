const adminClients = new Set();
const bookingClients = new Map(); // bookingId -> Set<res>

export function registerAdminClient(res) {
  adminClients.add(res);
  res.on('close', () => adminClients.delete(res));
}

export function registerBookingClient(bookingId, res) {
  const key = String(bookingId).toUpperCase();
  if (!bookingClients.has(key)) bookingClients.set(key, new Set());
  bookingClients.get(key).add(res);
  res.on('close', () => {
    const set = bookingClients.get(key);
    if (set) {
      set.delete(res);
      if (set.size === 0) bookingClients.delete(key);
    }
  });
}

export function emitAdminEvent(event, payload) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of adminClients) {
    res.write(data);
  }
}

export function emitBookingUpdate(bookingId, payload) {
  const key = String(bookingId).toUpperCase();
  const set = bookingClients.get(key);
  if (set) {
    const data = `event: status_update\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of set) {
      res.write(data);
    }
  }
  emitAdminEvent('booking_updated', payload);
}
