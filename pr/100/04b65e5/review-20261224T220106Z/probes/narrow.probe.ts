import { appendFileSync, mkdirSync } from 'node:fs';
import { test } from '../../e2e/fixtures';
import { collect, injectRecorder } from './recorder';

const out = process.env.PROBE_OUT ?? `${__dirname}/out`;
const label = process.env.PROBE_LABEL ?? 'build';
mkdirSync(out, { recursive: true });

test.use({ locale: 'en-US' });

test('narrow header, Vietnamese stored, first frames', async ({ page, context }) => {
  await injectRecorder(context);
  const cdp = await context.newCDPSession(page);
  await page.goto('/login');
  await page.evaluate(() => localStorage.setItem('poke-locale', 'vi'));
  for (const width of [340, 375, 1280])
    for (const path of ['/build', '/', '/cart'])
      for (let run = 1; run <= (path === '/build' ? 3 : 1); run += 1) {
        await page.setViewportSize({ width, height: 800 });
        const shots: { t: number; data: string }[] = [];
        const onFrame = ({ data, metadata, sessionId }: { data: string; metadata: { timestamp?: number }; sessionId: number }) => {
          shots.push({ t: metadata.timestamp ?? 0, data });
          void cdp.send('Page.screencastFrameAck', { sessionId });
        };
        cdp.on('Page.screencastFrame', onFrame);
        await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
        await page.goto(path);
        await page.waitForTimeout(1500);
        await cdp.send('Page.stopScreencast');
        cdp.off('Page.screencastFrame', onFrame);
        const rec = await collect(page);
        const firstText = rec?.frames.find((f) => f.h1 !== '');
        appendFileSync(
          `${out}/narrow-${label}.jsonl`,
          `${JSON.stringify({ label, width, path, run, rec, shotCount: shots.length, firstTextT: firstText?.t ?? null })}\n`,
        );
        const dir = `${out}/shots-${label}`;
        mkdirSync(dir, { recursive: true });
        const { writeFileSync } = await import('node:fs');
        shots.slice(0, 12).forEach((s, i) =>
          writeFileSync(`${dir}/${String(width)}${path.replace(/\//g, '_') || '_'}-r${String(run)}-${String(i).padStart(2, '0')}.png`, Buffer.from(s.data, 'base64')),
        );
      }
});
