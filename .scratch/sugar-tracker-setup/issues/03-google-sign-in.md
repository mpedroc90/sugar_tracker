# 03: Google sign-in / sign-out

**What to build:** A user can open the app, sign in with their Google account through Supabase Auth, and land on the home page showing their name. The session survives page reloads. Anonymous visitors are redirected to the login page. The user can sign out and returns to login.

**Blocked by:** 01 (Quasar PWA scaffold + CI), 02 (Supabase local dev setup)

**Status:** ready-for-agent

- [ ] Login page offers "Sign in with Google" and completes the OAuth flow against Supabase Auth
- [ ] Google provider setup (client ID/secret, redirect URLs) for local and remote is documented
- [ ] Signed-in user sees their name on the home page
- [ ] Session persists across reloads
- [ ] Route guard redirects anonymous users to login, and signed-in users away from login
- [ ] Sign-out clears the session and returns to login
- [ ] Unit tests cover the route guard and auth state; CI stays green
