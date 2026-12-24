import os, sys
target = sys.argv[1]
for p in sorted(int(x) for x in os.listdir('/proc') if x.isdigit()):
    try:
        fds = os.listdir(f'/proc/{p}/fd')
    except OSError:
        continue
    hits = []
    for fd in fds:
        try:
            if os.readlink(f'/proc/{p}/fd/{fd}') == target:
                hits.append(fd)
        except OSError:
            pass
    if hits:
        st = open(f'/proc/{p}/stat').read().rsplit(')', 1)[1].split()
        cmd = open(f'/proc/{p}/cmdline', 'rb').read().replace(b'\0', b' ').decode(errors='replace')[:120]
        std = []
        for n in (1, 2):
            try:
                std.append(os.readlink(f'/proc/{p}/fd/{n}'))
            except OSError:
                std.append('?')
        print(f'  fd{",".join(hits)} -> infra: pid={p} ppid={st[1]} pgid={st[2]} sid={st[3]} stdout={std[0]} stderr={std[1]} {cmd}')
