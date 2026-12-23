import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const [root, ...named] = process.argv.slice(2);
const { featureFor } = await import(pathToFileURL(join(root, 'packages/config/allure/index.js')).href);
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f));
for (const f of [...tracked, ...named]) console.log(`${f}\t${featureFor(f)}`);
