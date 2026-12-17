import sys,re
t=open(sys.argv[1]).read()
blocks=t.split('Error: expect(received).toEqual(expected)')[1:]
for n,block in enumerate(blocks,1):
    state=None; cell=None
    for line in block.splitlines():
        if line.strip().startswith('at ') or 'Error Context' in line: break
        m=re.match(r'^\s+[-+]?\s*"(signedOut|signedIn)": Object',line)
        if m: state=m.group(1); continue
        m=re.match(r'^\s+\+\s+"((?:en|vi) \d+ px \d+%)": Array \[',line)
        if m: cell=m.group(1); continue
        m=re.match(r'^\s+\+\s+"(.*)",?$',line)
        if m and cell: print(f"case{n}", state or '-', cell,'|',m.group(1))
