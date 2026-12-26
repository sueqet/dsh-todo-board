/**
 * Automatic new-session regression through the real Cordis plugin context and
 * the board's HTTP route, with disposable storage and stubbed host services.
 * This check intentionally fails if the requested runtime is unavailable.
 * DSHTB_CORDIS can point at either the host's lib/index.js or an npm install.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const runtime = process.env.DSHTB_CORDIS
assert.ok(runtime, 'set DSHTB_CORDIS to the real Cordis lib/index.js')
const { Context } = await import(runtime.startsWith('file:') ? runtime : pathToFileURL(resolve(runtime)))
const home = mkdtempSync(join(tmpdir(), 'dshtb-new-session-'))
process.env.DSH_HOME = home
const mod = await import('../lib/index.js')
const root = new Context()
const routes = []
const events = []
const agents = new Map()
const dir = join(home, 'synthetic-project')
let createdSessionId

root.provide('agents', {
  list: () => [...agents.values()],
  get: (id) => agents.get(id),
  async create(opts) {
    assert.equal(opts.meta.cwd, dir)
    events.push('create')
    createdSessionId = opts.sessionId
    const agent = {
      id: createdSessionId,
      status: 'idle',
      followup(message) {
        assert.equal(message.role, 'user')
        assert.match(message.content[0].text, /synthetic task/)
        events.push('followup')
      },
    }
    agents.set(agent.id, agent)
    return { agent }
  },
})
root.provide('workspaceRegistry', {
  async resolveByPath(path) {
    assert.equal(path, dir)
    events.push('resolve')
    return undefined
  },
  async create(path) {
    assert.equal(path, dir)
    events.push('workspace-create')
    return {
      async attachSession(id) {
        assert.equal(id, createdSessionId)
        events.push('attach')
      },
    }
  },
})
root.provide('webServer', { register(route) { routes.push(route); return () => {} } })

try {
  root.plugin({ name: 'dsh-todo-board', apply: mod.apply })
  // Cordis mount is asynchronous. Give the service registration a bounded wait.
  for (let attempt = 0; routes.length < 3 && attempt < 100; attempt++) {
    await new Promise((r) => setTimeout(r, 10))
  }
  const api = routes.find((route) => route.path === '/dsh-todo-board/api')
  assert.ok(api, 'the real plugin must register its API')
  async function post(payload) {
    let status, body
    const request = {
      method: 'POST',
      url: '/dsh-todo-board/api',
      headers: { host: '127.0.0.1:3080', 'sec-fetch-site': 'same-origin' },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify(payload))
      },
    }
    await api.handler(request, {
      writeHead(code) { status = code },
      end(content) { body = JSON.parse(content) },
    })
    assert.equal(status, 200, JSON.stringify(body))
    assert.equal(body.ok, true, JSON.stringify(body))
    return body
  }

  const created = await post({ action: 'create', title: 'synthetic task', mode: 'newSession', dir })
  const id = created.todo.id
  const first = await post({ action: 'run', id })
  assert.equal(first.target, 'new-session')
  assert.equal(first.grouped, 'attached')
  assert.equal(first.sessionId, createdSessionId)
  assert.deepEqual(events, ['create', 'resolve', 'workspace-create', 'attach', 'followup'])
  const stored = JSON.parse(readFileSync(join(home, 'todo-board', 'board.json'), 'utf8'))
  assert.equal(stored.todos.find((todo) => todo.id === id).runSessionId, first.sessionId)
  const second = await post({ action: 'run', id })
  assert.equal(second.target, 'session')
  assert.equal(second.sessionId, first.sessionId)
  assert.deepEqual(events, ['create', 'resolve', 'workspace-create', 'attach', 'followup', 'followup'])
  console.log('dispatch OK — real Cordis new-session, workspace attachment, persisted binding, and reuse')
} finally {
  rmSync(home, { recursive: true, force: true })
}
