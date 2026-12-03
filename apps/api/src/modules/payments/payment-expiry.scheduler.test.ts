import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from '../../../test/setup/app.js';
import { PaymentExpiry, type ExpiryResult } from './payment-expiry.js';
import { PaymentExpiryScheduler } from './payment-expiry.scheduler.js';

const MINUTE = 60_000;
const DONE: ExpiryResult = { cutoff: new Date(0), expired: 0 };

function pending() {
  const { promise, resolve: finish } = Promise.withResolvers<ExpiryResult>();
  return { promise, finish };
}

describe('PaymentExpiryScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function started(run: () => Promise<ExpiryResult>) {
    const job = { run: vi.fn(run) };
    const scheduler = new PaymentExpiryScheduler(job);
    scheduler.onApplicationBootstrap();
    return { job, scheduler };
  }

  it('does not run at bootstrap, then runs once a minute', async () => {
    const { job, scheduler } = started(() => Promise.resolve(DONE));
    await vi.advanceTimersByTimeAsync(0);
    expect(job.run).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(MINUTE - 1);
    expect(job.run).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(job.run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(job.run).toHaveBeenCalledTimes(3);
    await scheduler.onModuleDestroy();
  });

  it('does not keep the process alive', () => {
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    started(() => Promise.resolve(DONE));
    const timer = setIntervalSpy.mock.results[0]?.value as NodeJS.Timeout;
    expect(timer.hasRef()).toBe(false);
  });

  it('skips a tick while a run is in flight', async () => {
    const slow = pending();
    const { job, scheduler } = started(() => slow.promise);
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(job.run).toHaveBeenCalledTimes(1);
    slow.finish(DONE);
    job.run.mockResolvedValue(DONE);
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(job.run).toHaveBeenCalledTimes(2);
    await scheduler.onModuleDestroy();
  });

  it('logs a failed run and runs again at the next tick', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { job, scheduler } = started(() => Promise.reject(new Error('database is down')));
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(error).toHaveBeenCalledWith(
      'payment_expiry_failed',
      expect.stringContaining('database is down'),
    );
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(job.run).toHaveBeenCalledTimes(2);
    await scheduler.onModuleDestroy();
  });

  it('waits in onModuleDestroy for the run in flight, and runs nothing after it', async () => {
    const slow = pending();
    const { job, scheduler } = started(() => slow.promise);
    await vi.advanceTimersByTimeAsync(MINUTE);
    let destroyed = false;
    const destroying = scheduler.onModuleDestroy().then(() => {
      destroyed = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(destroyed).toBe(false);
    slow.finish(DONE);
    await destroying;
    expect(destroyed).toBe(true);
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(job.run).toHaveBeenCalledTimes(1);
  });
});

describe('PaymentExpiryScheduler in the app', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is registered in AppModule and runs PaymentExpiry a minute after boot, not before', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const run = vi.spyOn(PaymentExpiry.prototype, 'run').mockResolvedValue(DONE);
    const { app } = await startApp();
    try {
      expect(app.get(PaymentExpiryScheduler)).toBeInstanceOf(PaymentExpiryScheduler);
      await vi.advanceTimersByTimeAsync(MINUTE - 1);
      expect(run).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(run).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
