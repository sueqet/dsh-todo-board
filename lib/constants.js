/**
 * Shared constants, schemas, and pure utility helpers for dsh-todo-board host modules.
 *
 * Deliberately imports nothing from `@deepseek-ai/*`: a profile-installed
 * plugin resolves modules from its own directory, and the harness packages are
 * not reachable from there. Everything goes through `ctx`.
 */

import { join } from 'node:path'
import { homedir } from 'node:os'

export const PLUGIN_NAME = 'dsh-todo-board'
export const VERSION = '1.0.0'

export const MODES = ['remind', 'resume', 'newSession']
export const MAX_OWNER_DEPTH = 16
export const MAX_TURN_SESSIONS = 10
export const MAX_IMAGES_PER_TODO = 4
export const MAX_PLAN_ITEMS = 20

export const ROUTE = '/dsh-todo-board/api'
export const IMAGE_ROUTE = '/dsh-todo-board/image'
export const EVENTS_ROUTE = '/dsh-todo-board/events'
export const TOOL_NAME = 'todo_board'

/** Scheduled todos fire at minute precision, in the host machine's local time. */
export const SCHEDULE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
/** Safety net beside the exact timer: a suspended machine never delivers a timeout. */
export const SCHEDULE_TICK_MS = 30_000

export const LOST_RETRY_BASE_MS = 60_000
export const LOST_RETRY_MAX_MS = 30 * 60_000

export const PLAN_NUDGE_MIN_CHARS = 200
export const PLAN_NUDGE_MIN_MARKERS = 2

export const MIN_CHARS_RANGE = { min: 10, max: 10_000 }
export const MIN_ENTRIES_RANGE = { min: 1, max: 100 }
export const MAX_TURN_SESSIONS_RANGE = { min: 1, max: 50 }

export const DEFAULT_SETTINGS = {
  nudge: true,
  minChars: PLAN_NUDGE_MIN_CHARS,
  minEntries: PLAN_NUDGE_MIN_MARKERS,
  maxTurnSessions: MAX_TURN_SESSIONS,
  autoContinue: true,
  handoffSummary: true,
}

export const MEDIA_TYPE_BY_EXTENSION = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}
export const MEDIA_TYPES = Object.values(MEDIA_TYPE_BY_EXTENSION)

export const HANDOFF_MARK = '【自动交接摘要 · 可直接编辑或删除】'
export const HANDOFF_TIMEOUT_MS = 45_000
export const HANDOFF_MAX_EVENTS = 40
export const HANDOFF_MAX_TOKENS = 1200

/**
 * The prompt a user can paste to make the model plan a long task onto the board.
 *
 * ONE definition, three places it is shown: the `/todo` command, the runtime
 * skill's body, and the README (`tools/check-template-parity.mjs` pins parity).
 */
export const PLAN_TEMPLATE = [
  '用 TODO 板把这件事拆成可执行的步骤，然后按顺序做。',
  '',
  '【目标】<一句话说清最终要什么>',
  '【边界】<不要做什么、必须遵守什么>',
  '【完成标准】<怎么算做完；能跑命令/看结果最好>',
  '',
  '拆分要求：',
  '1. 每条一句话、彼此有顺序、能独立验收；一条只交付一件事，别把两件事塞一条；',
  '2. 先给我看拆分结果，我确认后再写进板子；我说改就改；',
  '3. 每条待办的备注（note）里写清：验收标准 + 已知的坑/前置条件；',
  '4. 定好顺序后，用一次 action="add" 的 items 把整份计划写进去（一次审批），不要一条一条建。',
  '',
  '执行要求：',
  '5. 开始后每做完一条，立刻 action="done" 勾成「AI 已完成」，再取同目录下一条继续，不要停下来问我；',
  '6. 中途要加步骤就告诉我，别自己闷着改范围。',
  '',
  '（我没特别说的话：默认拆 3–8 步；建好后用 ask_user_question 问我「就按这个做（立刻开始）／只建清单不开始／我再改改」。）',
].join('\n')

export const TOOL_STATES = ['pending', 'dispatched', 'running', 'done', 'lost']

export const STATE_LABEL = {
  pending: '未派发',
  dispatched: '已派发',
  running: '进行中',
  done: '已完成',
  lost: '目标会话丢失',
}

