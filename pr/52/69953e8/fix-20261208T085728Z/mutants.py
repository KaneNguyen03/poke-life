import os, re, subprocess, time

C = '/tmp/tmp.QhxwSZOAlp/clone'
N = '/tmp/tmp.5NksqIlIEC'
B = 'apps/api/src/common/order-events.ts'
OE = 'npx vitest run --project int test/orders/order-events'

M = [
    ('S1-break-no-async-catch', B, '        const result = handler(change);\n        if (result instanceof Promise) result.catch(failed);', '        void handler(change);'),
    ('catch-removed-entirely', B, '      try {\n        const result = handler(change);\n        if (result instanceof Promise) result.catch(failed);\n      } catch (error) {\n        failed(error);\n      }', '      void handler(change);'),
    ('R5-stop-does-nothing', B, '      this.handlers.delete(handler);\n', ''),
    ('R3-error-swallowed-without-log', B, '    const failed = (error: unknown) => {\n', '    const failed = (error: unknown) => {\n      if (error !== null) return;\n'),
    ('R8-stop-at-first-error', B, '      } catch (error) {\n        failed(error);\n      }', '      } catch (error) {\n        failed(error);\n        return;\n      }'),
]


def load():
    return float(open('/proc/loadavg').read().split()[0])


for name, path, old, new in M:
    for _ in range(45):
        if load() <= 4:
            break
        time.sleep(20)
    start = load()
    p = os.path.join(C, path)
    s = open(p).read()
    if old not in s:
        print(f'{name}: MUTATION DID NOT APPLY')
        continue
    open(p, 'w').write(s.replace(old, new, 1))
    diff = subprocess.run(['git', 'diff', '--', path], cwd=C, capture_output=True, text=True).stdout
    r = subprocess.run(OE, shell=True, cwd=os.path.join(C, 'apps/api'), capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '--', path], cwd=C)
    out = re.sub(r'\x1b\[[0-9;]*m', '', r.stdout + r.stderr)
    open(f'{N}/{name}.log', 'w').write(f'load at start {start}\n$ cd apps/api && {OE}\n# mutation\n{diff}\n# output\n{out}\n# exit {r.returncode}\n')
    tests = [l.strip() for l in out.splitlines() if re.search(r'Tests .*(passed|failed)', l)]
    fails = [l.strip() for l in out.splitlines() if re.search(r'(×|Unhandled Rejection|AssertionError)', l)]
    print(f'{name}: exit={r.returncode} {tests[-1] if tests else ""}')
    for l in fails[:4]:
        print('   ', l[:200])
