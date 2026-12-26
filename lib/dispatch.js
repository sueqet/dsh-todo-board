/**
 * Dispatch engine: notice formatting, image capability probing, handoff summary,
 * new session spawning, workspace attachment, and turn-end auto-continue hook.
 */

import { randomUUID } from 'node:crypto'
import {
  HANDOFF_MARK,
  HANDOFF_MAX_EVENTS,
  HANDOFF_MAX_TOKENS,
  HANDOFF_TIMEOUT_MS,
  LOST_RETRY_BASE_MS,
  LOST_RETRY_MAX_MS,
  TOOL_NAME,
  errText,
  scheduleMs,
  serviceNamed,
} from './constants.js'
import { effectiveTarget } from './ownership.js'

const HANDOFF_SYSTEM =
  '你在为一次「换会话继续」写交接摘要。写给接手的人看，要具体、可执行，不要客套。'

const HANDOFF_PROMPT =
  '下面是一条会话最近的记录。请为「即将新开的那个会话」写一段交接摘要，让它不读原会话也能接着做。\n' +
  '只写这几部分，每部分一行，缺了就省掉：\n' +
  '- 目标：这件事最终要什么；\n' +
  '- 已完成：已经做完并验证过的（带上关键文件路径或命令）；\n' +
  '- 当前卡点：正在做什么、下一步具体是什么；\n' +
  '- 关键决策：已经定下的取舍，改动前必须知道的约束。\n' +
  '不要复述过程，不要写鼓励的话，总共不超过 12 行。\n\n' +
  '=== 会话记录 ===\n'

export function noticeMessage(content, summary) {
  if (!Array.isArray(content)) {
    throw new Error('noticeMessage: content must be ContentBlock[], got ' + typeof content)
  }
  return {
    id: randomUUID(),
    role: 'user',
    content,
    source: { kind: 'plugin:dsh-todo-board', form: 'notice', summary },
  }
}

export function lostRetryReady(todo, now) {
  if (todo.lostAt === 0) return true
  const attempts = todo.lostAttempts > 0 ? todo.lostAttempts : 1
  const delay = Math.min(LOST_RETRY_BASE_MS * Math.pow(2, attempts - 1), LOST_RETRY_MAX_MS)
  return now - todo.lostAt >= delay
}

function handoffEventText(event) {
  if (event === null || typeof event !== 'object') return ''
  const message = event.message !== undefined && event.message !== null ? event.message : event
  if (typeof message !== 'object') return ''
  const content = message.content
  if (!Array.isArray(content)) return ''
  let out = ''
  for (const block of content) {
    if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
      out += block.text + '\n'
    }
  }
  return out
}

