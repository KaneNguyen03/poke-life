import json, os, sys, time, zlib
sys.path.insert(0, os.path.dirname(__file__))
from tries import fake_token

LONG = int(sys.argv[1]) if len(sys.argv) > 1 else 2_000_000


def blob(tok):
    return zlib.compress(b"authorization: token " + tok + b" " + os.urandom(8).hex().encode())


found = []
looked = 0
t0 = time.monotonic()
while len(found) < 3 and time.monotonic() - t0 < 900:
    tok = fake_token()
    looked += 1
    if any(b"\0" not in blob(tok) for _ in range(20000)):
        continue
    samples = [blob(tok) for _ in range(2000)]
    n = min(len(s) for s in samples)
    always_zero = [i for i in range(n) if all(s[i] == 0 for s in samples)]
    t1 = time.monotonic()
    ok = any(b"\0" not in blob(tok) for _ in range(LONG))
    found.append({'tries_without_success': None if ok else LONG + 20000,
                  'byte_always_zero_at': always_zero, 'compressed_length': n,
                  'token_shape': 'ghp_ + 36 alphanumeric (fake, built at run time, not printed)',
                  'long_run_seconds': round(time.monotonic() - t1, 1)})
    print(json.dumps(found[-1]), flush=True)
print(json.dumps({'tokens_looked_at': looked, 'stuck_found': len(found), 'seconds': round(time.monotonic() - t0, 1)}))
