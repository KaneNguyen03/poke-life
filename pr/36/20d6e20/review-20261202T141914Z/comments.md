## Comment 7346877974 at 2026-12-02T13:26:20Z

https://github.com/KaneNguyen03/poke-life/pull/36#issuecomment-7346877974

On CodeRabbit's review of 20d6e20 (architecture notes only, no inline findings):

- **Real-admin tab in the same browser.** True: if a real admin is signed in to the admin slot of the browser that then runs "Open admin view", the new `poke_rt_admin` replaces theirs. Their open tab keeps its bearer, becomes the demo admin at its next refresh (at most 15 minutes), and its sign-out then revokes the demo family. The real admin's family stays valid until it expires or is revoked. The admin slot holds one session per browser (§6.2), so this needs a design decision (for example, refuse "Open admin view" when the admin slot already holds a non-sandbox admin); it is not changed here.
- **The guard trusts the cached state; a failed restore reads as signed out.** True, and by design for this section: the loader awaits the admin slot's `restore()`, and PR 9a's `restore()` runs once per page load and publishes `signed-out` on a network error (QA Note 1 on #32). A reload retries. An open tab that is signed out sits on `/admin/login`, where signing in works.
- The pending-`startDemo` race is answered above.


