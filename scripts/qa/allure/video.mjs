import { randomUUID } from 'node:crypto';
import { copyFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const [dir, ...videos] = process.argv.slice(2);
if (!videos.length) throw new Error('Expected at least one video');
const uuid = randomUUID();
const attachments = videos.map((video, i) => {
  const ext = extname(video);
  if (!['.mp4', '.webm'].includes(ext)) throw new Error(`Expected .webm or .mp4: ${video}`);
  const source = `${uuid}-${i}-attachment${ext}`;
  copyFileSync(video, join(dir, source));
  return { name: basename(video), source, type: `video/${ext.slice(1)}` };
});
const times = videos.map((video) => Math.floor(statSync(video).mtimeMs));
writeFileSync(
  join(dir, `${uuid}-result.json`),
  JSON.stringify({
    uuid,
    name: 'External live scenario recording',
    fullName: 'poke-life#external-live-scenario-recording',
    historyId: 'poke-life-external-live-scenario-recording',
    status: 'passed',
    stage: 'finished',
    description:
      "Externally recorded video, one attachment per browser tab. Passed means the videos were attached; the scenario itself was checked by the recording script, not by this result. Times are the video files' modification times.",
    start: Math.min(...times),
    stop: Math.max(...times),
    labels: [
      { name: 'feature', value: 'Menu and demo entry' },
      { name: 'story', value: 'Live scenario' },
    ],
    attachments,
  }),
);
