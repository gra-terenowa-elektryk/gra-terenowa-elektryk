// Token pozostaje tylko w pamięci karty, poza bundłem i trwałym magazynem.
let token = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  ? 'dev'
  : '';

export function getAdminToken(): string { return token; }

export function setAdminToken(value: string): void {
  token = value.trim();
  window.dispatchEvent(new Event('admin-auth-changed'));
}
