const { createRequire } = require('node:module');
const [repo, port, web, holdSeconds] = process.argv.slice(2);
const { io } = createRequire(`${repo}/package.json`)('socket.io-client');
const api = `http://localhost:${port}`;
const allowed = `http://localhost:${web}`;

async function demoToken() {
  const response = await fetch(`${api}/api/v1/demo/sandboxes`, { method: 'POST' });
  if (response.status !== 201) throw new Error(`demo start answered ${response.status}`);
  return (await response.json()).accessToken;
}

function open(name, origin, auth) {
  const socket = io(`${api}/`, {
    path: '/api/v1/socket.io',
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    auth,
    extraHeaders: { origin },
  });
  return new Promise((resolve) => {
    socket.once('connect', () => resolve({ name, socket, result: 'connected' }));
    socket.once('connect_error', (error) => resolve({ name, socket, result: `refused ${error.message}` }));
  });
}

(async () => {
  const token = await demoToken();
  const results = await Promise.all([
    open('/ no token, allowed Origin', allowed, {}),
    open('/ valid token, allowed Origin', allowed, { token }),
    open('/ no token, Origin https://evil.example', 'https://evil.example', {}),
  ]);
  for (const { name, result } of results) console.log(`${name}: ${result}`);
  await new Promise((resolve) => setTimeout(resolve, Number(holdSeconds) * 1000));
  for (const { name, socket } of results) console.log(`${name}: after ${holdSeconds} s connected=${socket.connected}`);
  for (const { socket } of results) socket.close();
})().catch((error) => {
  console.error(String(error.message).split('\n')[0]);
  process.exit(1);
});
