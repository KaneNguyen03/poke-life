import os, signal, subprocess, sys, time, shutil

S = '<scratch>/stub'
C = '<scratch>/clone'
for how in ['INT to the runner', 'INT to the process group']:
    tag = how.replace(' ', '-')
    store, tmp, mark = f'{S}/stores/int-{tag}', f'{S}/tmp/int-{tag}', f'{S}/mark-int-{tag}'
    for p in (store, tmp):
        shutil.rmtree(p, ignore_errors=True)
    for p in (mark, mark + '.started'):
        if os.path.exists(p):
            os.remove(p)
    os.makedirs(tmp)
    env = {
        'HOME': os.environ['HOME'], 'PATH': f'{S}/bin:/usr/local/bin:/usr/bin:/bin', 'LANG': 'C.UTF-8', 'TMPDIR': tmp,
        'ANTHROPIC_BASE_URL': 'http://gw-fake.example.internal:8443/v1/tenant-fake-7731',
        'ANTHROPIC_AUTH_TOKEN': 'fake-token-value-for-redaction-test-0001', 'STUB_MODE': 'slow', 'STUB_MARK': mark,
    }
    def reset():
        os.setsid()
        signal.signal(signal.SIGINT, signal.SIG_DFL)
    p = subprocess.Popen(['bash', f'{C}/evals/review/run-case.sh', 'rv-v1-s5-jwt-secret-fallback', store], env=env,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=reset)
    for _ in range(200):
        if os.path.exists(mark + '.started'):
            break
        time.sleep(0.1)
    if how.endswith('runner'):
        os.kill(p.pid, signal.SIGINT)
    else:
        os.killpg(p.pid, signal.SIGINT)
    rc = p.wait()
    check = subprocess.run(['node', f'{S}/check.mjs', store, tmp], capture_output=True, text=True).stdout.strip()
    print(f"{how} during the session\texit {rc}\tsession ran to its end: {'yes' if os.path.exists(mark) else 'no'}\t{check}")
