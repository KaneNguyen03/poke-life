import sys
p = sys.argv[1]; s = open(p).read()
a = "        return [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]"
b = "        const inert = getComputedStyle(element).pointerEvents === 'none';\n        if (inert) (element as HTMLElement).style.setProperty('pointer-events', 'auto');\n        const cut = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]"
c = "          )\n          .filter(({ x, y }) => x >= 0"
d = "          )\n          .concat([\n            { x: box.left + 1, y: box.top + box.height / 2 },\n            { x: box.right - 1, y: box.top + box.height / 2 },\n            { x: box.left + box.width / 2, y: box.top + 1 },\n            { x: box.left + box.width / 2, y: box.bottom - 1 },\n          ])\n          .filter(({ x, y }) => x >= 0"
e = "            return !onTop || !element.contains(onTop);\n          });\n      };"
f = "            return !onTop || !element.contains(onTop);\n          });\n        if (inert) (element as HTMLElement).style.removeProperty('pointer-events');\n        return cut;\n      };"
for o, n in ((a, b), (c, d), (e, f)):
    assert s.count(o) == 1, o
    s = s.replace(o, n)
open(p, 'w').write(s)
