import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const CLONE = '/tmp/tmp.4Wio0y7Qbt/clone';
const LOG = '/tmp/tmp.4Wio0y7Qbt/logs/41-mutants.log';
const API = { cwd: `${CLONE}/apps/api` };
const WEB = { cwd: `${CLONE}/apps/web` };
const INT_RT = { ...API, cmd: 'npx --no-install vitest run --project int src/modules/realtime' };
const INT_EV = { ...API, cmd: 'npx --no-install vitest run --project int test/orders/order-events' };
const INT_AUTHZ = { ...API, cmd: 'npx --no-install vitest run --project int test/authz src/modules/http' };
const UNIT_API = { ...API, cmd: 'npx --no-install vitest run --project unit src/modules/http src/modules/auth' };
const WEB_RT = { ...WEB, cmd: 'npx --no-install vitest run src/shared/realtime src/features/orders src/shared/api' };
const G = 'apps/api/src/modules/realtime/realtime.gateway.ts';

const MUTANTS = [
  { id: 'M1', what: 'Origin check accepts a handshake with no Origin header', file: G,
    find: "if (!this.origins.has(socket.handshake.headers.origin ?? '')) return refusal('FORBIDDEN');",
    repl: "const o = socket.handshake.headers.origin; if (o !== undefined && !this.origins.has(o)) return refusal('FORBIDDEN');", run: [INT_RT] },
  { id: 'M2', what: 'a refresh cookie is accepted in place of the handshake token', file: G,
    find: '    if (!verified) return refusal(\'UNAUTHENTICATED\');',
    repl: "    if (!verified && socket.handshake.headers.cookie?.includes('poke_rt_')) { socket.data = { actor: { userId: '00000000-0000-4000-8000-000000000000', role: 'CUSTOMER', sandboxId: null }, expiresAt: new Date(Date.now() + 60_000) }; return undefined; }\n    if (!verified) return refusal('UNAUTHENTICATED');", run: [INT_RT] },
  { id: 'M3', what: 'events no longer go to the real admin\'s room', file: G,
    find: 'return [orderRoom(change.orderId), userRoom(change.userId), adminRoom(REAL_SCOPE), ...sandbox];',
    repl: 'return [orderRoom(change.orderId), userRoom(change.userId), ...sandbox];', run: [INT_RT] },
  { id: 'M4', what: 'order.unwatch joins the named order room instead of leaving it', file: G,
    find: 'await socket.leave(orderRoom(parsed.data.orderId));',
    repl: 'await socket.join(orderRoom(parsed.data.orderId));', run: [INT_RT] },
  { id: 'M4b', what: 'order.unwatch never leaves the room', file: G,
    find: 'await socket.leave(orderRoom(parsed.data.orderId));',
    repl: 'void parsed;', run: [INT_RT] },
  { id: 'M5', what: 'the web hands an event over without parsing it', file: 'apps/web/src/shared/realtime/realtime.ts',
    find: '      const parsed = schema.safeParse(payload);\n      if (parsed.success) subscriber.onEvent(parsed.data);',
    repl: '      subscriber.onEvent(payload as T);', run: [WEB_RT] },
  { id: 'M6', what: 'on a session change the new socket opens before the old one closes', file: 'apps/web/src/shared/realtime/realtime.ts',
    find: '    if (hub.live && hub.live.userId !== userId) close(hub);\n    if (!hub.live && userId !== null) hub.live = connect(hub, client, userId);',
    repl: '    const old = hub.live;\n    if (old && old.userId === userId) return;\n    hub.live = userId !== null ? connect(hub, client, userId) : null;\n    old?.socket.disconnect();', run: [WEB_RT] },
  { id: 'M7', what: 'the payment expiry job\'s applyEvent does not publish', file: 'apps/api/src/modules/orders/orders.service.ts',
    find: '    this.events.publish({\n      orderId: event.orderId,',
    repl: "    if (!(event.actor === 'system' && event.cardOutcome === undefined)) this.events.publish({\n      orderId: event.orderId,", run: [INT_EV] },
  { id: 'M8', what: 'a handler added to the gateway but not to SOCKET_EVENT_POLICIES', file: G,
    find: '  onModuleDestroy(): void {',
    repl: "  @SubscribeMessage('order.ping')\n  ping(): WatchAck {\n    return { ok: true };\n  }\n\n  onModuleDestroy(): void {", run: [INT_RT] },
  { id: 'M9', what: 'the guard\'s ws branch widened to every context', file: 'apps/api/src/modules/http/policy.guard.ts',
    find: "if (context.getType() === 'ws') return true;",
    repl: "if (context.getType() === 'ws' || context.getType() === 'http') return true;", run: [INT_AUTHZ, UNIT_API] },
  { id: 'M10', what: 'the hub sends a token that arrives after its session ended', file: 'apps/web/src/shared/realtime/realtime.ts',
    find: '          if (hub.live?.socket !== socket || signedInUser(client) !== userId) return;\n',
    repl: '', run: [WEB_RT] },
  { id: 'M10b', what: 'the hub checks only that the socket is current, not the session', file: 'apps/web/src/shared/realtime/realtime.ts',
    find: '          if (hub.live?.socket !== socket || signedInUser(client) !== userId) return;',
    repl: '          if (hub.live?.socket !== socket) return;', run: [WEB_RT] },
  { id: 'M11', what: 'the page fetches on the first connection only, not on reconnects', file: 'apps/web/src/features/orders/order-live.ts',
    find: '    onConnect: fetchAgain,',
    repl: '    onConnect: (() => { let first = true; return () => { if (first) { first = false; fetchAgain(); } }; })(),', run: [WEB_RT] },
  { id: 'M12', what: 'the expiry timer is never cleared when the socket leaves first', file: G,
    find: "    socket.once('disconnect', () => {\n      clearTimeout(expiry);\n    });",
    repl: '    void expiry;', run: [INT_RT] },
  { id: 'M13', what: 'an admin may watch only orders of its write scope', file: 'apps/api/src/modules/orders/order-watch-scope.ts',
    find: "const scope = actor.role === 'ADMIN' ? scopeFor(actor, 'read') : { userId: actor.userId };",
    repl: "const scope = actor.role === 'ADMIN' ? scopeFor(actor, 'write') : { userId: actor.userId };", run: [INT_RT] },
  { id: 'M14', what: 'the handshake also takes a token from the query string', file: G,
    find: 'const auth = socketAuthSchema.safeParse(socket.handshake.auth);',
    repl: 'const auth = socketAuthSchema.safeParse(socket.handshake.auth.token ? socket.handshake.auth : { token: socket.handshake.query.token });', run: [INT_RT] },
  { id: 'M15', what: 'the expiry timer fires 60 s after the token expires', file: G,
    find: '}, expiresAt.getTime() - this.clock.now().getTime());',
    repl: '}, expiresAt.getTime() - this.clock.now().getTime() + 60_000);', run: [INT_RT] },
  { id: 'T1', what: 'the promise catch removed; the synchronous catch stays', file: 'apps/api/src/common/order-events.ts',
    find: '        if (result instanceof Promise) result.catch(failed);', repl: '        void result;', run: [INT_EV] },
  { id: 'T2', what: 'a rejected promise swallowed without a log', file: 'apps/api/src/common/order-events.ts',
    find: 'result.catch(failed);', repl: 'result.catch(() => undefined);', run: [INT_EV] },
  { id: 'T3', what: 'the loop ends at the first handler that throws', file: 'apps/api/src/common/order-events.ts',
    find: '      } catch (error) {\n        failed(error);\n      }', repl: '      } catch (error) {\n        failed(error);\n        break;\n      }', run: [INT_EV] },
  { id: 'T4', what: 'the synchronous catch removed; the promise catch stays', file: 'apps/api/src/common/order-events.ts',
    find: '      try {\n        const result = handler(change);\n        if (result instanceof Promise) result.catch(failed);\n      } catch (error) {\n        failed(error);\n      }',
    repl: '      const result = handler(change);\n      if (result instanceof Promise) result.catch(failed);', run: [INT_EV] },
  { id: 'T5', what: 'handlers awaited one after another, so a slow one delays the rest', file: 'apps/api/src/common/order-events.ts',
    find: '    for (const handler of this.handlers) {\n      try {\n        const result = handler(change);\n        if (result instanceof Promise) result.catch(failed);\n      } catch (error) {\n        failed(error);\n      }\n    }',
    repl: '    void (async () => {\n      for (const handler of this.handlers) {\n        try {\n          await handler(change);\n        } catch (error) {\n          failed(error);\n        }\n      }\n    })();', run: [INT_EV, INT_RT] },
  { id: 'R1', what: 'the / middleware lets a handshake with a token through', file: G,
    find: "const refuseEveryHandshake = (_socket: Socket, next: (error: Error) => void) => {\n  next(refusal('FORBIDDEN'));\n};",
    repl: "const refuseEveryHandshake = (_socket: Socket, next: (error?: Error) => void) => {\n  if (typeof _socket.handshake.auth.token === 'string') { next(); return; }\n  next(refusal('FORBIDDEN'));\n};", run: [INT_RT] },
  { id: 'R2', what: 'the catch moved outside the loop: one throw skips the handlers after it', file: 'apps/api/src/common/order-events.ts',
    find: "    for (const handler of this.handlers) {\n      try {\n        handler(change);\n      } catch (error) {",
    repl: "    try {\n      for (const handler of this.handlers) {\n        handler(change);\n      }\n    } catch (error) {\n      {", run: [INT_EV] },
  { id: 'R3', what: 'a handler error swallowed without a log', file: 'apps/api/src/common/order-events.ts',
    find: "        this.logger.error(\n          `order.status_changed handler failed for order ${change.orderId}`,\n          error instanceof Error ? error.stack : String(error),\n        );",
    repl: "        void error;", run: [INT_EV] },
  { id: 'R4', what: 'order.watch joins a room under another name than the one events go to', file: G,
    find: 'await socket.join(orderRoom(parsed.data.orderId));',
    repl: 'await socket.join(`watch:${parsed.data.orderId}`);', run: [INT_RT] },
  { id: 'R5', what: 'the stop function returned by subscribe does nothing', file: 'apps/api/src/common/order-events.ts',
    find: '      this.handlers.delete(handler);', repl: '      void handler;', run: [INT_EV, INT_RT] },
  { id: 'R6', what: 'the gateway drops its stop function, so it never unsubscribes at shutdown', file: G,
    find: '    this.stopListening = this.events.subscribe((change) => {', repl: '    this.events.subscribe((change) => {', run: [INT_RT, INT_EV] },
  { id: 'R7', what: 'the refusal registered on another namespace than /', file: G,
    find: "namespace.server.of('/').use(refuseEveryHandshake);", repl: "namespace.server.of('/root').use(refuseEveryHandshake);", run: [INT_RT] },
  { id: 'R8', what: 'publish logs the first handler error and stops there', file: 'apps/api/src/common/order-events.ts',
    find: "          error instanceof Error ? error.stack : String(error),\n        );\n      }",
    repl: "          error instanceof Error ? error.stack : String(error),\n        );\n        break;\n      }", run: [INT_EV] },
  { id: 'D1', what: 'departure 7.1: the guard without its ws branch (is the change needed?)', file: 'apps/api/src/modules/http/policy.guard.ts',
    find: "    if (context.getType() === 'ws') return true;\n", repl: '', run: [INT_RT] },
  { id: 'D2', what: 'departure 7.2: @MessageBody() instead of the raw param (is the Zod pipe claim true?)', file: G,
    find: '    @Unparsed() body: unknown,\n  ): Promise<WatchAck> {\n    const parsed = watchOrderSchema.safeParse(body);\n    if (!parsed.success) return { ok: false, code: \'VALIDATION_FAILED\' };\n    if (!(await',
    repl: '    @MessageBody() body: unknown,\n  ): Promise<WatchAck> {\n    const parsed = watchOrderSchema.safeParse(body);\n    if (!parsed.success) return { ok: false, code: \'VALIDATION_FAILED\' };\n    if (!(await', run: [INT_RT],
    extra: [{ find: '  ConnectedSocket,\n', repl: '  ConnectedSocket,\n  MessageBody,\n' }] },
];

