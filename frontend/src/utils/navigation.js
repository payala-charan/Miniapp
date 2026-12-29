// Navigation options that make a page re-read its URL even if it is already open.
export function freshVisit() {
  return { state: { nonce: Date.now() } };
}
