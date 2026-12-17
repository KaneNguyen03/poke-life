import base64, collections, json, os, re, sys, time, zlib

N = int(sys.argv[1]) if len(sys.argv) > 1 else 5000
CAP = int(sys.argv[2]) if len(sys.argv) > 2 else 20000


def fake_token():
    while True:
        b = re.sub(rb'[^A-Za-z0-9]', b'', base64.b64encode(os.urandom(60)))
        if len(b) >= 36:
            return b'ghp_' + b[:36]


def tries_needed(tok):
    d = b"authorization: token " + tok
    for i in range(1, CAP + 1):
        blob = zlib.compress(d + b" " + os.urandom(8).hex().encode())
        if b"\0" not in blob:
            return i
    return None



def main():
    t0 = time.monotonic()
    hist = collections.Counter()
    stuck = 0
    worst = 0
    for _ in range(N):
        k = tries_needed(fake_token())
        if k is None:
            stuck += 1
        else:
            worst = max(worst, k)
            hist[min(k, 50)] += 1
    out = {'zlib': zlib.ZLIB_RUNTIME_VERSION, 'tokens': N, 'cap': CAP, 'never_within_cap': stuck,
           'worst_finished': worst, 'tries_1_to_5': sum(hist[i] for i in range(1, 6)),
           'seconds': round(time.monotonic() - t0, 1)}
    print(json.dumps(out))


if __name__ == '__main__':
    main()
