import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const [clone, mainMap] = process.argv.slice(2);
const head = await import(pathToFileURL(`${clone}/packages/config/allure/index.js`).href);
const main = await import(pathToFileURL(mainMap).href);

const tracked = execFileSync('git', ['-C', clone, 'ls-files'], { encoding: 'utf8' }).split('\n');
const isTest = (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f);
const all = tracked.filter(isTest);
const vitest = all.filter((f) => /^(apps|packages)\//.test(f));
console.log(`tracked test or spec files: ${all.length}`);
console.log(`  under apps/ or packages/ (Vitest, labelled by featureFor): ${vitest.length}`);
console.log(`  elsewhere: ${all.length - vitest.length} (${[...new Set(all.filter((f) => !vitest.includes(f)).map((f) => f.split('/')[0]))].join(', ')})`);

const moved = [];
const tally = new Map();
for (const f of all) {
  const before = main.featureFor(f, main.FEATURES);
  const after = head.featureFor(f, head.FEATURES);
  const k = `${before} -> ${after}`;
  tally.set(k, (tally.get(k) ?? 0) + 1);
  if (before !== after) moved.push({ f, before, after });
}
console.log('\nfeature on main -> feature on head, count of files:');
for (const [k, n] of [...tally].sort()) console.log(`  ${String(n).padStart(3)}  ${k}`);
console.log(`\nmoved: ${moved.length} of ${all.length}`);
for (const m of moved) console.log(`  ${m.f}: ${m.before} -> ${m.after}`);

const chatish = tracked.filter((f) => /chat/i.test(f));
console.log('\nevery tracked path with "chat" in it, main -> head:');
for (const f of chatish) console.log(`  ${f}: ${main.featureFor(f, main.FEATURES)} -> ${head.featureFor(f, head.FEATURES)}`);

const shape = [
  'apps/web/src/features/chat/ChatDrawer.tsx',
  'apps/web/src/features/chat/ChatDrawer.test.tsx',
  'apps/web/src/features/chat/useChat.ts',
  'apps/web/src/features/admin/chat/AdminInbox.tsx',
  'apps/web/src/features/admin/chat/AdminInbox.test.tsx',
  'apps/web/src/features/admin/chat/ThreadView.tsx',
  'apps/web/src/features/admin/users/UsersPage.tsx',
  'apps/web/src/features/admin/AdminHome.tsx',
  'apps/api/test/chat/chat.int.test.ts',
  'apps/api/src/modules/chatbot/x.test.ts',
  'apps/web/src/features/chatter/x.test.ts',
];
console.log('\nPR 18-shaped and edge paths, main -> head:');
for (const f of shape) console.log(`  ${f}: ${main.featureFor(f, main.FEATURES)} -> ${head.featureFor(f, head.FEATURES)}`);
