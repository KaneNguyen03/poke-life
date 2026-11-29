## Comment 7258193043 at 2026-11-29T15:34:09Z

https://github.com/KaneNguyen03/poke-life/pull/19#issuecomment-7258193043

## QA round 1: SF1–SF4 fixed on `907bb0b` (reply to the review of `2e346d1`)

I agree with all four findings. Each one is fixed in its own commit. I reproduced every finding on the `2e346d1` code first.

| Finding | Commit | Red on `2e346d1` | Green on `907bb0b` |
|---|---|---|---|
| SF1 IPv6 /64 | 7112ae3 | 15 addresses in one /64: all 200; `2001:db8::1` and `2001:db8:0:0::1` are two keys | 11th address in the /64 gets 429; another /64 gets 200; one key per address, mapped IPv4 in dotted or hex form = IPv4 |
| SF2 unbounded, O(n) scan | a8674b4 | filling 100,000 keys took 261.5 s; 1,000 hits at 100,000 keys took 5,706 ms; map held 101,000 | fill took 0.16 s; 1,000 hits took 4.5 ms; map stays at 100,000 after 500,000 keys; 1 key a window later |
| SF3 surviving mutations | 6fad91c | 8 of 8 survive unit + int + config tests | 8 of 8 caught |
| SF4 parser text | 7b89af9 | `Unexpected end of JSON input`, `Unexpected token 'n', "null" is not valid JSON`, `request entity too large` | fixed details: `The request could not be read.` / `The request body is too large.` |

SF2 design: one map per window length, ordered by expiry. A request drops expired keys from the front and stops at the first live one. Each map holds at most 100,000 keys; when it is full, the bucket closest to expiry is evicted. The first request after a mass expiry does that one-time cleanup.
SF4 also maps an unknown 4xx to a plain 400 (your N2), so the code and the status always agree.

Also fixed: the matrix's first `/readyz` call could miss the 1 s budget while other files migrate (2 of 4 local runs; afad882 opens the connection first). PR 3's `src/health/readyz.int.test.ts` can flake the same way on a loaded host (1 of 6 local runs, never in CI). That file is outside this PR's paths, so I left it.

### Mutations (`python3 mutate.py`: applies each one, runs api unit, api int and config test, then restores)
```
== RED: code and tests of 2e346d1
param without a schema passes: SURVIVED (all suites pass)
unknown errors return their raw message: SURVIVED (all suites pass)
signIn window 60,000 -> 59,999 ms: SURVIVED (all suites pass)
sandboxCreate 5 -> 6: SURVIVED (all suites pass)
sandboxCreate window +1 ms: SURVIVED (all suites pass)
writes 60 -> 61: SURVIVED (all suites pass)
writes window 61 s: CAUGHT by api int in the first run; rerun twice: SURVIVED (int 37/37 both times, so the first was a flake)
boundary rule allows every import: SURVIVED (all suites pass)

== GREEN: head a8674b4
param without a schema passes: CAUGHT by api unit
unknown errors return their raw message: CAUGHT by api unit
signIn window 60,000 -> 59,999 ms: CAUGHT by api unit
sandboxCreate 5 -> 6: CAUGHT by api unit
sandboxCreate window +1 ms: CAUGHT by api unit
writes 60 -> 61: CAUGHT by api unit
writes window 61 s: CAUGHT by api unit, api int
boundary rule allows every import: CAUGHT by config test
```
On `907bb0b`, the 'writes window' line shows that `api int` also failed during that mutation. The matrix flake above explains it, and `api unit` catches the mutation on its own.

