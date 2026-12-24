const fs = require('node:fs');
const path = require('node:path');

const repo = process.env.REPO;
const scratch = process.env.SCRATCH;
const out = '<build-captures>/captures';
const { chromium } = require(path.join(repo, 'node_modules/playwright'));
const fonts = path.join(repo, 'apps/web/public/fonts');

const fontFaces = ['400', '500', '600', '700']
  .flatMap((weight) => [
    `@font-face{font-family:'Be Vietnam Pro';font-weight:${weight};src:url('file://${fonts}/be-vietnam-pro-vietnamese-${weight}.woff2') format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}`,
    `@font-face{font-family:'Be Vietnam Pro';font-weight:${weight};src:url('file://${fonts}/be-vietnam-pro-latin-${weight}.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}`,
  ])
  .concat([
    `@font-face{font-family:'Fraunces';font-weight:100 900;src:url('file://${fonts}/fraunces-vietnamese-100_900.woff2') format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}`,
    `@font-face{font-family:'Fraunces';font-weight:100 900;src:url('file://${fonts}/fraunces-latin-100_900.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}`,
  ])
  .join('\n');

const base = `
${fontFaces}
*{box-sizing:border-box}
body{margin:0;background:#fbf5ec;color:#2a1f1a;font-family:'Be Vietnam Pro',sans-serif;font-weight:400}
h1{font-family:'Fraunces',serif;font-variation-settings:'SOFT' 100,'WONK' 0;font-weight:650;font-size:34px;letter-spacing:-0.02em;margin:0 0 8px}
.lede{font-size:16px;line-height:1.5;margin:0 0 24px;color:#6b5a4e;max-width:1000px}
`;

