import User from '../src/models/User.js';

// Creates the first admin from env vars. Skips if an admin exists or vars are unset.
export const seedAdmin = async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  if (await User.exists({ role: 'admin' })) return;
  // Plain password: the User pre-save hook hashes it.
  await User.create({ name: 'Administrator', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  console.log(`Admin created: ${ADMIN_EMAIL}`);
};
