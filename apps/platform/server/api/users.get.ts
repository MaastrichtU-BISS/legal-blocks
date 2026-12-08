import { users } from "@legal-blocks/db";

// The people in this platform. Everyone's address, so with sign-in only the
// admin may list them; in test mode it is the "Acting as" list, open to all.
export default defineEventHandler((event) => {
  if (!inTestMode()) requireAdmin(event);
  return users(useAccountsDb(event));
});
