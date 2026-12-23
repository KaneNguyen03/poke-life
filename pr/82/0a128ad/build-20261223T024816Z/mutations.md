| Wrong change | Test (`-t`) | Without it | With it |
| --- | --- | --- | --- |
| m01 solver ignores portions above 1 | 1,000 cases | exit 0 | exit 1 red |
| m02 solver reuses proteins | proteins no earlier bowl used | exit 0 | exit 1 red |
| m03 tolerance 4 % | accepts | exit 0 | exit 1 red |
| m04 repair up to 5 portions | never goes above 3 | exit 0 | exit 1 red |
| m05 repair never repairs | offTarget | exit 0 | exit 1 red |
| m05 repair never repairs | repairs an off-target | exit 0 | exit 1 red |
| m06 rule-breaking bowl kept | ruleBreaking | exit 0 | exit 1 red |
| m07 stop reason only pause_turn refused | maxTokens | exit 0 | exit 1 red |
| m07 stop reason only pause_turn refused | returns null for a refusal | exit 0 | exit 1 red |
| m08 ingredientId any string | returns null for a refusal | exit 0 | exit 1 red |
| m09 effort medium | matches the snapshot | exit 0 | exit 1 red |
| m09 effort medium | sets the model parameters | exit 0 | exit 1 red |
| m10 priced at the requested model | fallback-served fixture | exit 0 | exit 1 red |
| m10 priced at the requested model | fallbackServed | exit 0 | exit 1 red |
| m11 request accepts unknown keys | has no field that carries free text | exit 0 | exit 1 red |
| m11 request accepts unknown keys | unknown keys | exit 0 | exit 1 red |
| m12 target 299 accepted | takes targets of 300 and 1200 | exit 0 | exit 1 red |
| m13 no advisory lock | of 10 concurrent reservations | exit 0 | exit 1 red |
| m13 no advisory lock | two concurrent requests at the edge | exit 0 | exit 0 green: two HTTP requests do not interleave inside reserve(); the lock is pinned by the row above, this test by m39 |
| m14 no reservation | reserves $0.16 before the call | exit 0 | exit 1 red |
| m14 no reservation | with the cap reached | exit 0 | exit 1 red |
| m15 missing budget fails open | serves the fallback and never calls the client | exit 0 | exit 1 red |
| m16 budget 0 accepted | is a positive number of dollars | exit 0 | exit 1 red |
| m17 spend of every month | counts only the current calendar month | exit 0 | exit 1 red |
| m18 cap off by a micro-dollar | with the cap reached | exit 0 | exit 1 red |
| m19 4 a minute | 3 a minute per user | exit 0 | exit 1 red |
| m20 16 a day per user | 15 a day per user | exit 0 | exit 1 red |
| m21 31 a day per IP | 30 a day per client IP | exit 0 | exit 1 red |
| m22 301 a day in total | 300 a day in total | exit 0 | exit 1 red |
| m23 limits after the cache | 3 a minute per user | exit 0 | exit 1 red |
| m24 IP limit keyed by user | 30 a day per client IP | exit 0 | exit 1 red |
| m25 cache 48 hours | serves a model answer for 24 hours | exit 0 | exit 1 red |
| m26 target rounded to 10 kcal | serves a model answer for 24 hours | exit 0 | exit 1 red |
| m27 key without catalog version | misses after a catalog change | exit 0 | exit 1 red |
| m28 fallback answers cached | never stores a fallback answer | exit 0 | exit 1 red |
| m29 failed call releases the reservation | timeout | exit 0 | exit 1 red |
| m30 ambient base URL | with a key in the app | exit 0 | exit 1 red |
| m31 client built without a key | constructs no client | exit 0 | exit 1 red |
| m32 usage FK restrict | cleanup of a sandbox | exit 0 | exit 1 red |
| m33 public route | refuses a signed-out caller | exit 0 | exit 1 red |
| m34 no-seafood keeps seafood | keeps available ingredients | exit 0 | exit 1 red |
| m35 prompt text changed | matches the snapshot | exit 0 | exit 1 red |
| m36 kcal off quoteBowl | good | exit 0 | exit 1 red |
| m37 unparsable text throws | malformed | exit 0 | exit 1 red |
| m38 unusable answer left unsettled | malformed | exit 0 | exit 1 red |
| m38 unusable answer left unsettled | refusal | exit 0 | exit 1 red |
| m38 unusable answer left unsettled | ruleBreaking | exit 0 | exit 1 red |
| m39 the client called before the reservation | two concurrent requests at the edge | exit 0 | exit 1 red |
| m40 model names dropped | keeps the model | exit 0 | exit 1 red |
| m41 fallback-only mode calls a missing client | records nothing | exit 0 | exit 1 red |
| m42 opus 5.5 priced at $5 in | names no model | exit 0 | exit 1 red |
| m42 opus 5.5 priced at $5 in | served by claude-opus-5-5 | exit 0 | exit 1 red |
| m43 empty iterations used as is | top-level usage | exit 0 | exit 1 red |
| m44 first suggestion dropped | reads the last text block | exit 0 | exit 1 red |
| m45 first on-target bowl, not the closest | 1,000 cases | exit 0 | exit 1 red |
| m45 first on-target bowl, not the closest | closest to the target first | exit 0 | exit 1 red |
| m46 category minimum ignored | for any catalog | exit 0 | exit 1 red |
| m46 category minimum ignored | returns no bowl | exit 0 | exit 1 red |
| m47 limit ignored | stops at the limit | exit 0 | exit 1 red |
| m48 on-target bowl searched anyway | keeps a valid bowl on target | exit 0 | exit 1 red |
| m49 toppings adjusted too | property | exit 0 | exit 1 red |
| m50 diet ignored, at the endpoint | notACandidate | exit 0 | exit 1 red |
| m51 every attempt priced at the requested model | mid-stream | exit 0 | exit 1 red |
| m52 rule check skipped, in the domain | drops a bowl that breaks a rule | exit 0 | exit 1 red |
| m53 ambient custom headers kept | CUSTOM_HEADERS | exit 0 | exit 1 red |
| m54 ambient custom headers not restored | CUSTOM_HEADERS | exit 0 | exit 1 red |
| m55 unbilled failure keeps the reservation | overloaded | exit 0 | exit 1 red |
| m56 every failure released | timeout | exit 0 | exit 1 red |
| m57 exclude ignored | never offers an excluded ingredient | exit 0 | exit 1 red |
| m58 locale not in the cache key | keys on the locale | exit 0 | exit 1 red |
| m59 diet not in the cache key | keys on the locale | exit 0 | exit 1 red |
| m60 excludes not sorted in the key | keys on the locale | exit 0 | exit 1 red |
