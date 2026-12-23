| Condition | Expected | Seen | Pass |
|---|---|---|---|
| First card for 700 kcal within 660-740 | 660-740 | 700 kcal | true |
| Builder total after "Use this bowl" = card kcal | 700 kcal | 700 kcal | true |
| Builder price = card price | 105,000 ₫ | 105,000 ₫ | true |
| Builder items = response items of card 1 | [{"slug":"ponzu","portions":2},{"slug":"rice","portions":2},{"slug":"salmon","portions":1}] | [{"slug":"ponzu","portions":2},{"slug":"rice","portions":2},{"slug":"salmon","portions":1}] | true |
| totalKcal in the admin tab | 700 | 700 | true |
| 4th request in a minute shows the rate-limit message | 200,200,200,429 + message | 200,200,200,429 / You have asked for suggestions too often. Wait a minute, then ask again; there is a daily limit too. Your choices are kept. | true |
