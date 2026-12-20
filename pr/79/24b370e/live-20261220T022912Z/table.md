# Live scenario of plan PR 18, head 24b370e

| Condition | Expected | Actual (log) | Result |
|---|---|---|---|
| Start | `npm run db:reset` exit 0 | `01-reset.txt`: exit=0 | pass |
| Question in the admin inbox | within 2 s, marked unread | `04-question.txt`: "Demo guest Unread" after 161 ms | pass |
| Reply in the drawer | within 2 s | `05-reply.txt`: after 144 ms; unread marker gone on open | pass |
| Both messages after both tabs reload | both, in drawer and inbox | `06-reload.txt`: both, in order, in each | pass |
| S1: one copy per send | at most 1 copy drawn at any moment | `04-question.txt`, `05-reply.txt`: at most 1 in the drawer and in the inbox | pass |
| 6th message in 10 s | refused with its reason, text kept | `07-refused.txt`: "Quick message 6 Not sent: too many messages…" + Try again; 1 of 6 refused | pass |
| Socket dropped (API stopped) | drawer and inbox show out of date | `08-drop.txt` | pass |
| Socket back (API started) | both catch up | `09-back.txt`: a message sent while both were out of date shows in both; line gone | pass |
| Second customer, another demo | sees nothing of the first's chat | `10-second.txt`: false | pass |
| B1: real admin, two customers' threads | the draft does not follow; Send goes to the thread on screen | `11-b1.txt`: field `""` after the switch; reply only in the second customer's thread | pass |
