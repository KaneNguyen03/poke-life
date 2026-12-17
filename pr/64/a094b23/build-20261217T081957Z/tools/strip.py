import sys, zlib, struct
def load(path):
    data = open(path, 'rb').read()
    pos, idat, w, h = 8, b'', 0, 0
    while pos < len(data):
        n, kind = struct.unpack('>I4s', data[pos:pos+8]); body = data[pos+8:pos+8+n]; pos += 12 + n
        if kind == b'IHDR': w, h = struct.unpack('>II', body[:8])
        if kind == b'IDAT': idat += body
    raw, bpp, stride = zlib.decompress(idat), 3, w * 3
    rows, prev, i = [], bytearray(stride), 0
    for _ in range(h):
        f, line = raw[i], bytearray(raw[i+1:i+1+stride]); i += 1 + stride
        for x in range(stride):
            a = line[x-bpp] if x >= bpp else 0; b = prev[x]; c = prev[x-bpp] if x >= bpp else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + b) & 255
            elif f == 3: line[x] = (line[x] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p-a), abs(p-b), abs(p-c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line); prev = line
    return w, h, rows
for path in sys.argv[1:]:
    w, h, rows = load(path)
    card_bottom = h - 48
    strip = rows[card_bottom + 4: card_bottom + 20]
    xs = range(w // 2 - 60, w // 2 + 60)
    px = [(r[3*x], r[3*x+1], r[3*x+2]) for r in strip for x in xs]
    mean = tuple(round(sum(p[k] for p in px) / len(px), 1) for k in range(3))
    corner = tuple(rows[2][3*2 + k] for k in range(3))
    print(f"{path.rsplit('/',1)[1]}: {w}x{h} strip below card mean RGB {mean}, canvas corner {corner}")
