# Live scenario of plan PR 18, head ec47e0d

| Condition | Expected | Actual (log) | Result |
|---|---|---|---|
| Start | `npm run db:reset` exit 0 | `01-reset.txt`: exit=0 | pass |
| Question in the admin inbox | within 2 s, marked unread | `04-question.txt`: "Demo guest Unread" after 584 ms | pass |
| Reply in the drawer | within 2 s | `05-reply.txt`: after 263 ms; unread marker gone on open | pass |
| Both messages after both tabs reload | both in drawer and inbox | `06-reload.txt`: both, in order, in each | pass |
| 6th message in 10 s (brief) | refused with its reason, text kept | `07-refused.txt`: "Quick message 6 Not sent: too many messages in a short time…" + Try again; 1 of 6 refused | pass |
| Socket dropped (API stopped) (brief) | drawer and inbox show out of date | `08-drop.txt`: both show "This chat may be out of date…" | pass |
| Socket back (API started) (brief) | both catch up | `09-back.txt`: a message sent while both were still out of date shows in both; line gone | pass |
| Second customer, another demo (brief) | sees nothing of the first's chat | `10-second.txt`: "No messages yet."; its admin "No conversations yet."; question found: false | pass |
