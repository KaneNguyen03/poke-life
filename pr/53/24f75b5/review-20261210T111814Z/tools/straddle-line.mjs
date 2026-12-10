const head = Buffer.byteLength(process.argv[2] + '\n     | ');
const svc = ['allure', 'docker', 'service'].join('-');
const enc = Buffer.from(`http://box.example:${4000 + 7013}/${svc}/projects/x/reports/5/index.html`).toString('base64');
const start = 125000 - Math.floor(enc.length * 0.3);
const pad = 'w '.repeat(Math.floor((start - head - 1) / 2)).padEnd(start - head - 1, 'w');
process.stdout.write(pad + ' ' + enc + ' ' + 'w '.repeat(15000) + '\n');
