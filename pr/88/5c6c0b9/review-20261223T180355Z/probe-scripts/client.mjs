const [base, headerIp, count = '1', label = ''] = process.argv.slice(2);
const statuses = [];
for (let i = 0; i < Number(count); i++) {
  try {
    const headers = { 'content-type': 'application/json' };
    if (headerIp && headerIp !== '-') headers['cf-connecting-ip'] = headerIp;
    const r = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers,
      body: '{}',
      signal: AbortSignal.timeout(4000),
    });
    statuses.push(r.status);
  } catch (e) {
    statuses.push(e.cause?.code ?? e.name);
  }
}
console.log(`${label} CF-Connecting-IP=${headerIp} x${count}: ${statuses.join(' ')}`);
