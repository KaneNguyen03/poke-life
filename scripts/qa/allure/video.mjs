import { randomUUID } from 'node:crypto';
import { copyFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const [dir, began, ...pairs] = process.argv.slice(2);
const start = Number(began);
if (!Number.isSafeInteger(start))
  throw new Error('Expected <dir> <run start in ms> (<feature> <video>)...');
if (!pairs.length || pairs.length % 2)
  throw new Error('Expected <dir> <run start in ms> (<feature> <video>)...');
const byFeature = new Map();
for (let i = 0; i < pairs.length; i += 2) {
  const [feature, video] = [pairs[i], pairs[i + 1]];
  if (!feature) throw new Error(`No feature for ${video}`);
  byFeature.set(feature, [...(byFeature.get(feature) ?? []), video]);
}
for (const [feature, videos] of byFeature) {
  const uuid = randomUUID();
  const attachments = videos.map((video, i) => {
    const ext = extname(video);
    if (!['.mp4', '.webm'].includes(ext)) throw new Error(`Expected .webm or .mp4: ${video}`);
    const source = `${uuid}-${i}-attachment${ext}`;
    copyFileSync(video, join(dir, source));
    return { name: basename(video), source, type: `video/${ext.slice(1)}` };
  });
  writeFileSync(
    join(dir, `${uuid}-result.json`),
    JSON.stringify({
      uuid,
      name: 'Recording attached; the scenario is not judged here',
      fullName: `poke-life#live-scenario-recording#${feature}`,
      historyId: `poke-life-live-scenario-recording-${feature}`,
      stage: 'finished',
      description:
        "Externally recorded video, one attachment per browser tab. This result has no status: it only carries the recording, and the scenario is judged by the run that recorded it, not here. Its time is the run's, from the reset of the database to the merge.",
      start,
      stop: Date.now(),
      labels: [
        { name: 'feature', value: feature },
        { name: 'story', value: 'Live scenario recording' },
        { name: 'suite', value: 'Live scenario recordings' },
      ],
      attachments,
    }),
  );
}
