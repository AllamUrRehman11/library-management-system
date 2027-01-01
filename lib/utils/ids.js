// Creates short, unique ids for new records, e.g. "R1K4Z8ABCD" for a reservation.
// Prefix says what kind of record it is: R = reservation, N = notification.
export function newId(prefix) {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 6);
  return `${prefix}${time}${random}`.toUpperCase();
}
