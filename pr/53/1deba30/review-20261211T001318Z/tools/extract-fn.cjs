const [file, name] = process.argv.slice(2);
const t = require('node:fs').readFileSync(file, 'utf8');
const start = t.indexOf(`\n${name}() {\n`) + 1;
const end = t.indexOf(`\n' "$@"\n}\n`, start) + `\n' "$@"\n}\n`.length;
if (start < 1 || end < start) process.exit(1);
process.stdout.write(t.slice(start, end));