(async () => {
  const browser = await chromium.launch();
  try {
    const built = await browser.newPage();
    await built.goto('file://' + path.join(repo, 'apps/web/dist/index.html'));
    const head = await built.evaluate(() => {
      const meta = (selector) => document.head.querySelector(selector)?.getAttribute('content') ?? null;
      return {
        ogTitle: meta('meta[property="og:title"]'),
        ogDescription: meta('meta[property="og:description"]'),
        description: meta('meta[name="description"]'),
        ogImageAlt: meta('meta[property="og:image:alt"]'),
        title: document.title,
        ogUrl: meta('meta[property="og:url"]'),
        ogImage: meta('meta[property="og:image"]'),
      };
    });
    await built.close();
    fs.writeFileSync(path.join(scratch, 'head-values.json'), JSON.stringify(head, null, 2));

    const rows = [
      ['og:title', head.ogTitle, 'Tiêu đề của bản xem trước khi ai đó dán đường link vào khung chat'],
      ['og:description', head.ogDescription, 'Dòng chữ nằm dưới ảnh trong bản xem trước đó'],
      ['<meta name="description">', head.description, 'Công cụ tìm kiếm có thể hiện dòng này dưới tiêu đề của kết quả, hoặc tự viết một dòng khác'],
      ['og:image:alt', head.ogImageAlt, 'Điều trình đọc màn hình đọc lên thay cho ảnh'],
      ['<title>', head.title, 'Tiêu đề trên thẻ của trình duyệt; công cụ tìm kiếm thường lấy dòng này làm tiêu đề của kết quả'],
    ];
    const stringsHtml = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${base}
.page{width:1400px;padding:44px 56px 48px}
table{border-collapse:collapse;width:100%;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 0 0 1px #eadccb}
th,td{text-align:left;vertical-align:top;padding:16px 18px;border-bottom:1px solid #eadccb;font-size:17px;line-height:1.45}
th{background:#f4eadb;font-weight:600;font-size:15px}
td.tag{font-weight:600;white-space:nowrap;color:#a3391a}
td.value{font-weight:500}
td.where{color:#6b5a4e}
.foot{font-size:14px;color:#6b5a4e;margin-top:16px;line-height:1.5}
</style></head><body><div class="page">
<h1>Các dòng chữ công khai trong phần đầu trang</h1>
<p class="lede">Đọc tự động từ trang đã build (<b>apps/web/dist/index.html</b>), không gõ lại bằng tay. Mỗi dòng giữ đúng như phần đầu trang chứa, bên cạnh là thẻ của nó và nơi người đọc gặp nó.</p>
<table><thead><tr><th>Thẻ</th><th>Dòng chữ, đúng như trong phần đầu trang</th><th>Người đọc gặp nó ở đâu</th></tr></thead><tbody id="rows"></tbody></table>
<p class="foot">Các dòng chữ giữ nguyên tiếng Anh: phần đầu trang chỉ có một bản, dùng chung cho mọi người đọc. Dòng mô tả và chữ thay thế cho ảnh (alt) là cách viết của người dựng; ghi chú ảnh do AI tạo nằm trong dòng mô tả, đúng chỗ đã chọn.</p>
</div></body></html>`;
    const stringsPath = path.join(scratch, 'strings.html');
    fs.writeFileSync(stringsPath, stringsHtml);

    const previewHtml = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${base}
.page{width:1100px;padding:44px 56px 52px}
.row{display:flex;gap:40px}
.phone{width:400px;border-radius:30px;padding:22px 18px 26px}
.light{background:#f1f1f3;color:#1f1f22}.dark{background:#111214;color:#f2f2f4}
.label{font-size:12px;text-align:center;opacity:.75;margin-bottom:14px}
.msg{font-size:15px;margin:0 0 8px 4px;color:#3b6fd8}.dark .msg{color:#8ab4ff}
.card{width:340px;border-radius:18px;overflow:hidden;font-size:15px}
.light .card{background:#fff}.dark .card{background:#26272b}
.card img{display:block;width:340px;height:178.5px}
.meta{padding:12px 14px 14px}.t{font-weight:600}.d{margin-top:4px;line-height:1.4}.h{margin-top:6px;font-size:13px;opacity:.65}
</style></head><body><div class="page">
<h1>Bản xem trước khi dán đường link</h1>
<p class="lede">Bản mô phỏng vẽ bằng HTML, không phải ứng dụng thật nào. Ảnh là <b>share.png</b> của trang đã build; tiêu đề, dòng mô tả và tên miền đọc tự động từ phần đầu trang đó. Ứng dụng thật có thể cắt dòng mô tả, hoặc không hiện nó.</p>
<div class="row">
  <div class="phone light"><div class="label">Mô phỏng, nền sáng (HTML, không phải ứng dụng thật)</div><div class="msg" data-host></div><div class="card"><img src="file://${path.join(repo, 'apps/web/dist/share.png')}" alt=""><div class="meta"><div class="t" data-title></div><div class="d" data-description></div><div class="h" data-host></div></div></div></div>
  <div class="phone dark"><div class="label">Mô phỏng, nền tối (HTML, không phải ứng dụng thật)</div><div class="msg" data-host></div><div class="card"><img src="file://${path.join(repo, 'apps/web/dist/share.png')}" alt=""><div class="meta"><div class="t" data-title></div><div class="d" data-description></div><div class="h" data-host></div></div></div></div>
</div></div></body></html>`;
    const previewPath = path.join(scratch, 'preview.html');
    fs.writeFileSync(previewPath, previewHtml);

    const shoot = async (file, width, png, fill) => {
      const page = await browser.newPage({ viewport: { width, height: 600 }, deviceScaleFactor: 1 });
      await page.goto('file://' + file);
      await page.evaluate(fill, { rows, head });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      const fontsLoaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`));
      await page.screenshot({ path: path.join(out, png), fullPage: true });
      await page.close();
      return fontsLoaded;
    };
    const s1 = await shoot(stringsPath, 1400, 'cac-dong-chu-cong-khai.png', ({ rows }) => {
      const body = document.getElementById('rows');
      for (const [tag, value, where] of rows) {
        const tr = document.createElement('tr');
        for (const [text, cls] of [[tag, 'tag'], [value, 'value'], [where, 'where']]) {
          const td = document.createElement('td');
          td.className = cls;
          td.textContent = text;
          tr.appendChild(td);
        }
        body.appendChild(tr);
      }
    });
    const s2 = await shoot(previewPath, 1100, 'ban-xem-truoc-mo-phong.png', ({ head }) => {
      const host = new URL(head.ogUrl).host;
      document.querySelectorAll('[data-title]').forEach((el) => { el.textContent = head.ogTitle; });
      document.querySelectorAll('[data-description]').forEach((el) => { el.textContent = head.ogDescription; });
      document.querySelectorAll('[data-host]').forEach((el) => { el.textContent = host; });
    });
    console.log(JSON.stringify({ head, fontsStrings: s1, fontsPreview: s2 }, null, 2));
  } finally {
    await browser.close();
  }
})();
