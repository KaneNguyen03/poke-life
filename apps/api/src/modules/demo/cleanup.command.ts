// Deletes expired demo sandboxes once and exits (design §6.5). From apps/api:
//   npm run demo:cleanup                          (from source)
//   node dist/modules/demo/cleanup.command.js     (from the build)
// It reads the API's own environment (DATABASE_URL, JWT_SECRET, ...). Production runs it hourly
// from a systemd timer (plan PR 21b). Exit code 0 on success, 1 on failure.
import 'reflect-metadata';
import { Clock } from '../../common/clock.js';
import { AppConfig } from '../config/app-config.js';
import { parseEnv } from '../config/config.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SandboxCleanup } from './sandbox-cleanup.js';

const prisma = new PrismaService(new AppConfig(parseEnv(process.env)));
try {
  const { cutoff, deleted } = await new SandboxCleanup(prisma, new Clock()).run();
  console.log(JSON.stringify({ event: 'sandbox_cleanup', cutoff: cutoff.toISOString(), deleted }));
} catch (error) {
  console.error(
    JSON.stringify({
      event: 'sandbox_cleanup_failed',
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