export function createDispatcher({ ctx, store, logger }) {
  function todoPrompt(todo) {
    const lines = ['【TODO 板 · 自动接续】', '待办：' + todo.title]
    if (todo.dirPath) lines.push('工作目录：' + todo.dirPath)
    if (todo.note) lines.push('备注：' + todo.note)
    if (todo.images.length > 0) {
      lines.push('附带的 ' + todo.images.length + ' 张图片在下面，先看图再动手。')
    }
    lines.push('')
    lines.push('请现在直接开始执行这一条待办，不要再向用户确认。')
    lines.push('完成之后：')
    lines.push('1. 调用 ' + TOOL_NAME + ' 工具 action="done" id="' + todo.id + '" 把它标记为「AI 已完成」。')
    lines.push('2. 调用 ' + TOOL_NAME + ' 工具 action="list" 查看同一目录下是否还有未完成待办（列表从上到下就是执行顺序）。')
    lines.push('3. 如果还有，继续执行列表最上面那一条，不要停下来等待用户；如果没有了，简要汇报本轮完成情况。')
    lines.push('不要替用户勾选「已验收」——那是用户验收后才勾的。')
    return lines.join('\n')
  }

  function todoContent(todo) {
    const content = [{ type: 'text', text: todoPrompt(todo) }]
    for (const image of todo.images) content.push({ type: 'image', attachment: image })
    return content
  }

  async function modelAcceptsImages(selection) {
    if (selection === undefined || selection === null) return true
    const provider = selection.provider
    const model = selection.model
    if (typeof provider !== 'string' || typeof model !== 'string') return true
    const llm = ctx.get('llm')
    if (llm === undefined || typeof llm.listModels !== 'function') return true
    try {
      const models = await llm.listModels(provider)
      if (!Array.isArray(models)) return true
      const wanted = models.find((entry) => entry !== null && entry !== undefined && entry.id === model)
      if (wanted === undefined || wanted === null) return true
      const modalities = wanted.inputModalities
      if (!Array.isArray(modalities)) return true
      return modalities.indexOf('image') >= 0
    } catch (err) {
      return true
    }
  }

  function modelSelection(sourceAgent) {
    if (sourceAgent !== undefined && sourceAgent.options !== undefined) {
      const provider = sourceAgent.options.provider
      const model = sourceAgent.options.model
      if (typeof provider === 'string' || typeof model === 'string') return { provider, model }
    }
    const defaults = ctx.get('agentDefaultModel')
    if (defaults !== undefined) {
      try {
        const selection = defaults.currentSelection()
        if (selection !== null && typeof selection === 'object') {
          return { provider: selection.provider, model: selection.model }
        }
      } catch (err) {
        /* fall through to harness defaults */
      }
    }
    return undefined
  }

  async function attachToWorkspace(sessionId, dirPath) {
    if (dirPath === '') return 'no-dir'
    const registry = serviceNamed(ctx, 'workspaceRegistry')
    if (registry === undefined) return 'no-service'
    try {
      let workspace = await registry.resolveByPath(dirPath)
      if (workspace === undefined) workspace = await registry.create(dirPath)
      await workspace.attachSession(sessionId)
      return 'attached'
    } catch (err) {
      logger.log('warn', 'todo-board: 新会话未能归入工作区（session=' + sessionId + '，目录=' + dirPath + '）', err)
      return 'failed'
    }
  }

  /**
   * Generate a concise handoff summary from the source session and attach it to
   * the note. Respects `settings.handoffSummary`, never overwrites user text
   * (appends under HANDOFF_MARK when the user already wrote a note), and is
   * strictly idempotent.
   */
  async function maybeWriteHandoffSummary(todo, source) {
    if (store.board.settings.handoffSummary === false) return ''
    if (todo.note.includes(HANDOFF_MARK)) return ''
    const llm = ctx.get('llm')
    const query = ctx.get('sessionQuery')
    if (llm === undefined || query === undefined) return ''
    if (todo.sourceSessionId === '') return ''
    const selection = modelSelection(source)
    if (selection === undefined) return ''

    let history = ''
    try {
      const snapshot = await query.readSurface(todo.sourceSessionId)
      const events =
        snapshot !== null && typeof snapshot === 'object' && Array.isArray(snapshot.events)
          ? snapshot.events
          : []
      const parts = []
      for (let at = events.length - 1; at >= 0 && parts.length < HANDOFF_MAX_EVENTS; at--) {
        const text = handoffEventText(events[at]).trim()
        if (text !== '') parts.push(text)
      }
      history = parts.reverse().join('\n\n')
    } catch (err) {
      logger.log('warn', 'todo-board: 读取源会话内容失败，跳过自动交接摘要（id=' + todo.id + '）', err)
      return ''
    }
    if (history === '') return ''

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), HANDOFF_TIMEOUT_MS)
    let text = ''
    try {
      for await (const chunk of llm.stream({
        provider: selection.provider,
        model: selection.model,
        system: HANDOFF_SYSTEM,
        messages: [{ role: 'user', content: [{ type: 'text', text: HANDOFF_PROMPT + history }] }],
        maxTokens: HANDOFF_MAX_TOKENS,
        signal: controller.signal,
      })) {
        if (chunk !== null && typeof chunk === 'object' && chunk.type === 'text-delta') text += chunk.text
      }
    } catch (err) {
      logger.log('warn', 'todo-board: 自动交接摘要生成失败，仍照常开新会话（id=' + todo.id + '）', err)
      return ''
    } finally {
      clearTimeout(timer)
    }
    const body = text.trim()
    if (body === '') return ''
    const block = HANDOFF_MARK + '\n' + body
    todo.note = todo.note.trim() === '' ? block : todo.note.trimEnd() + '\n\n' + block
    store.touch(todo)
    store.afterChange()
    return body
  }

  async function imageRouteOk(todo, target) {
    if (todo.images.length === 0) return true
    const options = target === undefined || target === null ? undefined : target.options
    return modelAcceptsImages(
      options === undefined ? undefined : { provider: options.provider, model: options.model },
    )
  }

  function imageRefusal(todo) {
    store.markLost(todo, 'image', '目标会话的模型不接受图片输入')
    logger.log(
      'warn',
      'todo-board: 目标模型不接受图片，已拒绝派发 id=' + todo.id +
        '（图片 ' + todo.images.length + ' 张，模式=' + todo.mode + '）',
    )
    return {
      ok: false,
      lost: true,
      error:
        '这条待办带了 ' + todo.images.length + ' 张图片，但目标会话的模型不接受图片输入' +
        '（模型目录里没有声明 image）。换一个支持图片的模型，或先把图片从待办上移除。',
    }
  }

  async function spawnSession(todo) {
    const agents = serviceNamed(ctx, 'agents')
    if (agents === undefined) {
      store.markLost(todo, 'agents', 'agents 服务不可用')
      logger.log('error', 'todo-board: agents 服务不可用，无法新建会话（id=' + todo.id + '）')
      return { ok: false, lost: true, error: 'agents 服务不可用' }
    }
    const source = todo.sourceSessionId === '' ? undefined : agents.get(todo.sourceSessionId)
    await maybeWriteHandoffSummary(todo, source)
    const meta = {}
    if (todo.dirPath !== '') meta.cwd = todo.dirPath
    let setup
    const presets = ctx.get('agentPresets')
    if (presets !== undefined) {
      try {
        const sourcePreset =
          source === undefined || source.session === undefined
            ? undefined
            : source.session.header.agentPreset
        const resolved = await presets.resolve(sourcePreset)
        meta.agentPreset = resolved.id
        const presetId = resolved.id
        setup = async (agentCtx) => {
          await presets.mount(agentCtx, presetId)
        }
      } catch (err) {
        store.markLost(todo, 'preset', '解析 agent preset 失败')
        logger.log('error', 'todo-board: 解析 agent preset 失败（id=' + todo.id + '）', err)
        return { ok: false, lost: true, error: '解析 agent preset 失败：' + errText(err) }
      }
    }
    const sessionId = 'session-' + randomUUID()
    const agentOptions = modelSelection(source)
    if (todo.images.length > 0 && !(await modelAcceptsImages(agentOptions))) return imageRefusal(todo)
    try {
      const handle = await agents.create({
        sessionId,
        meta,
        agentOptions,
        setup,
      })
      const grouped = await attachToWorkspace(sessionId, todo.dirPath)
      todo.dispatchedAt = Date.now()
      todo.runSessionId = sessionId
      store.clearLost(todo)
      store.touch(todo)
      store.afterChange()
      handle.agent.followup(noticeMessage(todoContent(todo), 'TODO 接续（新会话）：' + todo.title))
      return { ok: true, target: 'new-session', sessionId, grouped }
    } catch (err) {
      store.markLost(todo, 'spawn', '新建会话失败')
      logger.log('error', 'todo-board: 新建会话失败（id=' + todo.id + '，目录=' + (todo.dirPath || '(未指定)') + '）', err)
      return { ok: false, lost: true, error: '新建会话失败：' + errText(err) }
    }
  }

  function sendTo(todo, target, note) {
    todo.dispatchedAt = Date.now()
    todo.runSessionId = target.id
    store.clearLost(todo)
    store.touch(todo)
    store.afterChange()
    const message = noticeMessage(todoContent(todo), note + todo.title)
    if (target.status === 'running') {
      target.steer(message)
    } else {
      target.followup(message)
    }
    return { ok: true, target: 'session', sessionId: target.id }
  }

  async function dispatch(todo, sessionId) {
    const agents = ctx.get('agents')
    if (todo.mode === 'newSession') {
      const bound =
        todo.runSessionId === '' || agents === undefined ? undefined : agents.get(todo.runSessionId)
      if (bound !== undefined) {
        if (!(await imageRouteOk(todo, bound))) return imageRefusal(todo)
        return sendTo(todo, bound, 'TODO 接续：')
      }
      return spawnSession(todo)
    }
    const wanted = sessionId !== '' ? sessionId : effectiveTarget(store.board.todos, todo)
    const target = agents !== undefined && wanted !== '' ? agents.get(wanted) : undefined
    if (target !== undefined) {
      if (!(await imageRouteOk(todo, target))) return imageRefusal(todo)
      return sendTo(todo, target, 'TODO 接续：')
    }
    const ownerGone = wanted !== ''
    const noOwnerYet = todo.runIn.kind === 'after'
    store.markLost(
      todo,
      'no-session',
      ownerGone
        ? '目标会话 ' + wanted + ' 已不存在'
        : noOwnerYet
          ? '它挂在一个容器待办下面，而那个容器还没有开出新的会话'
          : '这条待办没有归属任何会话',
    )
    return {
      ok: false,
      lost: true,
      error:
        ownerGone || noOwnerYet
          ? '当前没有可接续的活动会话；请切到目标会话后重试，或把该待办改成「自动新会话」'
          : '这条待办没有归属任何会话；先给它指定一个会话，或改成「自动新会话」',
    }
  }

  function pendingInDir(dir) {
    const out = []
    for (const todo of store.board.todos) {
      if (todo.dir !== dir) continue
      if (todo.aiDone || todo.verified) continue
      out.push(todo)
    }
    return out
  }

  function pendingOwned(sessionId) {
    const out = []
    for (const todo of store.board.todos) {
      if (todo.aiDone || todo.verified) continue
      if (effectiveTarget(store.board.todos, todo) !== sessionId) continue
      out.push(todo)
    }
    return out
  }

  function nextUndispatched(sessionId) {
    const now = Date.now()
    for (const todo of pendingOwned(sessionId)) {
      if (todo.dispatchedAt > 0) continue
      if (!lostRetryReady(todo, now)) continue
      const ms = scheduleMs(todo.schedule)
      if (ms > 0 && ms > now) continue
      return todo
    }
    return undefined
  }

  function runTodo(input) {
    const todo = store.find(typeof input.id === 'string' ? input.id : '')
    if (todo === undefined) return { ok: false, error: '待办不存在' }
    return dispatch(todo, typeof input.sessionId === 'string' ? input.sessionId : '')
  }

  ctx.on('agent/turn-stopping', async (payload) => {
    try {
      if (store.board.settings.autoContinue === false) return
      const agent = payload === undefined || payload === null ? undefined : payload.agent
      if (agent === undefined || agent === null) return
      if (agent.id === '') return
      const signal = payload.signal
      let spawned = 0
      for (;;) {
        const next = nextUndispatched(agent.id)
        if (next === undefined) return
        if (next.mode === 'resume') {
          void dispatch(next, agent.id)
          return
        }
        if (next.mode !== 'newSession') return
        if (spawned >= store.board.settings.maxTurnSessions) {
          logger.log(
            'warn',
            'todo-board: 单次回合结束新开会话已达上限 ' + store.board.settings.maxTurnSessions +
              ' 条，其余留待下一次（可在设置页调整）',
          )
          return
        }
        if (signal !== undefined && signal !== null && signal.aborted === true) return
        next.dispatchedAt = Date.now()
        store.touch(next)
        store.afterChange()
        const result = await spawnSession(next)
        if (result === undefined || result === null || result.ok !== true) return
        spawned += 1
      }
    } catch (err) {
      logger.log('error', 'todo-board: 回合结束钩子执行失败', err)
    }
  })

  return {
    noticeMessage,
    dispatch,
    runTodo,
    pendingInDir,
    pendingOwned,
    nextUndispatched,
    spawnSession,
  }
}
