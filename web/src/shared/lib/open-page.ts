// A whole new page after login or logout: nothing of the previous person stays in memory,
// and the server renders in the right language at once (plan 002, D9).
export function openPage(address: string) {
  window.location.assign(address);
}