export const TOOL_PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'add', 'done', 'reopen', 'note', 'schedule', 'update', 'reorder', 'dispatch', 'remove'],
      description: '要执行的操作。',
    },
    title: { type: 'string', description: 'add 时的待办内容（一句话）；update 时改标题。' },
    id: { type: 'string', description: 'done / reopen / note / schedule / update / dispatch / remove 时的待办 id。' },
    dir: {
      type: 'string',
      description: 'list / add 时的目标目录，update 时改目录；省略则使用当前会话的工作目录。',
    },
    mode: {
      type: 'string',
      enum: MODES,
      description:
        'add / update 时的执行模式：remind=只提醒，resume=AI 停下后自动在同一会话续跑，newSession=自动新开会话执行。add 时默认 remind。',
    },
    note: { type: 'string', description: 'add / note 时的备注文本；update 时同样改备注（空字符串即清空）。' },
    parentId: {
      type: 'string',
      description:
        'update 时调整父子归属：填目标容器待办的 id 表示挂到该容器下，填 ""（空字符串）表示取消嵌套回到当前会话顶层。',
    },
    items: {
      type: 'array',
      description:
        'add 时一次创建多条（**拆分长任务/多阶段任务时用这个**）：一次调用、一次审批就写入整份计划，' +
        '顺序即数组顺序。每条可带自己的 title / note / mode / schedule / images / parent；' +
        'parent 填本批次里更靠前那条的下标，用来把后续步骤挂到某个「自动新会话」条目下，' +
        '让它们跟着进入那个新会话。给 items 时外层的 title 等字段被忽略，dir 仍然生效。最多 ' +
        MAX_PLAN_ITEMS + ' 条，**任意一条不合法则整批不写入**。',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string', description: '这一条待办的内容（一句话，可独立验收）。' },
          note: {
            type: 'string',
            description: '这一条的备注：写给执行会话的上下文，建议写清验收标准与前置条件。',
          },
          mode: { type: 'string', enum: MODES, description: '这一条的执行模式，默认 remind。' },
          parent: {
            type: 'number',
            description:
              '可选：挂到本批次里更靠前的那一条下面，填它的下标（0 起）。父条目是「自动新会话」时，' +
              '它会在父条目开出的新会话里执行；父条目是别的模式时，只作为分组，子条目仍留在当前会话。' +
              '只能指向前面的条目，不能指向自己或后面的条目。',
          },
          schedule: {
            type: 'string',
            description: '这一条的定时执行时间（本地 YYYY-MM-DDTHH:mm），不填即不定时。',
          },
          images: {
            type: 'array',
            items: { type: 'string' },
            description: '这一条的图片：主机上图片文件的绝对路径，最多 ' + MAX_IMAGES_PER_TODO + ' 张。',
          },
        },
        required: ['title'],
      },
    },
    ids: {
      type: 'array',
      items: { type: 'string' },
      description:
        'reorder 时新的从上到下顺序（待办 id 数组）。只接受同一个目录内的待办；未列出的待办保持原有相对顺序跟在后面。',
    },
    schedule: {
      type: 'string',
      description:
        'add / schedule 时的定时执行时间，本地时间格式 YYYY-MM-DDTHH:mm（也接受带偏移量的 ISO 8601）。到点后该待办才可被派发；空字符串表示取消定时。',
    },
    all: { type: 'boolean', description: 'list 时是否列出所有目录的待办，默认 false。' },
    images: {
      type: 'array',
      items: { type: 'string' },
      description:
        'add 时的图片：每项是主机上的图片文件绝对路径（png / jpg / webp / gif）。最多 ' +
        MAX_IMAGES_PER_TODO + ' 张；文件会被存进附件库，派发时作为真正的图片一起发给模型。',
    },
  },
  required: ['action'],
}

export const TOOL_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    message: { type: 'string' },
    todos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          dirLabel: { type: 'string' },
          mode: { type: 'string', enum: MODES },
          schedule: { type: 'string' },
          imageCount: { type: 'number' },
          aiDone: { type: 'boolean' },
          verified: { type: 'boolean' },
          state: { type: 'string', enum: TOOL_STATES },
          parentId: { type: 'string' },
        },
        required: [
          'id', 'title', 'dirLabel', 'mode', 'schedule', 'imageCount', 'aiDone', 'verified', 'state',
          'parentId',
        ],
      },
    },
  },
  required: ['message', 'todos'],
}

export function dshHome() {
  const configured = process.env.DSH_HOME
  if (typeof configured === 'string' && configured.trim() !== '') return configured
  return join(homedir(), '.dsh')
}

export function boardFile() {
  return join(dshHome(), 'todo-board', 'board.json')
}

export function boardLogFile() {
  return join(dshHome(), 'todo-board', 'log.ndjson')
}

