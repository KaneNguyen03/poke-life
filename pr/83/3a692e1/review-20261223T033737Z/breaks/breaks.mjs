import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const clone = process.argv[2];
const { lockfileProblems } = await import(pathToFileURL(`${clone}/scripts/guards/plan-scope.mjs`).href);
const head = JSON.parse(readFileSync(`${clone}/package-lock.json`, 'utf8'));
const mysql = 'node_modules/mysql2';

const breaks = {
  'none (head as is)': () => {},
  'mysql2 resolved from another host': (l) => {
    l.packages[mysql].resolved = 'https://registry.example.com/mysql2/-/mysql2-3.25.0.tgz';
  },
  'mysql2 resolved to a git URL': (l) => {
    l.packages[mysql].resolved = 'git+https://github.com/sidorares/node-mysql2.git#v3.25.0';
  },
  'mysql2 integrity removed': (l) => {
    delete l.packages[mysql].integrity;
  },
  'mysql2 integrity sha1': (l) => {
    l.packages[mysql].integrity = 'sha1-AAAAAAAAAAAAAAAAAAAAAAAAAAA=';
  },
  'mysql2 version 3.25.1 with the 3.25.0 tarball': (l) => {
    l.packages[mysql].version = '3.25.1';
  },
};

for (const [name, mutate] of Object.entries(breaks)) {
  const lock = structuredClone(head);
  mutate(lock);
  const problems = lockfileProblems(lock);
  console.log(`${problems.length ? 'CAUGHT ' : 'MISSED '} ${name}: ${problems.join(' | ') || 'no problem'}`);
}
