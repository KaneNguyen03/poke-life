import re, html, sys
t = open(sys.argv[1], encoding='utf8').read()
t = re.sub(r'<script.*?</script>|<style.*?</style>', '', t, flags=re.S)
t = html.unescape(re.sub(r'<[^>]+>', ' ', t)); t = re.sub(r'\s+', ' ', t)
t = re.sub(r" ([,.;:)])", r"\1", t); t = re.sub(r"([(]) ", r"\1", t)
for q in sys.argv[2:]:
    i = t.find(q)
    print(f"[{'FOUND' if i >= 0 else 'NOT FOUND'}] {q!r}" + (f"\n   ...{t[max(0,i-160):i+len(q)+160]}..." if i >= 0 else ''))
