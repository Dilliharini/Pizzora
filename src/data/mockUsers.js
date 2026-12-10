// Display profiles for the DEMO sessions only. There are NO credentials here:
// the demo auth adapter accepts any email/password and never stores a password.
// Real accounts come from the backend (JWT) later.

export const DEMO_CUSTOMER_PROFILE = { name: 'Demo Customer', role: 'customer' }
export const DEMO_ADMIN_PROFILE = { name: 'Store Admin', role: 'admin' }
