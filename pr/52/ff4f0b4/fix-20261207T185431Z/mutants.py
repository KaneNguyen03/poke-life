import subprocess

C = '/tmp/tmp.7kyk2Kwt4h/clone'
G = 'apps/api/src/modules/realtime/realtime.gateway.ts'
RT = 'npx vitest run --project int src/modules/realtime'
OE = 'npx vitest run --project int test/orders/order-events'
WEB = 'npx vitest run src/shared/realtime src/features/orders src/shared/api'

M = [
    ('S1-break-no-default-namespace-refusal', G, "    namespace.server.of('/').use(refuseEveryHandshake);\n", "", 'apps/api', RT),
    ('M4-unwatch-joins', G, 'await socket.leave(orderRoom(parsed.data.orderId));', 'await socket.join(orderRoom(parsed.data.orderId));', 'apps/api', RT),
    ('M4b-unwatch-never-leaves', G, '    await socket.leave(orderRoom(parsed.data.orderId));\n', '', 'apps/api', RT),
    ('M14-query-token', G, 'const auth = socketAuthSchema.safeParse(socket.handshake.auth);', 'const auth = socketAuthSchema.safeParse({ ...socket.handshake.query, ...socket.handshake.auth });', 'apps/api', RT),
    ('M12-expiry-timer-never-cleared', G, '      clearTimeout(expiry);', '      void expiry;', 'apps/api', RT),
    ('M1-missing-origin-accepted', G, "if (!this.origins.has(socket.handshake.headers.origin ?? ''))", 'if (socket.handshake.headers.origin !== undefined && !this.origins.has(socket.handshake.headers.origin))', 'apps/api', RT),
    ('M2-cookie-accepted', G, 'const verified = auth.success ? this.tokens.verifyToken(auth.data.token) : null;', "const verified = auth.success ? this.tokens.verifyToken(auth.data.token) : socket.handshake.headers.cookie ? { actor: { userId: '00000000-0000-4000-8000-000000000000', role: 'CUSTOMER' as const, sandboxId: null }, expiresAt: new Date(Date.now() + 60_000) } : null;", 'apps/api', RT),
    ('M3-no-admins-real', G, '  return [orderRoom(change.orderId), userRoom(change.userId), adminRoom(REAL_SCOPE), ...sandbox];', '  return [orderRoom(change.orderId), userRoom(change.userId), ...sandbox];', 'apps/api', RT),
    ('M8-handler-not-in-table', G, '  onModuleDestroy(): void {', "  @SubscribeMessage('order.peek')\n  peek(): WatchAck {\n    return { ok: true };\n  }\n\n  onModuleDestroy(): void {", 'apps/api', RT),
    ('M13-admin-watch-write-scope', 'apps/api/src/modules/orders/order-watch-scope.ts', "const scope = actor.role === 'ADMIN' ? scopeFor(actor, 'read') : { userId: actor.userId };", "const scope = actor.role === 'ADMIN' ? scopeFor(actor, 'write') : { userId: actor.userId };", 'apps/api', RT),
    ('M15-expiry-60s-late', G, '}, expiresAt.getTime() - this.clock.now().getTime());', '}, expiresAt.getTime() - this.clock.now().getTime() + 60_000);', 'apps/api', RT),
    ('B1-no-handshake-check', G, "    if (!verified) return refusal('UNAUTHENTICATED');", '    if (!verified) return undefined;', 'apps/api', RT),
    ('B2-no-room-join-check', G, "    if (!(await this.watching.canWatch(socket.data.actor, parsed.data.orderId)))\n      return { ok: false, code: 'NOT_FOUND' };\n", '', 'apps/api', RT),
    ('B3b-admin-room-from-token', G, 'this.watching.adminScopes(actor).map(adminRoom)', '[adminRoom(actor.sandboxId ?? REAL_SCOPE)]', 'apps/api', RT),
    ('B6-fourth-field', G, '        at: change.at.toISOString(),\n', '        at: change.at.toISOString(),\n        ...{ userId: change.userId },\n', 'apps/api', RT),
    ('B7-no-expiry-disconnect', G, '      socket.disconnect(true);\n    }, expiresAt', '      void socket;\n    }, expiresAt', 'apps/api', RT),
    ('S2-break-no-catch-in-publish', 'apps/api/src/common/order-events.ts', '      try {\n        handler(change);\n      } catch (error) {', '      handler(change);\n      if (Math.random() > 2) try {\n        handler(change);\n      } catch (error) {', 'apps/api', OE),
    ('B5-no-event-for-new-order', 'apps/api/src/modules/orders/order-placement.ts', '      this.events.publish({ ...placed, userId: actor.userId, from: null });\n', '', 'apps/api', OE),
    ('B11-placement-publish-inside-transaction', 'apps/api/src/modules/orders/order-placement.ts', '    return { orderId, sandboxId: user.sandboxId, to: status, at: recorded.createdAt };', '    this.events.publish({ orderId, userId: draft.userId, sandboxId: user.sandboxId, from: null, to: status, at: recorded.createdAt });\n    return { orderId, sandboxId: user.sandboxId, to: status, at: recorded.createdAt };', 'apps/api', "sed -i '/      this.events.publish({ ...placed, userId: actor.userId, from: null });/d' src/modules/orders/order-placement.ts && " + OE + "; s=$?; git checkout -- src/modules/orders/order-placement.ts; exit $s"),
    ('M7-expiry-job-not-published', 'apps/api/src/modules/orders/orders.service.ts', '    this.events.publish({\n      orderId: event.orderId,', "    if (event.actor !== 'system' || event.cardOutcome !== undefined) this.events.publish({\n      orderId: event.orderId,", 'apps/api', OE),
    ('M6-new-socket-before-old-closed', 'apps/web/src/shared/realtime/realtime.ts', '    if (hub.live && hub.live.userId !== userId) close(hub);\n', '    if (hub.live && hub.live.userId !== userId) {\n      const old = hub.live.socket;\n      hub.live = userId === null ? null : connect(hub, client, userId);\n      old.disconnect();\n    }\n', 'apps/web', WEB),
    ('B8-web-keeps-old-socket', 'apps/web/src/shared/realtime/realtime.ts', '    if (hub.live && hub.live.userId !== userId) close(hub);\n', '', 'apps/web', WEB),
    ('B9-web-no-fetch-on-reconnect', 'apps/web/src/features/orders/order-live.ts', '    onConnect: fetchAgain,', '    onConnect: () => undefined,', 'apps/web', WEB),
    ('B3a-admin-room-from-event', G, '  return [orderRoom(change.orderId), userRoom(change.userId), adminRoom(REAL_SCOPE), ...sandbox];', "  return [orderRoom(change.orderId), userRoom(change.userId), adminRoom(REAL_SCOPE), ...sandbox, 'admins:any'];", 'apps/api', "sed -i \"s/this.watching.adminScopes(actor).map(adminRoom)/['admins:any']/\" src/modules/realtime/realtime.gateway.ts && " + RT),
    ('B4-publish-inside-transition-transaction', 'apps/api/src/modules/orders/orders.service.ts', '        return { view, at: recorded.createdAt };\n      })', '        this.events.publish({\n          orderId: event.orderId,\n          userId: order.userId,\n          sandboxId: order.sandboxId,\n          from: order.status,\n          to: event.to,\n          at: recorded.createdAt,\n        });\n        return { view, at: recorded.createdAt };\n      })', 'apps/api', "sed -i '0,/^    this.events.publish({$/s//    void ({/' src/modules/orders/orders.service.ts && grep -c 'this.events.publish' src/modules/orders/orders.service.ts && " + OE),

]

for name, path, old, new, cwd, cmd in M:
    subprocess.run(['python3', '/tmp/tmp.JpQ9jLsGO9/mutant.py', C, name, path, old, new, cwd, cmd])
