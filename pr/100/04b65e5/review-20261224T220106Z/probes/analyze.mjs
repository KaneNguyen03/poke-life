import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const en = JSON.parse(readFileSync(new URL('apps/web/src/shared/i18n/locales/en.json', root)));
const vi = JSON.parse(readFileSync(new URL('apps/web/src/shared/i18n/locales/vi.json', root)));
const longest = (s) => s.split(/\{\w+\}/).sort((a, b) => b.length - a.length)[0].trim();
const viPhrases = [];
const enPhrases = [];
for (const k of Object.keys(en)) {
  if (vi[k] === undefined || vi[k] === en[k]) continue;
  const v = longest(vi[k]);
  const e = longest(en[k]);
  if (v.length >= 5 && !Object.values(en).some((x) => x.includes(v))) viPhrases.push(v);
  if (e.length >= 5 && !Object.values(vi).some((x) => x.includes(e))) enPhrases.push(e);
}
const VIW = /[^\s]*[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ][^\s]*/giu;

export function classify(text) {
  const v = viPhrases.filter((p) => text.includes(p));
  const e = enPhrases.filter((p) => text.includes(p));
  const words = [...new Set(text.match(VIW) ?? [])];
  return { viUi: v.length, enUi: e.length, viSample: v.slice(0, 3), viWords: words.slice(0, 12) };
}

export function firstThree(rec) {
  if (!rec || rec.frames.length === 0) return null;
  const i = rec.frames.findIndex((f) => f.text.trim() !== '');
  if (i < 0) return null;
  const n0 = rec.frames[i].n;
  const at = (n) => [...rec.frames].reverse().find((f) => f.n <= n);
  return [n0, n0 + 1, n0 + 2].map((n) => at(n));
}

export function lines(path) {
  return readFileSync(path, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

if (process.argv[2] === 'cold') {
  for (const row of lines(process.argv[3])) {
    if (row.step === 'navigator.languages') {
      console.log(`${row.scenario} | navigator.languages ${row.rec.url}`);
      continue;
    }
    const three = firstThree(row.rec);
    if (!three) {
      console.log(`${row.scenario} | ${row.step} | NO TEXT FRAME (frames=${row.rec?.frames.length ?? 'none'})`);
      continue;
    }
    const desc = three.map((f) => {
      const c = classify(f.text);
      return `n${f.n} t${f.t} lang=${f.lang} pressed=${f.pressed || '-'} viUi=${c.viUi} enUi=${c.enUi} h1="${f.h1.slice(0, 32)}"`;
    });
    const all = row.rec.frames.filter((f) => f.text.trim() !== '');
    const anyVi = all.filter((f) => classify(f.text).viUi > 0).length;
    const anyEn = all.filter((f) => classify(f.text).enUi > 0).length;
    const langs = [...new Set(all.map((f) => f.lang))].join(',');
    const words = [...new Set(all.flatMap((f) => classify(f.text).viWords))].slice(0, 10).join(' ');
    console.log(`${row.scenario} | ${row.step} | ${desc.join(' || ')} | all text frames: ${all.length}, with vi UI ${anyVi}, with en UI ${anyEn}, langs ${langs} | vi-letter words: ${words}`);
  }
}
