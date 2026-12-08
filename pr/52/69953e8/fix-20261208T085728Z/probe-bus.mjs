import { createRequire } from 'node:module';

const [api] = process.argv.slice(2);
createRequire(`${api}/package.json`)('reflect-metadata');
const { OrderEvents } = await import(`${api}/dist/common/order-events.js`);

const events = new OrderEvents();
const change = (orderId) => ({
  orderId,
  userId: '00000000-0000-4000-8000-0000000000a1',
  sandboxId: null,
  from: null,
  to: 'PLACED',
  at: new Date(),
});
const calls = [];
events.subscribe(async (each) => {
  await Promise.resolve();
  calls.push(each.orderId);
  if (calls.length === 1) throw new Error('injected async handler failure');
});
process.on('exit', (code) => {
  console.log(`process exit code ${code}; async handler calls: ${calls.join(', ')}`);
});

events.publish(change('first'));
console.log('first publish returned');
await new Promise((resolve) => setTimeout(resolve, 100));
events.publish(change('second'));
console.log('second publish ran');
await new Promise((resolve) => setTimeout(resolve, 100));