const only = process.argv.slice(2);
for (const m of MUTANTS.filter((x) => only.length === 0 || only.includes(x.id))) {
  const path = `${CLONE}/${m.file}`;
  const original = readFileSync(path, 'utf8');
  let changed = original;
  for (const { find, repl } of [{ find: m.find, repl: m.repl }, ...(m.extra ?? [])]) {
    const n = changed.split(find).length - 1;
    if (n !== 1) { appendFileSync(LOG, `\n## ${m.id} NOT APPLIED: pattern found ${n} times\n`); changed = null; break; }
    changed = changed.replace(find, repl);
  }
  if (changed === null) continue;
  writeFileSync(path, changed);
  try {
    const diff = spawnSync('git', ['diff', '--', m.file], { cwd: CLONE, encoding: 'utf8' }).stdout;
    appendFileSync(LOG, `\n## ${m.id}: ${m.what}\n${diff}`);
    for (const r of m.run) {
      const load = readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
      const res = spawnSync('bash', ['-c', `${r.cmd} 2>&1`], { cwd: r.cwd, encoding: 'utf8', timeout: 600_000 });
      const out = (res.stdout ?? '').replace(/\x1b\[[0-9;]*m/g, '');
      const failing = out.split('\n').filter((l) => /(FAIL|×|✗|AssertionError|Error:|expected .* to |Test Files|Tests )/.test(l)).slice(0, 14).join('\n');
      appendFileSync(LOG, `$ (cd ${r.cwd.replace(CLONE, '<clone>')} && ${r.cmd})   [load ${load}]\nexit ${res.status}\n${failing}\n`);
      console.log(`${m.id} ${r.cmd.split(' ').slice(-1)[0]} exit ${res.status} ${(out.match(/Tests\s+.*$/m) ?? [''])[0]}`);
    }
  } finally {
    writeFileSync(path, original);
  }
}
const status = spawnSync('git', ['status', '--porcelain'], { cwd: CLONE, encoding: 'utf8' }).stdout;
console.log('clone clean after mutants:', status.trim() === '' ? 'yes' : status);