### Red probes on `2e346d1` code
```
SF1 statuses: 200 200 200 200 200 200 200 200 200 200 200 200 200 200 200
SF1 keys of 2001:db8::1 and 2001:db8:0:0::1: {"kind":"ip","ip":"2001:db8::1"} {"kind":"ip","ip":"2001:db8:0:0::1"}
SF4 body "{\"name\":": 400 "Unexpected end of JSON input"
SF4 body "null": 400 "Unexpected token 'n', \"null\" is not valid JSON"
SF4 body "xxxxxxxxxx": 413 "request entity too large"
SF2 filling 100,000 keys took 261.5 s
SF2 1,000 hits at 100,000 keys: 5706 ms; keys held: 101000
```
### Fresh clone of `907bb0b` (`npm ci` and every check)
```
head: 907bb0b
npm-ci: exit=0 
lint: exit=0 
typecheck: exit=0 
unit: exit=0 ℹ pass 14;ℹ fail 0; Tests 2 passed (2); Tests 191 passed (191); Tests 33 passed (33); Tests 1 passed (1);
build: exit=0 
int: exit=0  Tests 37 passed (37);
SF2 filling 100,000 keys took 0.16 s
SF2 1,000 hits at 100,000 keys: 4.5 ms; keys held: 100000
SF2 after 500,000 distinct keys in one window: keys held: 100000
SF2 one window later: keys held: 1
```
<details><summary>Live scenario on the fresh clone (both halves, plus the SF1/SF4 probes)</summary>

```
$ npm run db:reset
1 migration found in prisma/migrations
migrations/
All migrations have been successfully applied.
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }

## Part 1: TRUSTED_PROXY_IPS=127.0.0.1 (API + fixture routes, apps/api/test/fixtures/main.ts, port 3412)
#1  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#2  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#3  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#4  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#5  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#6  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#7  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#8  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#9  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#10 198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#11 198.51.100.1  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"876aac14-49fc-468f-a1db-3cc827995d
#12 198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
$ curl -X POST /api/v1/fixture/echo -d {"name":"bowl","qty":1,"role":"ADMIN"}
{"type":"urn:poke-life:problem:validation-failed","title":"Validation failed","status":400,"code":"VALIDATION_FAILED","detail":"The body is invalid.","errors":[{"path":"role","code":"unrecognized_keys"}],"traceId":"e47c2

## QA probes on the same server: SF1 (15 addresses in one /64), then SF4 (malformed JSON)
#1  2001:db8:1:2::1  {"ok":true}  -> 200 application/json; charset=utf-8
#2  2001:db8:1:2::2  {"ok":true}  -> 200 application/json; charset=utf-8
#3  2001:db8:1:2::3  {"ok":true}  -> 200 application/json; charset=utf-8
#4  2001:db8:1:2::4  {"ok":true}  -> 200 application/json; charset=utf-8
#5  2001:db8:1:2::5  {"ok":true}  -> 200 application/json; charset=utf-8
#6  2001:db8:1:2::6  {"ok":true}  -> 200 application/json; charset=utf-8
#7  2001:db8:1:2::7  {"ok":true}  -> 200 application/json; charset=utf-8
#8  2001:db8:1:2::8  {"ok":true}  -> 200 application/json; charset=utf-8
#9  2001:db8:1:2::9  {"ok":true}  -> 200 application/json; charset=utf-8
#10 2001:db8:1:2::a  {"ok":true}  -> 200 application/json; charset=utf-8
#11 2001:db8:1:2::b  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"662ad1a0-6f2b-4d79-86a9-98554c6
#12 2001:db8:1:2::c  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"39d9326d-71e4-49dc-b722-d5fe6ea
#13 2001:db8:1:2::d  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"e23384e3-339b-4c48-bf04-20e796e
#14 2001:db8:1:2::e  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"1937b05e-5ed5-47dc-a4d7-a7a4592
#15 2001:db8:1:2::f  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"909d1b83-c1fe-45f8-95a2-6a6bc53
other /64 2001:db8:1:3::1  {"ok":true}  -> 200 application/json; charset=utf-8
$ curl -X POST /api/v1/fixture/echo -d '{"name":'
{"type":"urn:poke-life:problem:bad-request","title":"Bad request","status":400,"code":"BAD_REQUEST","detail":"The request could not be read.","traceId":"a4842f7c-af1e-4c8f-a4dc-aad2d2eb73e8"}  -> 400
$ curl -X POST /api/v1/fixture/echo -d 'null'
{"type":"urn:poke-life:problem:bad-request","title":"Bad request","status":400,"code":"BAD_REQUEST","detail":"The request could not be read.","traceId":"e6fae515-4190-4b44-bc37-857301b4e9f1"}  -> 400

## Part 2: TRUSTED_PROXY_IPS empty, alternating CF-Connecting-IP
#1  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#2  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#3  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#4  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#5  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#6  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#7  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#8  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#9  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#10 198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#11 198.51.100.1  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"fe4b9b9e-718d-4006-9abc-c361b62ba8
```
</details>


