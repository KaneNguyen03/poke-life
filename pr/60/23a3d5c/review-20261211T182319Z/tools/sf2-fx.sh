fx() {
  python3 -c '
import io, os, struct, sys, zipfile, zlib
out, kind = sys.argv[1], sys.argv[2]
tok = sys.argv[3].encode() if len(sys.argv) > 3 else b""
png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63646060f85f0f0002870180eb47ba920000000049454e44ae426082")
def zipped(name, data):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z: z.writestr(name, data)
    return b.getvalue()
def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
def nul_free_deflate(d):
    while True:
        blob = zlib.compress(d + b" " + os.urandom(8).hex().encode())
        if b"\0" not in blob: return blob
if kind == "png": data = png
elif kind == "png+zip": data = png + zipped("network.har", b"{\"authorization\":\"token " + tok + b"\"}")
elif kind == "ztxt": data = png[:-12] + chunk(b"zTXt", b"Comment\0\0" + zlib.compress(b"token " + tok)) + png[-12:]
elif kind == "jpg": data = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00token " + tok + b"\xff\xd9"
elif kind.startswith("zip"):
    data = b"token " + tok
    for i in range(int(kind[3:])): data = zipped("network.har" if i == 0 else "inner.zip", data)
elif kind == "tail": data = b"x" * 1100000 + b"\n\0\0" + zlib.compress(b"token " + tok)
elif kind == "zlibtail": data = b"x" * 1100000 + b"\n" + nul_free_deflate(b"authorization: token " + tok)
elif kind == "latin1": data = ("café token " + tok.decode() + "\n").encode("latin-1")
elif kind == "utf16": data = ("token " + tok.decode() + "\n").encode("utf-16")
open(out, "wb").write(data)
' "$@"
}
