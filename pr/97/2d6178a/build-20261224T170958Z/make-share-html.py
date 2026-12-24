import sys

samples = "<samples>"
repo = sys.argv[1]
page = open(f"{samples}/sample-2/page.html", encoding="utf-8").read()
css = open(f"{samples}/assets/share.css", encoding="utf-8").read()

swaps_css = [("url('fonts/", "url('../../../apps/web/public/fonts/")]
for old, new in swaps_css:
    assert css.count(old) == 6, (old, css.count(old))
    css = css.replace(old, new)

link = '<link rel="stylesheet" href="../assets/share.css">\n'
swaps_page = [
    (link, "<style>\n" + css + "</style>\n"),
    ('src="../assets/classic-salmon-1024.webp"', 'src="../../../apps/web/public/images/products/classic-salmon-1024.webp"'),
    ('src="../assets/lockup.svg"', 'src="lockup.svg"'),
]
for old, new in swaps_page:
    assert page.count(old) == 1, old
    page = page.replace(old, new)

open(f"{repo}/docs/design/logo/share.html", "w", encoding="utf-8").write(page)
print("written; substitutions:", [o.strip() for o, _ in swaps_page], "and font url x6")
