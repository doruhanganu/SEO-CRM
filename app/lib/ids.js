// Identifiers and timestamps. Injectable so tests can be deterministic.

let counter = 0;

/** Short, sortable, unique-enough id for local data: time + counter + randomness. */
export function newId(prefix = 'id') {
  counter = (counter + 1) % 1296;
  const time = Date.now().toString(36);
  const seq = counter.toString(36).padStart(2, '0');
  const rand = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
  return `${prefix}_${time}${seq}${rand}`;
}

export function nowIso() {
  return new Date().toISOString();
}
