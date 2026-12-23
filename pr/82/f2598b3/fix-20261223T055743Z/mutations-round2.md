| Wrong change | Test (`-t`) | Without it | With it |
| --- | --- | --- | --- |
| m13 no advisory lock | of 10 concurrent reservations | exit 0 | exit 1 red |
| m13 no advisory lock | two concurrent requests at the edge | exit 0 | exit 1 red |
| m61 base URL constant moved | CUSTOM_HEADERS | exit 0 | exit 1 red |
| m61 base URL constant moved | with a key in the app | exit 0 | exit 1 red |
| m62 repair keeps the farthest on-target variant | closest to the target, not the first | exit 0 | exit 1 red |
| m63 repair keeps the first on-target variant | closest to the target, not the first | exit 0 | exit 1 red |
| m64 reservation counts one attempt | every byte sent were a token | exit 0 | exit 1 red |
| m64 reservation counts one attempt | reserves, before the call | exit 0 | exit 1 red |
| m65 reservation ignores the request size | a catalog large enough | exit 0 | exit 1 red |
| m65 reservation ignores the request size | grows with the request | exit 0 | exit 1 red |
| m66 cost above reservation not logged | logs an error so a wrong bound | exit 0 | exit 1 red |
| m67 cut on code units | code point boundary | exit 0 | exit 1 red |
| m68 cache write failure fails the request | cache write fails | exit 0 | exit 1 red |
| m69 smoke reads the latest row | another writer | exit 0 | exit 1 red |