/** Case-insensitive, backslash-normalized directory key. */
export function normalizeDir(dir) {
  if (typeof dir !== 'string' || dir === '') return ''
  let s = dir.replace(/\//g, '\\')
  while (s.length > 1 && s.endsWith('\\')) s = s.slice(0, -1)
  return s.toLowerCase()
}

export function normalizeImages(raw) {
  if (!Array.isArray(raw)) return []
  const out = []
  for (const entry of raw) {
    if (entry === null || typeof entry !== 'object') continue
    if (typeof entry.attachmentId !== 'string' || entry.attachmentId === '') continue
    if (MEDIA_TYPES.indexOf(entry.mediaType) < 0) continue
    const ref = {
      attachmentId: entry.attachmentId,
      mediaType: entry.mediaType,
      bytes: typeof entry.bytes === 'number' ? entry.bytes : 0,
      width: typeof entry.width === 'number' ? entry.width : 0,
      height: typeof entry.height === 'number' ? entry.height : 0,
    }
    if (typeof entry.name === 'string' && entry.name !== '') ref.name = entry.name
    out.push(ref)
    if (out.length >= MAX_IMAGES_PER_TODO) break
  }
  return out
}

export function dirLabel(dir) {
  if (typeof dir !== 'string' || dir === '') return '(未指定目录)'
  const parts = dir.split(/[\\/]/).filter(Boolean)
  return parts.length > 0 ? parts[parts.length - 1] : dir
}

/** Local `YYYY-MM-DDTHH:mm` for one epoch value — the board's schedule format. */
export function formatLocal(ms) {
  const date = new Date(ms)
  const pad = (n) => String(n).padStart(2, '0')
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
    'T' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  )
}

export function normalizeSchedule(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  if (text === '') return ''
  const local = SCHEDULE_PATTERN.exec(text)
  if (local !== null) {
    const ms = new Date(
      Number(local[1]), Number(local[2]) - 1, Number(local[3]), Number(local[4]), Number(local[5]), 0, 0,
    ).getTime()
    return Number.isFinite(ms) && formatLocal(ms) === text ? text : ''
  }
  if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(text)) return ''
  const ms = Date.parse(text)
  return Number.isFinite(ms) ? formatLocal(ms) : ''
}

export function scheduleMs(schedule) {
  const normalized = normalizeSchedule(schedule)
  return normalized === '' ? 0 : new Date(normalized).getTime()
}

export function scheduleLabel(schedule) {
  const ms = scheduleMs(schedule)
  if (ms === 0) return ''
  const pad = (n) => String(n).padStart(2, '0')
  const date = new Date(ms)
  const clock = pad(date.getHours()) + ':' + pad(date.getMinutes())
  const today = formatLocal(Date.now()).slice(0, 10)
  const day = formatLocal(ms).slice(0, 10)
  if (day === today) return clock
  if (day === formatLocal(Date.now() + 86400000).slice(0, 10)) return '明天 ' + clock
  return day.slice(5) + ' ' + clock
}

export function errText(err) {
  if (err === undefined || err === null) return 'unknown error'
  if (typeof err === 'string') return err
  if (typeof err.message === 'string') return err.message
  return String(err)
}

export function normalizeLayout(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const finite = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
  const x = finite(raw.x)
  const y = finite(raw.y)
  if (x === null || y === null) return null
  const size = (value) => {
    const n = finite(value)
    return n !== null && n > 0 ? n : null
  }
  return { x, y, w: size(raw.w), h: size(raw.h) }
}

export function normalizeSettings(raw) {
  const source = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const clampInt = (value, range, fallback) =>
    Number.isInteger(value) && value >= range.min && value <= range.max ? value : fallback
  return {
    nudge: typeof source.nudge === 'boolean' ? source.nudge : DEFAULT_SETTINGS.nudge,
    minChars: clampInt(source.minChars, MIN_CHARS_RANGE, DEFAULT_SETTINGS.minChars),
    minEntries: clampInt(source.minEntries, MIN_ENTRIES_RANGE, DEFAULT_SETTINGS.minEntries),
    maxTurnSessions: clampInt(
      source.maxTurnSessions,
      MAX_TURN_SESSIONS_RANGE,
      DEFAULT_SETTINGS.maxTurnSessions,
    ),
    autoContinue: typeof source.autoContinue === 'boolean' ? source.autoContinue : DEFAULT_SETTINGS.autoContinue,
    handoffSummary:
      typeof source.handoffSummary === 'boolean' ? source.handoffSummary : DEFAULT_SETTINGS.handoffSummary,
  }
}

export function serviceNamed(ctx, name) {
  for (const useLegacyRoot of [false, true]) {
    try {
      // Cordis 0.3 treats a missing string property as an uninjected service.
      // Try the scoped lookup first, then fall back to Cordis 0.2's root.
      const source = useLegacyRoot ? (ctx != null && 'root' in ctx ? ctx.root : undefined) : ctx
      if (useLegacyRoot && source === ctx) continue
      if (source === undefined || source === null || typeof source.get !== 'function') continue
      const service = source.get(name)
      if (service === undefined || service === null) continue
      return service
    } catch (err) {
      /* fall through */
    }
  }
  return undefined
}
