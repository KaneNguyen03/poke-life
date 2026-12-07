const { createRequire } = require('node:module');
const [repo, port, web] = process.argv.slice(2);
const { io } = createRequire(`${repo}/package.json`)('socket.io-client');
const version = createRequire(`${repo}/package.json`)('socket.io-client/package.json').version;
const url = `http://localhost:${port}/rt`;
const socket = io(url, {
  path: '/api/v1/socket.io',
  transports: ['websocket'],
  reconnection: false,
  extraHeaders: { origin: `http://localhost:${web}` },
});
console.log(`socket.io-client ${version}: connecting to ${url} (path /api/v1/socket.io) with no auth token`);
const done = (line, code) => {
  console.log(line);
  socket.close();
  process.exit(code);
};
socket.on('connect', () => done('connected: NOT refused', 1));
socket.on('connect_error', (error) => done(`refused: connect_error "${error.message}", active=${socket.active}`, 0));
setTimeout(() => done('no answer in 5 s', 2), 5_000);
