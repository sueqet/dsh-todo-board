window.__ModuleLoader__.load({ id: "dsh-todo-board", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
'use strict'

const React = require('react')
const h = React.createElement

// ===== 01-constants.js =====
// Client constants, labels, skins, densities, and quick schedule presets.

const BUILD = '1.0.2'
const ROUTE = '/dsh-todo-board/api'
const EVENTS_ROUTE = '/dsh-todo-board/events'
const SIDEBAR_TAB_ID = 'dsh-todo-board'
const SIDEBAR_TAB_KIND = 'todo-board'

const MODES = ['remind', 'resume', 'newSession']
const MAX_IMAGES = 4

const MEDIA_TYPE_BY_EXTENSION = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
}

const MODE_LABEL = {
  remind: '提醒（仅记录）',
  resume: '自动续跑（同会话）',
  newSession: '自动新会话',
}

const MODE_SHORT = {
  remind: '提醒',
  resume: '续跑',
  newSession: '新会话',
}

const MODE_HINT = {
  remind: '仅作记录与到点提醒，不自动发消息；在队列中作为暂停断点。',
  resume: '当前会话回合结束时，自动把这条注入同一会话继续执行。',
  newSession: '当前会话回合结束时，自动新开同目录会话执行（并可附带交接摘要）。',
}

const STATE_CHIP = {
  pending: { label: '未派发', cls: 'idle', hint: '尚未交给会话；点 ▶ 可立即执行。' },
  dispatched: { label: '已派发', cls: 'sent', hint: '已派发给目标会话，等待执行或完成。' },
  running: { label: '进行中', cls: 'run', hint: '目标会话正在执行这条待办。' },
  done: { label: '待验收', cls: 'wait', hint: 'AI 已完成，等待你验收归档。' },
  lost: { label: '目标会话丢失', cls: 'bad', hint: '派发受阻，已暂挂等待处理。' },
}

const LOST_CHIP = {
  'no-session': {
    label: '会话丢失',
    hint: '目标会话不存在或容器未启动。可改模式、移入当前会话，或等待退避重试。',
  },
  image: {
    label: '图片被拒',
    hint: '目标模型不支持图片输入：请换支持视觉的模型，或移除该条目的图片。',
  },
  spawn: { label: '建会话失败', hint: '新建会话失败；稍后将按退避间隔自动重试。' },
  preset: { label: '预设失败', hint: '解析 Agent Preset 失败；恢复后将自动重试。' },
  agents: { label: '服务不可用', hint: 'agents 服务不可用；恢复后将自动重试。' },
}

const MONO = 'var(--ds-font-family-code,var(--dsh-font-family-code,ui-monospace,"Cascadia Mono","SF Mono",Menlo,Consolas,monospace))'

/**
 * Two focused palettes:
 * - `theme` (default): binds cleanly to DSH `--dsw-alias-*` tokens (follows light & dark automatically).
 * - `light`: crisp independent blue-on-white card palette.
 * Density (`comfortable` | `compact`) is an orthogonal preference.
 */
const SKINS = [
  { id: 'theme', name: '随主题', hint: '跟随 DSH 浅/深色主题令牌，原生融入界面（默认）' },
  { id: 'light', name: '清爽蓝白', hint: '独立白底蓝字卡片风格，高对比清爽易读' },
]

const DENSITIES = [
  { id: 'comfortable', name: '标准' },
  { id: 'compact', name: '紧凑' },
]

const STATUS_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'awaiting', label: '待验收' },
  { id: 'active', label: '执行中' },
  { id: 'lost', label: '异常' },
]

const POLL_MS = 2500
const SSE_FALLBACK_POLL_MS = 15000
const LOG_LEVELS = ['error', 'warn', 'info', 'debug']
const LOG_KEEP = 400

const LAYOUT_KEY = 'dsh.todoBoard.layout.v1'
const VIEW_MODE_KEY = 'dsh.todoBoard.viewMode.v2'
const DOCK_MODE_KEY = 'dsh.todoBoard.dockMode.v1'
const MINI_POS_KEY = 'dsh.todoBoard.miniPos.v1'
const SECTIONS_KEY = 'dsh.todoBoard.sections.v1'
const SKIN_KEY = 'dsh.todoBoard.skin.v1'
const DENSITY_KEY = 'dsh.todoBoard.density.v1'
const LOG_SOURCE_KEY = 'dsh.todoBoard.logSource.v1'
// Legacy key kept read-only for one-time migration from Issue #5 local patches if present.
const LEGACY_HIDDEN_KEY = 'dsh.todoBoard.hidden.v1'

const MIN_W = 300
const MIN_H = 280
const DEFAULT_W = 392
const PILL_H = 40
const MINI_SIZE = 38
const PARK_SLOP = 4

const QUICK_SCHEDULES = [
  { id: '30m', label: '+30分', compute: () => Date.now() + 30 * 60 * 1000 },
  { id: '1h', label: '+1小时', compute: () => Date.now() + 60 * 60 * 1000 },
  {
    id: 'tonight',
    label: '今晚20:00',
    compute: () => {
      const d = new Date()
      d.setHours(20, 0, 0, 0)
      if (d.getTime() <= Date.now() + 60000) d.setDate(d.getDate() + 1)
      return d.getTime()
    },
  },
  {
    id: 'tomorrow',
    label: '明早09:00',
    compute: () => {
      const d = new Date()
      d.setDate(d.getDate() + 1)
      d.setHours(9, 0, 0, 0)
      return d.getTime()
    },
  },
]

// ===== 02-icons.js =====
// Crisp inline SVG icon primitives (stroke-based, 16x16 viewBox, currentColor).

function svgIcon(size, paths, extraProps) {
  return h(
    'svg',
    Object.assign(
      {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.65,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      extraProps || null,
    ),
    ...paths,
  )
}

const Icons = {
  logo: (s = 15) =>
    svgIcon(s, [
      h('rect', { key: 'r', x: 2.2, y: 2.2, width: 11.6, height: 11.6, rx: 3 }),
      h('path', { key: 'p', d: 'M5.3 8.1l1.9 1.9 3.6-3.9' }),
    ]),
  check: (s = 12) =>
    svgIcon(s, [h('path', { key: 'p', d: 'M3.2 8.3l3 3.1 6.6-6.8' })], { strokeWidth: 2.1 }),
  verify: (s = 13) =>
    svgIcon(s, [
      h('circle', { key: 'c', cx: 8, cy: 8, r: 6 }),
      h('path', { key: 'p', d: 'M5.4 8.2l1.8 1.8 3.5-3.7' }),
    ]),
  play: (s = 13) =>
    svgIcon(
      s,
      [h('path', { key: 'p', d: 'M5 3.4l7.6 4.6L5 12.6V3.4z', fill: 'currentColor', stroke: 'none' })],
    ),
  pause: (s = 13) =>
    svgIcon(s, [
      h('rect', { key: 'a', x: 4, y: 3.2, width: 2.8, height: 9.6, rx: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('rect', { key: 'b', x: 9.2, y: 3.2, width: 2.8, height: 9.6, rx: 0.9, fill: 'currentColor', stroke: 'none' }),
    ]),
  plus: (s = 15) =>
    svgIcon(s, [h('path', { key: 'p', d: 'M8 3.2v9.6M3.2 8h9.6' })], { strokeWidth: 1.9 }),
  sliders: (s = 14) =>
    svgIcon(s, [
      h('path', { key: 'a', d: 'M2.5 4.5h11M2.5 11.5h11' }),
      h('circle', { key: 'b', cx: 5.5, cy: 4.5, r: 1.6, fill: 'var(--tb-paper)' }),
      h('circle', { key: 'c', cx: 10.5, cy: 11.5, r: 1.6, fill: 'var(--tb-paper)' }),
    ]),
  settings: (s = 14) =>
    svgIcon(s, [
      h('circle', { key: 'c', cx: 8, cy: 8, r: 2.3 }),
      h('path', {
        key: 'p',
        d: 'M8 2.2v1.3M8 12.5v1.3M2.2 8h1.3M12.5 8h1.3M3.9 3.9l.9.9M11.2 11.2l.9.9M12.1 3.9l-.9.9M4.8 11.2l-.9.9',
      }),
    ]),
  log: (s = 14) =>
    svgIcon(s, [
      h('rect', { key: 'r', x: 2.2, y: 2.6, width: 11.6, height: 10.8, rx: 2.2 }),
      h('path', { key: 'p', d: 'M5 6.3l2 1.7-2 1.7M8.4 9.7h2.6' }),
    ]),
  theme: (s = 14) =>
    svgIcon(s, [
      h('circle', { key: 'c', cx: 8, cy: 8, r: 5.5 }),
      h('path', { key: 'p', d: 'M8 2.5a5.5 5.5 0 0 1 0 11V2.5z', fill: 'currentColor', stroke: 'none' }),
    ]),
  dockRight: (s = 14) =>
    svgIcon(s, [
      h('rect', { key: 'r', x: 2.2, y: 2.8, width: 11.6, height: 10.4, rx: 2 }),
      h('path', { key: 'l', d: 'M9.6 2.8v10.4' }),
      h('rect', { key: 'f', x: 10.4, y: 4.1, width: 2.2, height: 7.8, rx: 0.7, fill: 'currentColor', stroke: 'none' }),
    ]),
  floatWin: (s = 14) =>
    svgIcon(s, [
      h('rect', { key: 'a', x: 2.2, y: 4.6, width: 8.8, height: 8.6, rx: 1.8 }),
      h('path', { key: 'b', d: 'M5.4 4.6V3.6a1.4 1.4 0 0 1 1.4-1.4h5.6a1.4 1.4 0 0 1 1.4 1.4v5.6a1.4 1.4 0 0 1-1.4 1.4H11' }),
    ]),
  collapseBar: (s = 14) =>
    svgIcon(s, [h('path', { key: 'p', d: 'M3.5 8h9' })], { strokeWidth: 1.9 }),
  miniDot: (s = 14) =>
    svgIcon(s, [
      h('path', { key: 'a', d: 'M4 4l3.5 3.5M7.5 4.5v3h-3' }),
      h('circle', { key: 'b', cx: 11.2, cy: 11.2, r: 2.2, fill: 'currentColor', stroke: 'none' }),
    ]),
  back: (s = 14) =>
    svgIcon(s, [h('path', { key: 'p', d: 'M9.8 3.6L5.4 8l4.4 4.4' })], { strokeWidth: 1.8 }),
  close: (s = 12) =>
    svgIcon(s, [h('path', { key: 'p', d: 'M4 4l8 8M12 4l-8 8' })], { strokeWidth: 1.8 }),
  search: (s = 13) =>
    svgIcon(s, [
      h('circle', { key: 'c', cx: 7.2, cy: 7.2, r: 4.4 }),
      h('path', { key: 'p', d: 'M10.6 10.6L13.6 13.6' }),
    ]),
  clock: (s = 12) =>
    svgIcon(s, [
      h('circle', { key: 'c', cx: 8, cy: 8, r: 5.6 }),
      h('path', { key: 'p', d: 'M8 4.8V8l2.2 1.4' }),
    ]),
  note: (s = 12) =>
    svgIcon(s, [
      h('rect', { key: 'r', x: 2.8, y: 2.2, width: 10.4, height: 11.6, rx: 1.8 }),
      h('path', { key: 'p', d: 'M5.2 5.6h5.6M5.2 8.2h5.6M5.2 10.8h3.4' }),
    ]),
  more: (s = 14) =>
    svgIcon(s, [
      h('circle', { key: 'a', cx: 3.8, cy: 8, r: 1.15, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'b', cx: 8, cy: 8, r: 1.15, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'c', cx: 12.2, cy: 8, r: 1.15, fill: 'currentColor', stroke: 'none' }),
    ]),
  trash: (s = 13) =>
    svgIcon(s, [
      h('path', { key: 'a', d: 'M3.2 4.5h9.6M6.2 4.5V3.1c0-.5.4-.9.9-.9h1.8c.5 0 .9.4.9.9v1.4' }),
      h('path', { key: 'b', d: 'M4.5 4.5l.6 8.3c.1.6.5 1 1.1 1h3.6c.6 0 1-.4 1.1-1l.6-8.3' }),
    ]),
  jump: (s = 12) =>
    svgIcon(s, [
      h('path', { key: 'a', d: 'M6.5 3.5h6v6' }),
      h('path', { key: 'b', d: 'M12.3 3.7L5.6 10.4' }),
      h('path', { key: 'c', d: 'M10.5 10.2v2.3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h2.3' }),
    ]),
  grip: (s = 12) =>
    svgIcon(s, [
      h('circle', { key: 'a', cx: 5.8, cy: 4, r: 1, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'b', cx: 10.2, cy: 4, r: 1, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'c', cx: 5.8, cy: 8, r: 1, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'd', cx: 10.2, cy: 8, r: 1, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'e', cx: 5.8, cy: 12, r: 1, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'f', cx: 10.2, cy: 12, r: 1, fill: 'currentColor', stroke: 'none' }),
    ]),
  chevronDown: (s = 12) => svgIcon(s, [h('path', { key: 'p', d: 'M4 6l4 4 4-4' })]),
  chevronRight: (s = 12) => svgIcon(s, [h('path', { key: 'p', d: 'M6 4l4 4-4 4' })]),
  arrowUp: (s = 12) => svgIcon(s, [h('path', { key: 'p', d: 'M8 12.5V3.5M4.4 7L8 3.5 11.6 7' })]),
  arrowDown: (s = 12) => svgIcon(s, [h('path', { key: 'p', d: 'M8 3.5v9M4.4 9L8 12.5 11.6 9' })]),
  outdent: (s = 12) => svgIcon(s, [h('path', { key: 'p', d: 'M12.5 8H4.5M7.5 5L4.5 8l3 3M3 3.5v9' })]),
  undo: (s = 13) =>
    svgIcon(s, [
      h('path', { key: 'a', d: 'M4.5 6.5H10a3 3 0 1 1 0 6H7.5' }),
      h('path', { key: 'b', d: 'M6.8 4L4.2 6.5 6.8 9' }),
    ]),
  image: (s = 12) =>
    svgIcon(s, [
      h('rect', { key: 'r', x: 2.2, y: 2.8, width: 11.6, height: 10.4, rx: 1.8 }),
      h('circle', { key: 'c', cx: 5.6, cy: 6.1, r: 1.1, fill: 'currentColor', stroke: 'none' }),
      h('path', { key: 'p', d: 'M3.2 11.4l3-3.1 2.2 2.2 1.8-1.8 2.6 2.7' }),
    ]),
  edit: (s = 12) =>
    svgIcon(s, [
      h('path', { key: 'a', d: 'M9.8 3.1l3.1 3.1-7.2 7.2H2.6v-3.1l7.2-7.2z' }),
    ]),
}

/** Guide artwork icon for DSH 0.2.2 Right Sidebar guide page. */
function TodoBoardGuideIcon(props) {
  const size = props && typeof props.size === 'number' ? props.size : 24
  return Icons.logo(size)
}

// ===== 03-styles.js =====
// Layered modern CSS architecture:
// @layer dshtb.base < dshtb.theme < dshtb.components < dshtb.states
//
// Why cascade layers matter (Issue #4 root fix):
// A theme/skin block can ONLY rebind design tokens in `dshtb.theme` and can
// NEVER accidentally clobber interactive states (`.dshtb-cb.ai.on`, focus rings,
// drop indicators) which live in the strictly higher `dshtb.states` layer.

const CSS = `
@layer dshtb.base, dshtb.theme, dshtb.components, dshtb.states;

@layer dshtb.base {
  .dshtb-root {
    /* Default palette: follows DSH 0.2.2 --dsw-alias-* tokens seamlessly in light & dark mode,
       with clean fallbacks when previewed outside DSH. */
    --tb-paper: var(--dsw-alias-bg-overlay, #ffffff);
    --tb-mist: var(--dsw-alias-bg-layer-1, #f4f7fc);
    --tb-haze: var(--dsw-alias-bg-layer-2, #e9f0fc);
    --tb-line: var(--dsw-alias-border-l1, #e3e9f3);
    --tb-edge: var(--dsw-alias-border-l2, #cdd9ea);
    --tb-ink: var(--dsw-alias-label-primary, #122240);
    --tb-dim: var(--dsw-alias-label-secondary, #5a6f92);
    --tb-faint: color-mix(in oklab, var(--tb-dim) 74%, transparent);
    --tb-blue: var(--dsw-alias-brand-primary, #2f6bff);
    --tb-blue-deep: color-mix(in oklab, var(--tb-blue) 88%, var(--tb-ink));
    --tb-blue-wash: color-mix(in oklab, var(--tb-blue) 15%, transparent);
    --tb-green: var(--dsw-alias-state-success-primary, #129a58);
    --tb-green-wash: color-mix(in oklab, var(--tb-green) 16%, transparent);
    --tb-amber: var(--dsw-alias-state-warn-primary, #c4760b);
    --tb-amber-wash: color-mix(in oklab, var(--tb-amber) 17%, transparent);
    --tb-red: var(--dsw-alias-state-error-primary, #d92d2d);
    --tb-red-wash: color-mix(in oklab, var(--tb-red) 16%, transparent);
    --tb-ring: color-mix(in oklab, var(--tb-blue) 32%, transparent);
    --tb-shadow: 0 18px 46px -18px rgba(0, 0, 0, .34), 0 2px 8px -2px rgba(0, 0, 0, .14);
    --tb-lift: 0 1px 2px rgba(0, 0, 0, .12);
    --tb-font: var(--dsw-font-family, var(--dsh-font-family-text, system-ui, -apple-system, "Segoe UI", sans-serif));
    --tb-radius: 14px;
    --tb-pad-x: 12px;
    --tb-row-py: 8px;
    --tb-fs: 13px;
    --tb-fs-sm: 11.5px;

    position: fixed;
    top: 56px;
    right: 16px;
    z-index: 2147482000;
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    width: 392px;
    max-width: calc(100vw - 24px);
    max-height: min(82vh, 720px);
    font-family: var(--tb-font);
    font-size: var(--tb-fs);
    line-height: 1.48;
    color: var(--tb-ink);
    color-scheme: light dark;
  }

  .dshtb-root[data-dshtb-docked="true"] {
    position: relative;
    top: auto;
    right: auto;
    left: auto;
    z-index: auto;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    --tb-paper: var(--dsw-alias-bg-base, var(--dsw-alias-bg-overlay, #ffffff));
    --tb-shadow: none;
  }

  .dshtb-root button,
  .dshtb-root input,
  .dshtb-root textarea {
    box-sizing: border-box;
    font-family: inherit;
  }

  .dshtb-root div,
  .dshtb-root span,
  .dshtb-root header,
  .dshtb-root footer,
  .dshtb-root section,
  .dshtb-root nav {
    box-sizing: border-box;
  }
}

@layer dshtb.theme {
  .dshtb-root[data-dshtb-skin="light"] {
    --tb-paper: #ffffff;
    --tb-mist: #f4f7fc;
    --tb-haze: #eaf1fd;
    --tb-line: #e2e8f3;
    --tb-edge: #c8d6eb;
    --tb-ink: #122240;
    --tb-dim: #5d7296;
    --tb-faint: #8f9fb8;
    --tb-blue: #2f6bff;
    --tb-blue-deep: #1b53d6;
    --tb-blue-wash: #eaf1ff;
    --tb-green: #0f9d58;
    --tb-green-wash: #e7f6ee;
    --tb-amber: #bd740a;
    --tb-amber-wash: #fdf2e0;
    --tb-red: #d92d2d;
    --tb-red-wash: #fdecec;
    --tb-ring: rgba(47, 107, 255, .2);
    --tb-shadow: 0 18px 44px -20px rgba(18, 42, 86, .30), 0 2px 6px -2px rgba(18, 42, 86, .08);
    --tb-lift: 0 1px 2px rgba(18, 42, 86, .08);
    color-scheme: light;
  }

  .dshtb-root[data-dshtb-density="compact"] {
    --tb-pad-x: 10px;
    --tb-row-py: 5px;
    --tb-fs: 12px;
    --tb-fs-sm: 11px;
    --tb-radius: 12px;
  }
}

@layer dshtb.components {
  .dshtb-card {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border-radius: var(--tb-radius);
    background: var(--tb-paper);
    border: 1px solid var(--tb-line);
    overflow: hidden;
    box-shadow: var(--tb-shadow);
    animation: dshtb-in .15s ease-out;
  }

  .dshtb-root[data-dshtb-docked="true"] .dshtb-card {
    border: 0;
    border-radius: 0;
    box-shadow: none;
    animation: none;
  }

  @keyframes dshtb-in {
    from { opacity: 0; transform: translateY(-4px) scale(.99); }
    to { opacity: 1; transform: none; }
  }

  /* Header */
  .dshtb-head {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 9px var(--tb-pad-x);
    border-bottom: 1px solid var(--tb-line);
    cursor: move;
    -webkit-user-select: none;
    user-select: none;
    flex-shrink: 0;
  }

  .dshtb-root[data-dshtb-docked="true"] .dshtb-head {
    cursor: default;
  }

  .dshtb-brand {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    letter-spacing: .01em;
    white-space: nowrap;
  }

  .dshtb-brand-ic {
    color: var(--tb-blue);
    display: inline-flex;
  }

  .dshtb-stats {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font: 600 11px/1 ${MONO};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .dshtb-stat {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 3px 7px;
    border-radius: 999px;
    background: var(--tb-blue-wash);
    color: var(--tb-blue-deep);
  }

  .dshtb-stat.warn {
    background: var(--tb-amber-wash);
    color: var(--tb-amber);
  }

  .dshtb-sp { flex: 1; min-width: 4px; }

  .dshtb-head-acts {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }

  .dshtb-toolbtn {
    position: relative;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: var(--tb-dim);
    cursor: pointer;
    display: inline-grid;
    place-items: center;
    transition: background .12s ease-out, color .12s ease-out, scale .1s ease-out;
  }

  .dshtb-dot {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--tb-red);
    box-shadow: 0 0 0 1.5px var(--tb-paper);
  }

  /* Scope segmented bar */
  .dshtb-seg {
    display: flex;
    gap: 2px;
    margin: 8px var(--tb-pad-x) 4px;
    padding: 3px;
    border-radius: 10px;
    background: var(--tb-mist);
    flex-shrink: 0;
  }

  .dshtb-seg button {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 5px 4px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--tb-dim);
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
    transition: background .12s, color .12s, box-shadow .12s;
  }

  .dshtb-seg em {
    font-style: normal;
    font: 600 10.5px/1 ${MONO};
    font-variant-numeric: tabular-nums;
    color: var(--tb-faint);
  }

  /* Compact quick-add composer (~52px collapsed) */
  .dshtb-composer {
    padding: 6px var(--tb-pad-x) 8px;
    border-bottom: 1px solid var(--tb-line);
    display: flex;
    flex-direction: column;
    gap: 7px;
    flex-shrink: 0;
  }

  .dshtb-add-row {
    display: flex;
    align-items: flex-end;
    gap: 6px;
  }

  .dshtb-add-input {
    flex: 1;
    min-width: 0;
    min-height: 36px;
    max-height: 132px;
    resize: none;
    padding: 8px 10px;
    border-radius: 9px;
    border: 1px solid var(--tb-line);
    background: var(--tb-mist);
    color: var(--tb-ink);
    font-size: var(--tb-fs);
    line-height: 1.4;
    transition: border-color .12s, background .12s, box-shadow .12s;
  }

  .dshtb-add-input::placeholder { color: var(--tb-faint); }

  .dshtb-opt-toggle {
    flex: 0 0 auto;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 1px solid var(--tb-line);
    border-radius: 9px;
    background: var(--tb-mist);
    color: var(--tb-dim);
    cursor: pointer;
    display: inline-grid;
    place-items: center;
    position: relative;
    transition: background .12s, color .12s, border-color .12s;
  }

  .dshtb-opt-badge {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--tb-blue);
  }

  .dshtb-add-submit {
    flex: 0 0 auto;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 0;
    border-radius: 9px;
    background: var(--tb-blue);
    color: #ffffff;
    cursor: pointer;
    display: inline-grid;
    place-items: center;
    transition: background .12s, scale .1s;
  }

  .dshtb-composer-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    color: var(--tb-dim);
  }

  .dshtb-pill-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 6px;
    background: var(--tb-blue-wash);
    color: var(--tb-blue-deep);
    font-size: 11px;
  }

  .dshtb-composer-opts {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px;
    border-radius: 10px;
    background: var(--tb-mist);
    border: 1px solid var(--tb-line);
  }

  .dshtb-opt-line {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .dshtb-opt-lbl {
    font: 600 11px/1 ${MONO};
    color: var(--tb-dim);
    flex: 0 0 auto;
    min-width: 34px;
  }

  .dshtb-modes {
    display: inline-flex;
    gap: 2px;
    padding: 2px;
    border-radius: 8px;
    background: var(--tb-paper);
    border: 1px solid var(--tb-line);
  }

  .dshtb-modes button {
    padding: 4px 10px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--tb-dim);
    font-size: 11.5px;
    cursor: pointer;
    white-space: nowrap;
    transition: background .12s, color .12s;
  }

  .dshtb-hint {
    font-size: 11px;
    color: var(--tb-faint);
    line-height: 1.4;
  }

  .dshtb-quick-times {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    flex: 1;
    min-width: 0;
  }

  .dshtb-qbtn {
    padding: 3px 7px;
    border-radius: 6px;
    border: 1px solid var(--tb-line);
    background: var(--tb-paper);
    color: var(--tb-dim);
    font-size: 11px;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color .12s, color .12s, background .12s;
  }

  .dshtb-field-input {
    flex: 1;
    min-width: 120px;
    max-width: 100%;
    padding: 5px 8px;
    border-radius: 7px;
    border: 1px solid var(--tb-line);
    background: var(--tb-paper);
    color: var(--tb-ink);
    font-size: 11.5px;
  }

  .dshtb-field-input::placeholder { color: var(--tb-faint); }

  .dshtb-note-input {
    width: 100%;
    min-height: 44px;
    max-height: 120px;
    resize: vertical;
    padding: 6px 8px;
    border-radius: 7px;
    border: 1px solid var(--tb-line);
    background: var(--tb-paper);
    color: var(--tb-ink);
    font-size: 11.5px;
    line-height: 1.45;
  }

  .dshtb-note-input::placeholder { color: var(--tb-faint); }

  /* Toolbar: search, status filters, queue controls */
  .dshtb-bar {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px var(--tb-pad-x);
    border-bottom: 1px solid var(--tb-line);
    flex-shrink: 0;
  }

  .dshtb-bar-row {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }

  .dshtb-search {
    flex: 1;
    min-width: 110px;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 8px;
    border: 1px solid var(--tb-line);
    background: var(--tb-mist);
    color: var(--tb-dim);
  }

  .dshtb-search input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--tb-ink);
    font-size: 11.5px;
    outline: none;
  }

  .dshtb-search input::placeholder { color: var(--tb-faint); }

  .dshtb-fchip {
    padding: 3px 7px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: var(--tb-mist);
    color: var(--tb-dim);
    font-size: 11px;
    cursor: pointer;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background .12s, color .12s, border-color .12s;
  }

  .dshtb-qctrl {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .dshtb-qbtn-act {
    padding: 3px 8px;
    border-radius: 7px;
    border: 1px solid var(--tb-line);
    background: var(--tb-paper);
    color: var(--tb-ink);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
    transition: background .12s, border-color .12s, color .12s;
  }

  .dshtb-qbtn-act.primary {
    background: var(--tb-blue);
    border-color: var(--tb-blue);
    color: #ffffff;
  }

  .dshtb-qbtn-act.paused {
    background: var(--tb-amber-wash);
    border-color: transparent;
    color: var(--tb-amber);
  }

  .dshtb-qbtn-act.ok {
    background: var(--tb-green-wash);
    border-color: transparent;
    color: var(--tb-green);
  }

  /* Scrollable main body */
  .dshtb-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: thin;
    padding-bottom: 10px;
  }

  .dshtb-scroll::-webkit-scrollbar { width: 8px; }
  .dshtb-scroll::-webkit-scrollbar-thumb {
    background: var(--tb-edge);
    border-radius: 4px;
    border: 2px solid transparent;
    background-clip: content-box;
  }

  /* Foldable section header */
  .dshtb-sect {
    display: flex;
    align-items: center;
    gap: 5px;
    width: 100%;
    padding: 9px var(--tb-pad-x) 4px;
    border: 0;
    background: transparent;
    cursor: pointer;
    text-align: left;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .02em;
    color: var(--tb-dim);
  }

  .dshtb-sect::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--tb-line);
  }

  /* Execution box header */
  .dshtb-group {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px var(--tb-pad-x) 3px;
    font: 600 11px/1.2 ${MONO};
    color: var(--tb-dim);
    transition: background .12s;
  }

  .dshtb-group-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .dshtb-group-line {
    flex: 1;
    height: 1px;
    background: var(--tb-line);
    min-width: 12px;
  }

  .dshtb-group-jump {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--tb-blue);
    font: 600 10.5px/1.2 var(--tb-font);
    cursor: pointer;
    white-space: nowrap;
  }

  .dshtb-boxempty {
    padding: 8px var(--tb-pad-x) 10px;
    font-size: 11.5px;
    color: var(--tb-faint);
  }

  /* Todo row */
  .dshtb-item {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 7px;
    padding: var(--tb-row-py) var(--tb-pad-x);
    border-top: 2px solid transparent;
    border-bottom: 2px solid transparent;
    transition: background .12s;
  }

  .dshtb-item::before {
    content: '';
    position: absolute;
    left: 0;
    top: 3px;
    bottom: 3px;
    width: 2.5px;
    border-radius: 2px;
    background: transparent;
    transition: background .12s;
  }

  .dshtb-item[data-dshtb-nest="1"] { margin-left: 14px; border-left: 2px solid var(--tb-line); }
  .dshtb-item[data-dshtb-nest="2"] { margin-left: 28px; border-left: 2px solid var(--tb-line); }
  .dshtb-item[data-dshtb-nest="3"] { margin-left: 42px; border-left: 2px solid var(--tb-line); }
  .dshtb-item[data-dshtb-nest="4"] { margin-left: 56px; border-left: 2px solid var(--tb-line); }

  .dshtb-grip {
    flex: 0 0 auto;
    width: 12px;
    padding-top: 3px;
    cursor: grab;
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    color: var(--tb-faint);
    opacity: 0;
    display: inline-grid;
    place-items: center;
    transition: opacity .12s;
  }

  .dshtb-checks {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-top: 1px;
    flex: 0 0 auto;
  }

  .dshtb-cb {
    width: 17px;
    height: 17px;
    padding: 0;
    border: 1.5px solid var(--tb-edge);
    background: var(--tb-paper);
    cursor: pointer;
    display: grid;
    place-items: center;
    color: transparent;
    transition: background .14s, border-color .14s, color .14s, scale .12s;
  }

  .dshtb-cb.ai { border-radius: 5px; }
  .dshtb-cb.me { border-radius: 50%; }

  .dshtb-body {
    flex: 1;
    min-width: 0;
  }

  .dshtb-title-line {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }

  .dshtb-t {
    flex: 1;
    min-width: 0;
    font-size: var(--tb-fs);
    line-height: 1.42;
    word-break: break-word;
    white-space: pre-wrap;
  }

  .dshtb-verify-cta {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--tb-green);
    background: var(--tb-green-wash);
    color: var(--tb-green);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: background .12s, color .12s;
  }

  .dshtb-note {
    margin-top: 3px;
    font-size: var(--tb-fs-sm);
    line-height: 1.42;
    color: var(--tb-dim);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    cursor: pointer;
  }

  .dshtb-root[data-dshtb-density="compact"] .dshtb-note {
    -webkit-line-clamp: 1;
  }

  .dshtb-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin-top: 4px;
    font-size: 11px;
  }

  .dshtb-chip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 1.5px 6px;
    border-radius: 6px;
    background: var(--tb-mist);
    border: 1px solid transparent;
    color: var(--tb-dim);
    font-size: 11px;
    line-height: 1.35;
    white-space: nowrap;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  button.dshtb-chip { cursor: pointer; }

  .dshtb-chip.sent { background: var(--tb-green-wash); color: var(--tb-green); }
  .dshtb-chip.idle { opacity: .82; }
  .dshtb-chip.wait { background: var(--tb-amber-wash); color: var(--tb-amber); font-weight: 600; }
  .dshtb-chip.ok { background: var(--tb-green-wash); color: var(--tb-green); }
  .dshtb-chip.due { background: var(--tb-amber-wash); color: var(--tb-amber); font-weight: 600; }
  .dshtb-chip.run { background: var(--tb-blue-wash); color: var(--tb-blue-deep); font-weight: 600; }
  .dshtb-chip.bad { background: var(--tb-red-wash); color: var(--tb-red); font-weight: 600; cursor: help; }
  .dshtb-chip.dir { font-family: ${MONO}; font-size: 10.5px; max-width: 150px; }
  .dshtb-chip.sess { color: var(--tb-blue); background: var(--tb-blue-wash); }

  .dshtb-pulse {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    animation: dshtb-pulse 1.4s ease-in-out infinite;
  }

  @keyframes dshtb-pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: .35; transform: scale(.75); }
  }

  /* Row hover actions & overflow menu */
  .dshtb-acts {
    position: relative;
    display: flex;
    align-items: center;
    gap: 1px;
    flex: 0 0 auto;
    opacity: 0;
    transition: opacity .12s;
  }

  .dshtb-ic {
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--tb-dim);
    cursor: pointer;
    display: inline-grid;
    place-items: center;
    transition: background .12s, color .12s;
  }

  .dshtb-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    z-index: 40;
    min-width: 158px;
    padding: 4px;
    border-radius: 10px;
    background: var(--tb-paper);
    border: 1px solid var(--tb-edge);
    box-shadow: var(--tb-shadow);
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .dshtb-menu button {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    padding: 6px 8px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--tb-ink);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    white-space: nowrap;
  }

  .dshtb-menu button.danger { color: var(--tb-red); }
  .dshtb-menu-sep { height: 1px; background: var(--tb-line); margin: 3px 4px; }

  /* Inline editors */
  .dshtb-edit,
  .dshtb-notearea {
    display: block;
    width: 100%;
    min-height: 58px;
    max-height: 200px;
    resize: vertical;
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid var(--tb-blue);
    background: var(--tb-paper);
    color: var(--tb-ink);
    font-size: var(--tb-fs);
    line-height: 1.45;
    box-shadow: 0 0 0 3px var(--tb-ring);
  }

  .dshtb-edit-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 5px;
    flex-wrap: wrap;
  }

  .dshtb-btn-sm {
    padding: 4px 10px;
    border-radius: 7px;
    border: 1px solid var(--tb-line);
    background: var(--tb-paper);
    color: var(--tb-dim);
    font-size: 11.5px;
    cursor: pointer;
  }

  .dshtb-btn-sm.primary {
    background: var(--tb-blue);
    border-color: var(--tb-blue);
    color: #ffffff;
  }

  .dshtb-whenpop {
    margin-top: 6px;
    padding: 7px;
    border-radius: 9px;
    background: var(--tb-mist);
    border: 1px solid var(--tb-line);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  /* Images */
  .dshtb-attach { display: flex; flex-direction: column; gap: 5px; }
  .dshtb-thumbs, .dshtb-imgs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 5px; }
  .dshtb-thumb {
    position: relative;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 1px solid var(--tb-line);
    border-radius: 8px;
    background: var(--tb-mist);
    cursor: pointer;
    overflow: hidden;
  }
  .dshtb-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .dshtb-thumb .x {
    position: absolute;
    top: 0;
    right: 0;
    padding: 0 4px;
    background: rgba(14, 24, 44, .72);
    color: #ffffff;
    font: 700 10px/1.4 ${MONO};
    border-bottom-left-radius: 6px;
  }
  .dshtb-imgwrap { position: relative; display: inline-flex; }
  .dshtb-img {
    width: 56px;
    height: 56px;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid var(--tb-line);
    cursor: zoom-in;
    display: block;
  }
  .dshtb-imgx {
    position: absolute;
    top: -5px;
    right: -5px;
    width: 17px;
    height: 17px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--tb-paper);
    color: var(--tb-dim);
    box-shadow: 0 0 0 1px var(--tb-edge);
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  /* Lightbox */
  .dshtb-light {
    position: fixed;
    inset: 0;
    z-index: 2147483000;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: rgba(10, 18, 34, .76);
    cursor: zoom-out;
  }
  .dshtb-light img {
    max-width: 88vw;
    max-height: 82vh;
    border-radius: 12px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, .6);
    cursor: default;
  }
  .dshtb-lightcap { font: 600 11.5px/1.4 ${MONO}; color: #ffffff; opacity: .88; }

  /* Empty, error, toast, footer */
  .dshtb-empty { padding: 28px 16px; text-align: center; color: var(--tb-faint); font-size: 12px; }
  .dshtb-doneempty { padding: 6px var(--tb-pad-x) 8px; font-size: 11.5px; color: var(--tb-faint); }

  .dshtb-err {
    padding: 6px var(--tb-pad-x);
    background: var(--tb-red-wash);
    color: var(--tb-red);
    font: 500 11px/1.4 ${MONO};
    word-break: break-word;
    border-top: 1px solid var(--tb-line);
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .dshtb-toast {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 6px var(--tb-pad-x);
    padding: 7px 10px;
    border-radius: 9px;
    background: var(--tb-ink);
    color: var(--tb-paper);
    font-size: 12px;
    box-shadow: var(--tb-lift);
    flex-shrink: 0;
  }

  .dshtb-toast button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border: 0;
    border-radius: 6px;
    background: var(--tb-blue);
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .dshtb-foot {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 7px var(--tb-pad-x);
    border-top: 1px solid var(--tb-line);
    font: 500 11px/1 ${MONO};
    font-variant-numeric: tabular-nums;
    color: var(--tb-dim);
    flex-shrink: 0;
  }

  .dshtb-live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--tb-faint);
    flex: 0 0 auto;
  }

  .dshtb-live-dot.on { background: var(--tb-green); }

  .dshtb-link {
    padding: 3px 7px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--tb-dim);
    font: 600 11px/1 var(--tb-font);
    cursor: pointer;
  }

  .dshtb-resize {
    position: absolute;
    right: 2px;
    bottom: 2px;
    width: 14px;
    height: 14px;
    cursor: nwse-resize;
    opacity: .45;
    background:
      linear-gradient(135deg, transparent 46%, currentColor 46%, currentColor 54%, transparent 54%),
      linear-gradient(135deg, transparent 70%, currentColor 70%, currentColor 78%, transparent 78%);
    color: var(--tb-faint);
  }

  /* Parked 1-line bar */
  .dshtb-pill-wrap {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: calc(100vw - 24px);
    padding: 4px 6px 4px 10px;
    border-radius: 999px;
    background: var(--tb-paper);
    border: 1px solid var(--tb-edge);
    box-shadow: var(--tb-shadow);
  }

  .dshtb-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    padding: 2px 4px;
    border: 0;
    background: transparent;
    color: var(--tb-ink);
    cursor: grab;
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    text-align: left;
  }

  .dshtb-pill .lbl { font: 700 11px/1 ${MONO}; color: var(--tb-blue); }
  .dshtb-pill .next {
    flex: 1;
    min-width: 0;
    max-width: 210px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--tb-dim);
  }

  .dshtb-badge {
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--tb-blue);
    color: #ffffff;
    font: 700 10px/1 ${MONO};
    display: inline-grid;
    place-items: center;
  }
  .dshtb-badge.warn { background: var(--tb-amber); color: #ffffff; }

  /* Issue #5: Hidden corner mini-dot (38x38) */
  .dshtb-mini {
    position: relative;
    width: ${MINI_SIZE}px;
    height: ${MINI_SIZE}px;
    padding: 0;
    border-radius: 50%;
    border: 1.5px solid var(--tb-edge);
    background: var(--tb-paper);
    color: var(--tb-blue);
    box-shadow: var(--tb-shadow);
    cursor: grab;
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    display: grid;
    place-items: center;
    transition: transform .14s ease-out, border-color .14s;
  }

  .dshtb-mini-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--tb-blue);
    color: #ffffff;
    font: 700 10px/1 ${MONO};
    display: grid;
    place-items: center;
    box-shadow: 0 0 0 2px var(--tb-paper);
  }

  .dshtb-mini-badge.warn { background: var(--tb-amber); }

  /* Settings view */
  .dshtb-settingsview {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px var(--tb-pad-x);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .dshtb-setgroup {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border-radius: 10px;
    background: var(--tb-mist);
    border: 1px solid var(--tb-line);
  }

  .dshtb-setgroup-title {
    font-size: 11px;
    font-weight: 700;
    color: var(--tb-dim);
    letter-spacing: .03em;
  }

  .dshtb-setrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12.5px;
    color: var(--tb-ink);
  }

  label.dshtb-setrow { cursor: pointer; justify-content: flex-start; }
  .dshtb-settingsview input[type="checkbox"] {
    width: 15px;
    height: 15px;
    accent-color: var(--tb-blue);
    cursor: pointer;
  }

  .dshtb-setnum {
    width: 80px;
    padding: 4px 8px;
    border-radius: 7px;
    border: 1px solid var(--tb-line);
    background: var(--tb-paper);
    color: var(--tb-ink);
    font-size: 12px;
  }

  .dshtb-sethint { font-size: 11px; color: var(--tb-faint); line-height: 1.45; }
  .dshtb-setactions { display: flex; align-items: center; gap: 8px; }
  .dshtb-seterr { font-size: 11.5px; color: var(--tb-red); }

  /* Developer Log view */
  .dshtb-logview { display: flex; flex-direction: column; min-height: 0; flex: 1; }
  .dshtb-logbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    padding: 7px var(--tb-pad-x);
    border-bottom: 1px solid var(--tb-line);
  }
  .dshtb-logbar button {
    padding: 3px 8px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: var(--tb-mist);
    color: var(--tb-dim);
    font: 600 10.5px/1.4 ${MONO};
    cursor: pointer;
  }
  .dshtb-logfilter {
    flex: 1;
    min-width: 85px;
    padding: 4px 8px;
    border-radius: 7px;
    border: 1px solid var(--tb-line);
    background: var(--tb-mist);
    color: var(--tb-ink);
    font: 400 11px/1.4 ${MONO};
  }
  .dshtb-logmeta {
    padding: 5px var(--tb-pad-x);
    border-bottom: 1px solid var(--tb-line);
    font: 400 10px/1.45 ${MONO};
    color: var(--tb-faint);
    word-break: break-all;
  }
  .dshtb-loglist { flex: 1; min-height: 0; overflow: auto; }
  .dshtb-logrow {
    display: flex;
    gap: 8px;
    padding: 5px var(--tb-pad-x);
    border-bottom: 1px solid var(--tb-line);
    font: 400 10.5px/1.5 ${MONO};
    align-items: flex-start;
  }
  .dshtb-logrow .at { flex: 0 0 auto; opacity: .65; font-variant-numeric: tabular-nums; }
  .dshtb-logrow .lv { flex: 0 0 auto; font-weight: 700; text-transform: uppercase; }
  .dshtb-logrow.error .lv { color: var(--tb-red); }
  .dshtb-logrow.warn .lv { color: var(--tb-amber); }
  .dshtb-logrow.info .lv { color: var(--tb-dim); }
  .dshtb-logrow.debug .lv { opacity: .6; }
  .dshtb-logrow .body { flex: 1; min-width: 0; white-space: pre-wrap; word-break: break-word; }
  .dshtb-logrow .src { opacity: .65; }
  .dshtb-logempty { padding: 22px 14px; text-align: center; color: var(--tb-faint); font: 400 11.5px/1.6 ${MONO}; }
}

@layer dshtb.states {
  /* Hover, press, focus-visible, and active states strictly outrank theme tokens */
  .dshtb-root button:active:not(:disabled) { scale: .97; }
  .dshtb-root :is(button, input, textarea):focus-visible {
    outline: 2px solid var(--tb-blue);
    outline-offset: 2px;
  }

  .dshtb-toolbtn:hover:not(:disabled) { background: var(--tb-haze); color: var(--tb-ink); }
  .dshtb-toolbtn.on { background: var(--tb-blue-wash); color: var(--tb-blue); }

  .dshtb-seg button:hover:not(.on) { color: var(--tb-ink); }
  .dshtb-seg button.on {
    background: var(--tb-paper);
    color: var(--tb-blue-deep);
    font-weight: 600;
    box-shadow: var(--tb-lift);
  }
  .dshtb-seg button.on em { color: var(--tb-blue); }

  .dshtb-add-input:focus,
  .dshtb-field-input:focus,
  .dshtb-note-input:focus,
  .dshtb-setnum:focus,
  .dshtb-logfilter:focus {
    outline: none;
    background: var(--tb-paper);
    border-color: var(--tb-blue);
    box-shadow: 0 0 0 3px var(--tb-ring);
  }

  .dshtb-opt-toggle:hover:not(:disabled),
  .dshtb-opt-toggle.on {
    background: var(--tb-blue-wash);
    border-color: var(--tb-blue);
    color: var(--tb-blue);
  }

  .dshtb-add-submit:hover:not(:disabled) { background: var(--tb-blue-deep); }
  .dshtb-add-submit:disabled { background: var(--tb-mist); color: var(--tb-faint); cursor: default; }

  .dshtb-modes button:hover:not(.on) { color: var(--tb-ink); }
  .dshtb-modes button.on { background: var(--tb-blue-wash); color: var(--tb-blue-deep); font-weight: 600; }

  .dshtb-qbtn:hover:not(:disabled) { border-color: var(--tb-blue); color: var(--tb-blue); }
  .dshtb-fchip:hover:not(.on) { color: var(--tb-ink); background: var(--tb-haze); }
  .dshtb-fchip.on { background: var(--tb-blue-wash); color: var(--tb-blue-deep); font-weight: 600; }

  .dshtb-qbtn-act:hover:not(:disabled) { border-color: var(--tb-blue); color: var(--tb-blue); }
  .dshtb-qbtn-act.primary:hover:not(:disabled) { background: var(--tb-blue-deep); color: #ffffff; }
  .dshtb-qbtn-act:disabled { opacity: .45; cursor: not-allowed; }

  .dshtb-sect:hover { color: var(--tb-blue-deep); }
  .dshtb-group-jump:hover { background: var(--tb-blue-wash); }
  .dshtb-group.drop-over { background: var(--tb-blue-wash); border-radius: 7px; color: var(--tb-blue-deep); }

  .dshtb-item:hover { background: var(--tb-haze); }
  .dshtb-item:hover::before { background: var(--tb-blue); }
  .dshtb-item:hover .dshtb-grip,
  .dshtb-item:focus-within .dshtb-grip,
  .dshtb-item.dragging .dshtb-grip { opacity: .85; }
  .dshtb-item:hover .dshtb-acts,
  .dshtb-item:focus-within .dshtb-acts,
  .dshtb-item.menu-open .dshtb-acts { opacity: 1; }

  .dshtb-item.awaiting { background: color-mix(in oklab, var(--tb-amber-wash) 45%, transparent); }
  .dshtb-item.awaiting::before { background: var(--tb-amber); }
  .dshtb-item.done { opacity: .62; }
  .dshtb-item.done .dshtb-t { text-decoration: line-through; }
  .dshtb-item.dragging { opacity: .35; }

  /* Clear drag-and-drop visual indicators */
  .dshtb-item.drop-before { border-top-color: var(--tb-blue); }
  .dshtb-item.drop-after { border-bottom-color: var(--tb-blue); }
  .dshtb-item.drop-inside {
    background: var(--tb-blue-wash);
    outline: 1.5px dashed var(--tb-blue);
    outline-offset: -2px;
    border-radius: 8px;
  }

  .dshtb-drop-tag {
    position: absolute;
    right: 10px;
    top: 2px;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--tb-blue);
    color: #ffffff;
    font-size: 10px;
    font-weight: 600;
    pointer-events: none;
    z-index: 10;
  }

  /* Issue #4 permanent fix: checkbox active state sits in dshtb.states layer! */
  .dshtb-cb:hover:not(:disabled) { border-color: var(--tb-blue); }
  .dshtb-cb.ai.on {
    background: var(--tb-blue);
    border-color: var(--tb-blue);
    color: #ffffff;
  }
  .dshtb-cb.me.on {
    background: var(--tb-green);
    border-color: var(--tb-green);
    color: #ffffff;
  }
  .dshtb-cb.on { animation: dshtb-pop .16s ease-out; }
  @keyframes dshtb-pop {
    0% { transform: scale(.65); }
    60% { transform: scale(1.15); }
    100% { transform: scale(1); }
  }

  .dshtb-verify-cta:hover { background: var(--tb-green); color: #ffffff; }
  button.dshtb-chip:hover:not(:disabled) { background: var(--tb-haze); color: var(--tb-ink); }
  .dshtb-ic:hover:not(:disabled) { background: var(--tb-paper); color: var(--tb-ink); }
  .dshtb-ic:disabled { opacity: .38; cursor: not-allowed; }
  .dshtb-menu button:hover:not(:disabled) { background: var(--tb-haze); }
  .dshtb-menu button.danger:hover:not(:disabled) { background: var(--tb-red-wash); }
  .dshtb-imgx:hover { color: var(--tb-red); }
  .dshtb-link:hover { background: var(--tb-haze); color: var(--tb-blue-deep); }
  .dshtb-resize:hover { opacity: 1; color: var(--tb-blue); }
  .dshtb-mini:hover { transform: scale(1.06); border-color: var(--tb-blue); }
  .dshtb-logbar button.on { background: var(--tb-blue-wash); color: var(--tb-blue-deep); }
  .dshtb-logbar button:hover:not(.on) { color: var(--tb-ink); }
  .dshtb-logrow:hover { background: var(--tb-haze); }
  .dshtb-btn-sm:hover:not(:disabled) { border-color: var(--tb-blue); color: var(--tb-ink); }
  .dshtb-btn-sm.primary:hover:not(:disabled) { background: var(--tb-blue-deep); color: #ffffff; }
  .dshtb-btn-sm:disabled { opacity: .45; cursor: not-allowed; }

  /* Touch devices: reveal row actions and drag grips without requiring hover */
  @media (hover: none) {
    .dshtb-item .dshtb-acts,
    .dshtb-item .dshtb-grip { opacity: 1; }
  }

  /* Reduced motion accessibility */
  @media (prefers-reduced-motion: reduce) {
    .dshtb-card,
    .dshtb-cb.on,
    .dshtb-pulse { animation: none; }
    .dshtb-root * { transition-duration: 0.01ms !important; }
  }

  /* Forced Colors / High Contrast Mode */
  @media (forced-colors: active) {
    .dshtb-card,
    .dshtb-pill-wrap,
    .dshtb-mini,
    .dshtb-menu { border: 1.5px solid CanvasText; }
    .dshtb-cb.ai.on,
    .dshtb-cb.me.on { background: Highlight; border-color: Highlight; color: HighlightText; forced-color-adjust: none; }
    .dshtb-item.drop-before { border-top-color: Highlight; }
    .dshtb-item.drop-after { border-bottom-color: Highlight; }
    .dshtb-item.drop-inside { outline-color: Highlight; }
  }
}
`

// ===== 04-storage.js =====
// Browser-local preferences (isolated per client — never pollutes shared board.json)
// plus floating card / parked bar / mini-dot geometry clamping.

function storageGet(key) {
  try {
    return window.localStorage.getItem(key)
  } catch (err) {
    return null
  }
}

function storageSet(key, value) {
  try {
    if (value === null || value === undefined) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch (err) {
    /* storage unavailable */
  }
}

const isSkin = (id) => SKINS.some((skin) => skin.id === id)
const isDensity = (id) => DENSITIES.some((d) => d.id === id)

function loadSkin() {
  const raw = storageGet(SKIN_KEY)
  if (raw === null) return 'theme'
  if (isSkin(raw)) return raw
  // Migrate legacy 0.13.x skins cleanly: ticket/plain/dense -> light; theme -> theme.
  if (raw === 'ticket' || raw === 'plain' || raw === 'dense') return 'light'
  return 'theme'
}

function saveSkin(id) {
  storageSet(SKIN_KEY, isSkin(id) ? id : 'theme')
}

function loadDensity() {
  const raw = storageGet(DENSITY_KEY)
  if (isDensity(raw)) return raw
  // Preserve dense preference for users upgrading from 0.13.x.
  if (storageGet(SKIN_KEY) === 'dense') return 'compact'
  return 'comfortable'
}

function saveDensity(id) {
  storageSet(DENSITY_KEY, isDensity(id) ? id : 'comfortable')
}

/** View mode for floating panel: 'open' | 'parked' | 'hidden' (Issue #5). */
function loadViewMode() {
  const raw = storageGet(VIEW_MODE_KEY)
  if (raw === 'open' || raw === 'parked' || raw === 'hidden') return raw
  if (storageGet(LEGACY_HIDDEN_KEY) === '1' || storageGet(LEGACY_HIDDEN_KEY) === 'true') return 'hidden'
  return 'open'
}

function saveViewMode(mode) {
  const valid = mode === 'parked' || mode === 'hidden' ? mode : 'open'
  storageSet(VIEW_MODE_KEY, valid)
  if (valid === 'hidden') storageSet(LEGACY_HIDDEN_KEY, '1')
  else storageSet(LEGACY_HIDDEN_KEY, null)
}

/** Dock preference per browser: 'float' | 'sidebar'. */
function loadDockMode() {
  const raw = storageGet(DOCK_MODE_KEY)
  return raw === 'sidebar' ? 'sidebar' : 'float'
}

function saveDockMode(mode) {
  storageSet(DOCK_MODE_KEY, mode === 'sidebar' ? 'sidebar' : 'float')
}

function loadSections() {
  const state = { list: true, done: false }
  const raw = storageGet(SECTIONS_KEY)
  if (raw === null) return state
  try {
    const parsed = JSON.parse(raw)
    if (parsed !== null && typeof parsed === 'object') {
      if (typeof parsed.list === 'boolean') state.list = parsed.list
      if (typeof parsed.done === 'boolean') state.done = parsed.done
    }
  } catch (err) {
    /* keep defaults */
  }
  return state
}

function saveSections(state) {
  storageSet(SECTIONS_KEY, JSON.stringify(state))
}

function loadLogSource() {
  const raw = storageGet(LOG_SOURCE_KEY)
  return raw === 'other' || raw === 'all' ? raw : 'self'
}

function saveLogSource(value) {
  storageSet(LOG_SOURCE_KEY, value)
}

function dimension(value) {
  const size = Number(value)
  return isFinite(size) && size > 0 ? size : null
}

function loadLayout() {
  const raw = storageGet(LAYOUT_KEY)
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object') return null
    const x = Number(parsed.x)
    const y = Number(parsed.y)
    if (!isFinite(x) || !isFinite(y)) return null
    return { x, y, w: dimension(parsed.w), h: dimension(parsed.h) }
  } catch (err) {
    return null
  }
}

function layoutFromHost(value) {
  if (value === null || value === undefined || typeof value !== 'object') return null
  const x = Number(value.x)
  const y = Number(value.y)
  if (!isFinite(x) || !isFinite(y)) return null
  return { x, y, w: dimension(value.w), h: dimension(value.h) }
}

let hostSaveLayout = null

function saveLayout(layout) {
  storageSet(LAYOUT_KEY, layout === null ? null : JSON.stringify(layout))
  try {
    // Only sync geometry back to shared board.json on desktop-width viewports so
    // narrow mobile screens never overwrite the desktop parking spot.
    if (typeof hostSaveLayout === 'function' && window.innerWidth >= 768) {
      hostSaveLayout(layout)
    }
  } catch (err) {
    /* host channel unavailable */
  }
}

function loadMiniPos() {
  const raw = storageGet(MINI_POS_KEY)
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed !== null && typeof parsed === 'object' && isFinite(Number(parsed.x)) && isFinite(Number(parsed.y))) {
      return { x: Number(parsed.x), y: Number(parsed.y) }
    }
  } catch (err) {
    /* default corner */
  }
  return null
}

function saveMiniPos(pos) {
  storageSet(MINI_POS_KEY, pos === null ? null : JSON.stringify(pos))
}

function clampLayout(layout) {
  const maxW = Math.max(MIN_W, window.innerWidth - 16)
  const maxH = Math.max(MIN_H, window.innerHeight - 16)
  const w = layout.w === null ? null : Math.min(Math.max(layout.w, MIN_W), maxW)
  const h = layout.h === null ? null : Math.min(Math.max(layout.h, MIN_H), maxH)
  const boxW = w === null ? Math.min(DEFAULT_W, Math.max(0, window.innerWidth - 16)) : w
  const boxH = h === null ? Math.min(720, Math.max(0, window.innerHeight * 0.82)) : h
  const x = Math.min(Math.max(layout.x, 8), Math.max(8, window.innerWidth - boxW - 8))
  const y = Math.min(Math.max(layout.y, 8), Math.max(8, window.innerHeight - boxH - 8))
  return { x, y, w, h }
}

function clampParked(layout, rect) {
  const boxW = Math.min(rect.width, Math.max(0, window.innerWidth - 16))
  const boxH = Math.min(rect.height, Math.max(0, window.innerHeight - 16))
  const x = Math.min(Math.max(layout.x, 8), Math.max(8, window.innerWidth - boxW - 8))
  const y = Math.min(Math.max(layout.y, 8), Math.max(8, window.innerHeight - boxH - 8))
  return { x, y, w: layout.w, h: layout.h }
}

function clampMini(pos) {
  const x = Math.min(Math.max(pos.x, 8), Math.max(8, window.innerWidth - MINI_SIZE - 8))
  const y = Math.min(Math.max(pos.y, 8), Math.max(8, window.innerHeight - MINI_SIZE - 8))
  return { x, y }
}

function sameLayout(a, b) {
  if (a === b) return true
  if (a === null || b === null) return false
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
}

function pillBox(element) {
  if (element !== null && element !== undefined && typeof element.getBoundingClientRect === 'function') {
    const rect = element.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) return { width: rect.width, height: rect.height }
  }
  return { width: Math.min(DEFAULT_W, window.innerWidth - 16), height: PILL_H }
}

function initialGeometry() {
  const stored = loadLayout()
  return { preferred: stored, clamped: stored === null ? null : clampLayout(stored) }
}

// ===== 05-transport.js =====
// HTTP transport, SSE live push subscription, clipboard/file helpers, and log utilities.

function failureText(status) {
  if (status === 401) {
    return 'HTTP 401 —— 浏览器没有 DSH 会话凭据。请用 `dsh web` 打印的那条带 token 的地址重开页面'
  }
  return 'HTTP ' + status
}

async function request(method, body) {
  const response =
    body === undefined
      ? await fetch(ROUTE, { headers: { accept: 'application/json' }, cache: 'no-store' })
      : await fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify(body),
        })
  if (!response.ok) throw new Error(failureText(response.status))
  return response.json()
}

const transport = {
  snapshot: () => request('GET'),
  call: (method, args) => request('POST', Object.assign({ action: method }, args)),
  logs: (since) =>
    fetch(ROUTE + '?logs=1&since=' + encodeURIComponent(String(since)), {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    }).then((response) => {
      if (!response.ok) throw new Error(failureText(response.status))
      return response.json()
    }),
}

function describe(failure) {
  if (failure === null || failure === undefined) return 'unknown error'
  if (typeof failure === 'string') return failure
  if (typeof failure.message === 'string') return failure.message
  return String(failure)
}

function imageUrl(attachmentId) {
  return ROUTE.replace(/\/api$/, '/image') + '?id=' + encodeURIComponent(String(attachmentId))
}

function formatLocalDatetime(ms) {
  const d = new Date(ms)
  const pad = (n) => String(n).padStart(2, '0')
  return (
    d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  )
}

function logClock(ts) {
  if (typeof ts !== 'number' || !isFinite(ts)) return '--:--:--'
  const date = new Date(ts)
  const pad = (n, width) => String(n).padStart(width === undefined ? 2 : width, '0')
  return (
    pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds()) +
    '.' + pad(date.getMilliseconds(), 3)
  )
}

function logHaystack(line) {
  return (String(line.detail) + ' ' + String(line.logger) + ' ' + String(line.source)).toLowerCase()
}

function logSourceOf(line) {
  return line.source === 'dsh-todo-board' ? 'self' : 'other'
}

function logAsText(info) {
  const lines = info === undefined || info === null ? [] : info.render
  const head = [
    '# dsh-todo-board 日志',
    '# 导出时间：' + new Date().toISOString(),
    '# 面板构建：v' + BUILD,
    '# 记录数：' + (Array.isArray(lines) ? lines.length : 0),
    '# 说明：本文件可能包含本机路径与其他插件的错误上下文，贴出去前请自行确认。',
    '',
  ]
  const body = (Array.isArray(lines) ? lines : []).map(
    (line) =>
      logClock(line.ts) + ' ' + String(line.level).toUpperCase().padEnd(5) +
      ' [' + (line.source || line.logger || '?') + '] ' + line.detail,
  )
  return head.concat(body).join('\n')
}

function downloadText(filename, text) {
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
    return true
  } catch (err) {
    return false
  }
}

function copyText(text) {
  try {
    if (navigator.clipboard !== undefined && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => false,
      )
    }
  } catch (err) {
    /* fallback below */
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return Promise.resolve(ok)
  } catch (err) {
    return Promise.resolve(false)
  }
}

function imageMediaType(file) {
  if (typeof file.type === 'string' && file.type !== '') return file.type
  const name = typeof file.name === 'string' ? file.name : ''
  const dot = name.lastIndexOf('.')
  if (dot < 0) return ''
  return MEDIA_TYPE_BY_EXTENSION[name.slice(dot + 1).toLowerCase()] || ''
}

function isImageFile(file) {
  if (file === null || file === undefined) return false
  if (typeof file.type === 'string' && file.type.indexOf('image/') === 0) return true
  return typeof file.type === 'string' && file.type === '' && imageMediaType(file) !== ''
}

function clipboardImages(clipboard) {
  if (clipboard === null || clipboard === undefined) return []
  const out = []
  const files = clipboard.files
  if (files !== undefined && files !== null && files.length > 0) {
    for (const file of Array.from(files)) if (isImageFile(file)) out.push(file)
    if (out.length > 0) return out
  }
  const items = clipboard.items
  if (items === undefined || items === null) return out
  for (const item of Array.from(items)) {
    if (item.kind !== 'file') continue
    const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null
    if (isImageFile(file)) out.push(file)
  }
  return out
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取失败：' + (file.name || '剪贴板图片')))
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const comma = result.indexOf(',')
      if (comma < 0) {
        reject(new Error('无法编码：' + (file.name || '剪贴板图片')))
        return
      }
      resolve({
        data: result.slice(comma + 1),
        mediaType: imageMediaType(file),
        name: file.name || 'clipboard.png',
      })
    }
    reader.readAsDataURL(file)
  })
}

// ===== 06-components-chrome.js =====
// Floating chrome components: MiniDot (Issue #5), ParkedPill, UndoToast, Lightbox.

function MiniDot(props) {
  const {
    openCount,
    awaitingVerify,
    nextTitle,
    skin,
    density,
    pos,
    onDragMove,
    onDragEnd,
    onRestore,
  } = props

  const dragRef = React.useRef(null)

  function onPointerDown(e) {
    if (e.button !== 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    dragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    }
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch (err) {
        /* ignore in synthetic environments */
      }
    }
  }

  function onPointerMove(e) {
    const d = dragRef.current
    if (d === null || !d.active || d.pointerId !== e.pointerId) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved) {
      if (Math.abs(dx) < PARK_SLOP && Math.abs(dy) < PARK_SLOP) return
      d.moved = true
    }
    onDragMove(clampMini({ x: d.originX + dx, y: d.originY + dy }))
  }

  function onPointerUp(e) {
    const d = dragRef.current
    if (d === null || !d.active) return
    d.active = false
    if (d.moved) {
      onDragEnd()
    }
  }

  function onClick() {
    const d = dragRef.current
    if (d !== null && d.moved) {
      d.moved = false
      return
    }
    onRestore()
  }

  const rootStyle =
    pos === null
      ? {
          left: 'auto',
          top: 'auto',
          right: '16px',
          bottom: '20px',
          width: 'auto',
          height: 'auto',
          maxWidth: 'none',
          maxHeight: 'none',
        }
      : {
          left: pos.x + 'px',
          top: pos.y + 'px',
          right: 'auto',
          bottom: 'auto',
          width: 'auto',
          height: 'auto',
          maxWidth: 'none',
          maxHeight: 'none',
        }

  const titleText =
    'TODO 板（已隐藏）· 点击展开 · 拖动贴边\n' +
    '未验收 ' + openCount + (awaitingVerify > 0 ? ' · 待验 ' + awaitingVerify : '') +
    (nextTitle ? '\n下一条：' + nextTitle : '')

  return h(
    'div',
    {
      className: 'dshtb-root',
      'data-dshtb-skin': skin,
      'data-dshtb-density': density,
      style: rootStyle,
    },
    h(
      'button',
      {
        type: 'button',
        className: 'dshtb-mini',
        title: titleText,
        'aria-label': '展开 TODO 板（未验收 ' + openCount + ' 条）',
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: onPointerUp,
        onClick,
      },
      Icons.logo(18),
      openCount > 0
        ? h(
            'span',
            { className: 'dshtb-mini-badge' + (awaitingVerify > 0 ? ' warn' : '') },
            openCount > 99 ? '99+' : String(openCount),
          )
        : null,
    ),
  )
}

function ParkedPill(props) {
  const {
    skin,
    density,
    layout,
    pillRef,
    openCount,
    awaitingVerify,
    nextTitle,
    emptyText,
    storagePath,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onClick,
    onHideToMini,
  } = props

  const rootStyle =
    layout === null
      ? { width: 'auto', height: 'auto', maxWidth: 'none', maxHeight: 'none' }
      : {
          left: layout.x + 'px',
          top: layout.y + 'px',
          right: 'auto',
          width: 'auto',
          height: 'auto',
          maxWidth: 'none',
          maxHeight: 'none',
        }

  return h(
    'div',
    {
      className: 'dshtb-root',
      'data-dshtb-skin': skin,
      'data-dshtb-density': density,
      style: rootStyle,
    },
    h(
      'div',
      { className: 'dshtb-pill-wrap', ref: pillRef },
      h(
        'button',
        {
          type: 'button',
          className: 'dshtb-pill',
          title:
            'TODO 板 · 点击展开 · 拖动移动' +
            (nextTitle ? '：' + nextTitle : '（' + emptyText + '）') +
            (storagePath ? '\n存储：' + storagePath : ''),
          onPointerDown,
          onPointerMove,
          onPointerUp,
          onPointerCancel: onPointerUp,
          onClick,
        },
        h('span', { className: 'lbl' }, 'TODO'),
        h('span', { className: 'dshtb-badge' + (awaitingVerify > 0 ? ' warn' : '') }, String(openCount)),
        h('span', { className: 'next' }, nextTitle ? '下一条 · ' + nextTitle : emptyText),
        awaitingVerify > 0 ? h('span', { className: 'dshtb-badge warn' }, '待验 ' + awaitingVerify) : null,
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'dshtb-toolbtn dshtb-hide',
          title: '隐藏为角落小圆点',
          'aria-label': '隐藏为角落小圆点',
          onClick: onHideToMini,
        },
        Icons.miniDot(13),
      ),
    ),
  )
}

function UndoToast(props) {
  const { toast, onUndo, onDismiss } = props
  if (toast === null) return null
  return h(
    'div',
    { className: 'dshtb-toast', role: 'status', 'aria-live': 'polite' },
    h('span', null, toast.label),
    h(
      'div',
      { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } },
      toast.undoId
        ? h(
            'button',
            { type: 'button', onClick: () => onUndo(toast.undoId) },
            Icons.undo(12),
            '撤销',
          )
        : null,
      h(
        'button',
        {
          type: 'button',
          style: { background: 'transparent', color: 'inherit', padding: '2px 4px' },
          'aria-label': '关闭提示',
          onClick: onDismiss,
        },
        Icons.close(11),
      ),
    ),
  )
}

function Lightbox(props) {
  const { image, onClose } = props
  React.useEffect(() => {
    if (image === null) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [image, onClose])

  if (image === null) return null
  return h(
    'div',
    {
      className: 'dshtb-light',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '图片预览',
      onClick: onClose,
    },
    h('img', {
      src: imageUrl(image.attachmentId),
      alt: image.name || '附图',
      onClick: (e) => e.stopPropagation(),
    }),
    h(
      'div',
      { className: 'dshtb-lightcap' },
      (image.name || '附图') + ' · ' + image.width + '×' + image.height + ' · 点空白处或按 Esc 关闭',
    ),
  )
}

// ===== 07-components-composer.js =====
// Compact quick-add composer: single row by default, expandable options tray for
// mode / quick-schedule / directory / initial note, plus Ctrl+V screenshot paste.

function Composer(props) {
  const { cwd, busy, onCreate, onError } = props
  const [draft, setDraft] = React.useState('')
  const [mode, setMode] = React.useState('remind')
  const [when, setWhen] = React.useState('')
  const [dirInput, setDirInput] = React.useState('')
  const [noteInput, setNoteInput] = React.useState('')
  const [pending, setPending] = React.useState([])
  const [optsOpen, setOptsOpen] = React.useState(false)
  const [pasting, setPasting] = React.useState(false)
  const inputRef = React.useRef(null)

  React.useEffect(() => {
    const el = inputRef.current
    if (el === null) return
    el.style.height = 'auto'
    el.style.height = Math.min(Math.max(el.scrollHeight, 36), 132) + 'px'
  }, [draft])

  const hasCustomOpts =
    mode !== 'remind' || when !== '' || dirInput.trim() !== '' || noteInput.trim() !== ''

  function submit() {
    const title = draft.trim()
    if (title === '' || busy || pasting) return
    const payload = {
      title,
      mode,
      dir: dirInput.trim() !== '' ? dirInput.trim() : cwd,
      schedule: when,
      note: noteInput,
      images: pending,
    }
    setDraft('')
    setWhen('')
    setNoteInput('')
    setPending([])
    onCreate(payload)
  }

  function handlePaste(event) {
    const files = clipboardImages(event.clipboardData)
    if (files.length === 0) return
    event.preventDefault()
    if (pending.length >= MAX_IMAGES) {
      onError('一条待办最多带 ' + MAX_IMAGES + ' 张图片，先移除一张再粘贴')
      return
    }
    const room = MAX_IMAGES - pending.length
    const wanted = files.slice(0, room)
    setPasting(true)
    Promise.all(wanted.map(readImageFile)).then(
      (encoded) => {
        setPending((current) => current.concat(encoded).slice(0, MAX_IMAGES))
        onError(
          files.length > room
            ? '只粘贴了前 ' + room + ' 张（上限 ' + MAX_IMAGES + ' 张），其余已忽略'
            : '',
        )
        setPasting(false)
      },
      (failure) => {
        onError(describe(failure))
        setPasting(false)
      },
    )
  }

  return h(
    'div',
    { className: 'dshtb-composer' },
    h(
      'div',
      { className: 'dshtb-add-row' },
      h('textarea', {
        ref: inputRef,
        className: 'dshtb-add-input',
        rows: 1,
        'aria-label': '新增待办',
        placeholder: '新增待办…（Enter 添加，Ctrl+V 贴图）',
        value: draft,
        onChange: (e) => setDraft(e.target.value),
        onPaste: handlePaste,
        onKeyDown: (e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
        },
      }),
      h(
        'button',
        {
          type: 'button',
          className: 'dshtb-opt-toggle' + (optsOpen ? ' on' : ''),
          'aria-expanded': optsOpen ? 'true' : 'false',
          'aria-label': optsOpen ? '收起更多选项' : '展开执行模式、定时、目录与备注选项',
          title: '设置执行模式 / 定时 / 目录 / 备注',
          onClick: () => setOptsOpen((v) => !v),
        },
        Icons.sliders(14),
        hasCustomOpts && !optsOpen ? h('span', { className: 'dshtb-opt-badge' }) : null,
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'dshtb-add-submit',
          'aria-label': '添加待办',
          title: '添加（Enter）',
          disabled: busy || pasting || draft.trim() === '',
          onClick: submit,
        },
        Icons.plus(15),
      ),
    ),
    !optsOpen && hasCustomOpts
      ? h(
          'div',
          { className: 'dshtb-composer-summary' },
          mode !== 'remind' ? h('span', { className: 'dshtb-pill-tag' }, MODE_SHORT[mode]) : null,
          when !== ''
            ? h('span', { className: 'dshtb-pill-tag' }, Icons.clock(11), when.slice(5).replace('T', ' '))
            : null,
          dirInput.trim() !== ''
            ? h('span', { className: 'dshtb-pill-tag' }, '目录 ' + dirInput.trim().split(/[\\/]/).filter(Boolean).pop())
            : null,
          noteInput.trim() !== '' ? h('span', { className: 'dshtb-pill-tag' }, Icons.note(11), '已填备注') : null,
        )
      : null,
    pending.length > 0
      ? h(
          'div',
          { className: 'dshtb-attach' },
          h('div', { className: 'dshtb-hint' }, '已附 ' + pending.length + ' / ' + MAX_IMAGES + ' 张 · 点缩略图移除'),
          h(
            'div',
            { className: 'dshtb-thumbs' },
            pending.map((image, at) =>
              h(
                'button',
                {
                  type: 'button',
                  key: 'p' + at,
                  className: 'dshtb-thumb',
                  title: (image.name || '图片') + '（点击移除）',
                  onClick: () => setPending((current) => current.filter((_, i) => i !== at)),
                },
                h('img', { src: 'data:' + image.mediaType + ';base64,' + image.data, alt: image.name || '' }),
                h('span', { className: 'x' }, '×'),
              ),
            ),
          ),
        )
      : null,
    optsOpen
      ? h(
          'div',
          { className: 'dshtb-composer-opts' },
          h(
            'div',
            { className: 'dshtb-opt-line' },
            h('span', { className: 'dshtb-opt-lbl' }, '模式'),
            h(
              'div',
              { className: 'dshtb-modes', role: 'group', 'aria-label': '执行模式' },
              MODES.map((id) =>
                h(
                  'button',
                  {
                    type: 'button',
                    key: id,
                    className: mode === id ? 'on' : '',
                    title: MODE_LABEL[id] + '：' + MODE_HINT[id],
                    'aria-pressed': mode === id ? 'true' : 'false',
                    onClick: () => setMode(id),
                  },
                  MODE_SHORT[id],
                ),
              ),
            ),
          ),
          h('div', { className: 'dshtb-hint' }, MODE_HINT[mode]),
          h(
            'div',
            { className: 'dshtb-opt-line' },
            h('span', { className: 'dshtb-opt-lbl' }, '定时'),
            h(
              'div',
              { className: 'dshtb-quick-times' },
              QUICK_SCHEDULES.map((preset) =>
                h(
                  'button',
                  {
                    type: 'button',
                    key: preset.id,
                    className: 'dshtb-qbtn',
                    onClick: () => setWhen(formatLocalDatetime(preset.compute())),
                  },
                  preset.label,
                ),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dshtb-opt-line' },
            h('span', { className: 'dshtb-opt-lbl' }, ''),
            h('input', {
              type: 'datetime-local',
              className: 'dshtb-field-input',
              'aria-label': '自定义定时执行时间',
              title: '到点后才执行（留空 = 不定时）',
              value: when,
              onChange: (e) => setWhen(e.target.value),
            }),
            when !== ''
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dshtb-ic',
                    title: '取消定时',
                    'aria-label': '取消定时',
                    onClick: () => setWhen(''),
                  },
                  Icons.close(11),
                )
              : null,
          ),
          h(
            'div',
            { className: 'dshtb-opt-line' },
            h('span', { className: 'dshtb-opt-lbl' }, '目录'),
            h('input', {
              type: 'text',
              className: 'dshtb-field-input',
              'aria-label': '归属目录',
              placeholder: cwd === '' ? '留空 = 当前会话的工作目录' : '留空 = ' + cwd,
              title: '决定这条待办归属的工作目录（新建会话时也作为 cwd）',
              value: dirInput,
              onChange: (e) => setDirInput(e.target.value),
            }),
          ),
          h('textarea', {
            className: 'dshtb-note-input',
            rows: 2,
            'aria-label': '待办备注',
            placeholder: '备注（可选）：写给模型的验收标准或前置上下文…',
            value: noteInput,
            onChange: (e) => setNoteInput(e.target.value),
          }),
        )
      : null,
  )
}

// ===== 08-components-row.js =====
// Refined TodoRow component:
// - De-duplicated directory badge
// - Clear AI-done -> "✓ 验收" verification CTA (retains dual-check contract)
// - 3-zone drag-and-drop indicators (before / inside / after)
// - Accessible overflow menu with Move Up / Move Down / Unnest / Move to Current Session
// - Inline title/note/schedule editing + Ctrl+V append images on existing rows

function TodoRow(props) {
  const {
    todo,
    completed,
    depth,
    showDirBadge,
    currentId,
    isFirst,
    isLast,
    hasParent,
    dragId,
    dropTarget,
    menuOpen,
    onToggleMenu,
    onCloseMenu,
    onPatch,
    onRun,
    onRemove,
    onMoveStep,
    onOpenSession,
    onViewImage,
    onDragStart,
    onDragOverZone,
    onDropZone,
    onDragEnd,
    onAppendImages,
    busy,
  } = props

  const [editingTitle, setEditingTitle] = React.useState(false)
  const [titleDraft, setTitleDraft] = React.useState('')
  const [editingNote, setEditingNote] = React.useState(false)
  const [noteDraft, setNoteDraft] = React.useState('')
  const [editingWhen, setEditingWhen] = React.useState(false)
  const [whenDraft, setWhenDraft] = React.useState('')
  const editRef = React.useRef(null)
  const menuRef = React.useRef(null)

  React.useEffect(() => {
    if (!menuOpen) return
    const onDocDown = (e) => {
      if (menuRef.current !== null && !menuRef.current.contains(e.target)) {
        onCloseMenu()
      }
    }
    const onDocKey = (e) => {
      if (e.key === 'Escape') onCloseMenu()
    }
    document.addEventListener('pointerdown', onDocDown)
    document.addEventListener('keydown', onDocKey)
    return () => {
      document.removeEventListener('pointerdown', onDocDown)
      document.removeEventListener('keydown', onDocKey)
    }
  }, [menuOpen, onCloseMenu])

  React.useEffect(() => {
    const el = editRef.current
    if (!editingTitle || el === null) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 200) + 'px'
  }, [editingTitle, titleDraft])

  const finished = completed === true
  const state =
    typeof todo.state === 'string' ? todo.state : todo.dispatchedAt > 0 ? 'dispatched' : 'pending'
  const runnable = state === 'pending'
  const awaiting = todo.aiDone && !todo.verified
  const noteText = typeof todo.note === 'string' ? todo.note : ''
  const images = Array.isArray(todo.images) ? todo.images : []
  const nest = typeof depth === 'number' && depth > 0 ? Math.min(depth, 4) : 0

  const isDropSelf = dropTarget !== null && dropTarget.id === todo.id && dragId !== '' && dragId !== todo.id
  const dropZone = isDropSelf ? dropTarget.zone : ''

  let cls = 'dshtb-item'
  if (todo.verified) cls += ' done'
  else if (awaiting) cls += ' awaiting'
  if (dragId === todo.id) cls += ' dragging'
  if (dropZone === 'before') cls += ' drop-before'
  else if (dropZone === 'after') cls += ' drop-after'
  else if (dropZone === 'inside') cls += ' drop-inside'
  if (menuOpen) cls += ' menu-open'

  function startEditTitle() {
    setTitleDraft(todo.title)
    setEditingTitle(true)
    onCloseMenu()
  }

  function saveEditTitle() {
    const next = titleDraft.trim()
    setEditingTitle(false)
    if (next !== '' && next !== todo.title) onPatch(todo.id, { title: next })
  }

  function startEditNote() {
    setNoteDraft(noteText)
    setEditingNote(true)
    onCloseMenu()
  }

  function saveEditNote() {
    const next = noteDraft
    setEditingNote(false)
    if (next !== noteText) onPatch(todo.id, { note: next })
  }

  function startEditWhen() {
    setWhenDraft(todo.schedule || '')
    setEditingWhen(true)
    onCloseMenu()
  }

  function saveEditWhen(val) {
    const next = typeof val === 'string' ? val : whenDraft
    setEditingWhen(false)
    onPatch(todo.id, { schedule: next })
  }

  function handlePasteAppend(e) {
    const files = clipboardImages(e.clipboardData)
    if (files.length === 0) return
    e.preventDefault()
    onAppendImages(todo, files)
  }

  function cycleMode() {
    const next = MODES[(MODES.indexOf(todo.mode) + 1) % MODES.length]
    onPatch(todo.id, { mode: next })
  }

  const dropLabel =
    dropZone === 'before'
      ? '移到此行前'
      : dropZone === 'after'
        ? '移到此行后'
        : dropZone === 'inside'
          ? '设为子待办'
          : ''

  // Build compact high-signal metadata chips
  const meta = []
  meta.push(
    h(
      'button',
      {
        type: 'button',
        key: 'mode',
        className: 'dshtb-chip',
        title: '点击切换执行模式（当前：' + MODE_LABEL[todo.mode] + '）',
        onClick: cycleMode,
      },
      MODE_SHORT[todo.mode],
    ),
  )

  if (state === 'lost') {
    const attempts =
      typeof todo.lostAttempts === 'number' && todo.lostAttempts > 1
        ? '（已退避重试 ' + todo.lostAttempts + ' 次）'
        : ''
    const lost = LOST_CHIP[todo.lostKind] || LOST_CHIP['no-session']
    meta.push(
      h(
        'span',
        {
          key: 'state',
          className: 'dshtb-chip bad',
          title: (todo.lostReason || '目标会话已不存在') + attempts + '\n' + lost.hint,
        },
        lost.label,
      ),
    )
  } else if (!todo.verified) {
    const chip = STATE_CHIP[state] || STATE_CHIP.pending
    const hint =
      state === 'dispatched' && todo.targetAlive === false
        ? chip.hint + '\n目标会话已关闭，不会自动重试；可在菜单里「重置派发」或改模式重跑。'
        : chip.hint
    meta.push(
      h(
        'span',
        { key: 'state', className: 'dshtb-chip ' + chip.cls, title: hint },
        state === 'running' ? h('span', { className: 'dshtb-pulse' }) : null,
        chip.label,
      ),
    )
  }

  if (todo.schedule) {
    const due = typeof todo.dueAt === 'number' && todo.dueAt > 0 && todo.dueAt <= Date.now()
    meta.push(
      h(
        'button',
        {
          type: 'button',
          key: 'when',
          className: 'dshtb-chip' + (due ? ' due' : ''),
          title: (due ? '已到时间：' : '定时执行：') + todo.schedule + '\n点击修改时间',
          onClick: startEditWhen,
        },
        Icons.clock(11),
        todo.schedule.slice(5).replace('T', ' '),
      ),
    )
  }

  if (showDirBadge && (todo.dirLabel || todo.dirPath)) {
    meta.push(
      h(
        'span',
        { key: 'dir', className: 'dshtb-chip dir', title: '工作目录：' + (todo.dirPath || todo.dir) },
        todo.dirLabel || '(未指定)',
      ),
    )
  }

  if (todo.runSessionId && todo.runSessionId !== currentId && typeof onOpenSession === 'function') {
    meta.push(
      h(
        'button',
        {
          type: 'button',
          key: 'sess',
          className: 'dshtb-chip sess',
          title: '点击跳转到执行会话 ' + todo.runSessionId,
          onClick: () => onOpenSession(todo.runSessionId),
        },
        Icons.jump(10),
        '会话 ' + todo.runSessionId.slice(-6),
      ),
    )
  }

  const dragProps = finished
    ? {}
    : {
        onDragStart: (e) => {
          onDragStart(todo.id)
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', todo.id)
          }
        },
        onDragOver: (e) => {
          e.preventDefault()
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
          if (dragId === '' || dragId === todo.id) return
          const rect = e.currentTarget.getBoundingClientRect()
          const rel = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
          const zone = rel < 0.28 ? 'before' : rel > 0.72 ? 'after' : 'inside'
          onDragOverZone(todo.id, zone)
        },
        onDrop: (e) => {
          e.preventDefault()
          if (dragId === '' || dragId === todo.id) return
          const rect = e.currentTarget.getBoundingClientRect()
          const rel = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
          const zone = rel < 0.28 ? 'before' : rel > 0.72 ? 'after' : 'inside'
          onDropZone(todo.id, zone)
        },
        onDragEnd,
      }

  return h(
    'div',
    Object.assign(
      {
        className: cls,
        'data-dshtb-nest': String(nest),
        'data-dshtb-id': todo.id,
        draggable: finished ? false : !editingTitle && !editingNote && !editingWhen,
      },
      dragProps,
    ),
    dropLabel !== '' ? h('span', { className: 'dshtb-drop-tag' }, dropLabel) : null,
    finished
      ? null
      : h(
          'span',
          { className: 'dshtb-grip', title: '拖动排序（拖至行中间可设为子待办）' },
          Icons.grip(12),
        ),
    h(
      'div',
      { className: 'dshtb-checks' },
      todo.verified
        ? h(
            'button',
            {
              type: 'button',
              className: 'dshtb-cb me on',
              'aria-label': '取消验收并重新打开',
              'aria-pressed': 'true',
              title: '已验收 — 点击撤销并重新打开',
              onClick: () => onPatch(todo.id, { verified: false }),
            },
            Icons.check(11),
          )
        : [
            h(
              'button',
              {
                type: 'button',
                key: 'ai',
                className: 'dshtb-cb ai' + (todo.aiDone ? ' on' : ''),
                'aria-label': todo.aiDone ? '撤销 AI 已完成' : '标记 AI 已完成',
                'aria-pressed': todo.aiDone ? 'true' : 'false',
                title: todo.aiDone ? 'AI 已完成（左勾）— 点击撤销' : 'AI 已完成（左勾，可手动切换）',
                onClick: () => onPatch(todo.id, { aiDone: !todo.aiDone }),
              },
              todo.aiDone ? Icons.check(11) : null,
            ),
            h(
              'button',
              {
                type: 'button',
                key: 'me',
                className: 'dshtb-cb me',
                'aria-label': '标记用户已验收',
                'aria-pressed': 'false',
                title: '用户验收（圆勾，勾选后移入已完成）',
                onClick: () => onPatch(todo.id, { verified: true }),
              },
              null,
            ),
          ],
    ),
    h(
      'div',
      { className: 'dshtb-body' },
      editingTitle
        ? h(
            'div',
            null,
            h('textarea', {
              ref: editRef,
              className: 'dshtb-edit',
              autoFocus: true,
              rows: 2,
              'aria-label': '编辑待办标题',
              value: titleDraft,
              onChange: (e) => setTitleDraft(e.target.value),
              onPaste: handlePasteAppend,
              onBlur: saveEditTitle,
              onKeyDown: (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  saveEditTitle()
                }
                if (e.key === 'Escape') setEditingTitle(false)
              },
            }),
          )
        : h(
            'div',
            { className: 'dshtb-title-line' },
            h(
              'div',
              { className: 'dshtb-t', title: '双击编辑标题', onDoubleClick: startEditTitle },
              todo.title,
            ),
            awaiting
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dshtb-verify-cta',
                    title: '确认 AI 工作无误，验收归档',
                    onClick: () => onPatch(todo.id, { verified: true }),
                  },
                  Icons.check(11),
                  '验收',
                )
              : null,
          ),
      editingNote
        ? h(
            'div',
            null,
            h('textarea', {
              className: 'dshtb-notearea',
              autoFocus: true,
              rows: 3,
              'aria-label': '编辑备注',
              placeholder: '写给执行会话的上下文或验收标准（支持 Ctrl+V 追加截图）…',
              value: noteDraft,
              onChange: (e) => setNoteDraft(e.target.value),
              onPaste: handlePasteAppend,
              onKeyDown: (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  saveEditNote()
                }
                if (e.key === 'Escape') setEditingNote(false)
              },
            }),
            h(
              'div',
              { className: 'dshtb-edit-actions' },
              h(
                'button',
                { type: 'button', className: 'dshtb-btn-sm primary', onClick: saveEditNote },
                '保存备注',
              ),
              h(
                'button',
                { type: 'button', className: 'dshtb-btn-sm', onClick: () => setEditingNote(false) },
                '取消',
              ),
              h('span', { className: 'dshtb-hint' }, 'Ctrl+V 可直接追加图片'),
            ),
          )
        : noteText !== ''
          ? h(
              'div',
              { className: 'dshtb-note', title: '点击编辑备注\n\n' + noteText, onClick: startEditNote },
              noteText,
            )
          : null,
      editingWhen
        ? h(
            'div',
            { className: 'dshtb-whenpop' },
            h(
              'div',
              { className: 'dshtb-quick-times' },
              QUICK_SCHEDULES.map((preset) =>
                h(
                  'button',
                  {
                    type: 'button',
                    key: preset.id,
                    className: 'dshtb-qbtn',
                    onClick: () => saveEditWhen(formatLocalDatetime(preset.compute())),
                  },
                  preset.label,
                ),
              ),
            ),
            h(
              'div',
              { className: 'dshtb-opt-line' },
              h('input', {
                type: 'datetime-local',
                className: 'dshtb-field-input',
                autoFocus: true,
                'aria-label': '编辑定时时间',
                value: whenDraft,
                onChange: (e) => setWhenDraft(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    saveEditWhen()
                  }
                  if (e.key === 'Escape') setEditingWhen(false)
                },
              }),
              h(
                'button',
                { type: 'button', className: 'dshtb-btn-sm primary', onClick: () => saveEditWhen() },
                '确定',
              ),
              todo.schedule
                ? h(
                    'button',
                    { type: 'button', className: 'dshtb-btn-sm', onClick: () => saveEditWhen('') },
                    '清除',
                  )
                : null,
              h(
                'button',
                { type: 'button', className: 'dshtb-btn-sm', onClick: () => setEditingWhen(false) },
                '取消',
              ),
            ),
          )
        : null,
      images.length > 0
        ? h(
            'div',
            { className: 'dshtb-imgs' },
            images.map((image, at) =>
              h(
                'span',
                { className: 'dshtb-imgwrap', key: image.attachmentId || 'i' + at },
                h('img', {
                  className: 'dshtb-img',
                  src: imageUrl(image.attachmentId),
                  alt: image.name || '附图',
                  title: (image.name || '附图') + ' · ' + image.width + '×' + image.height + '（点击放大）',
                  onClick: () => onViewImage(image),
                }),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dshtb-imgx',
                    'aria-label': '移除图片',
                    title: '移除这张图片',
                    onClick: () => onPatch(todo.id, { removeAttachmentId: image.attachmentId }),
                  },
                  Icons.close(9),
                ),
              ),
            ),
          )
        : null,
      h('div', { className: 'dshtb-meta' }, meta),
    ),
    h(
      'div',
      { className: 'dshtb-acts', ref: menuRef },
      !finished && runnable
        ? h(
            'button',
            {
              type: 'button',
              className: 'dshtb-ic',
              'aria-label': '立即派发执行',
              title: '立即派发到当前会话',
              disabled: busy,
              onClick: () => onRun(todo.id),
            },
            Icons.play(12),
          )
        : null,
      h(
        'button',
        {
          type: 'button',
          className: 'dshtb-ic',
          'aria-label': '更多操作',
          'aria-expanded': menuOpen ? 'true' : 'false',
          title: '更多操作',
          onClick: () => onToggleMenu(todo.id),
        },
        Icons.more(14),
      ),
      menuOpen
        ? h(
            'div',
            { className: 'dshtb-menu', role: 'menu' },
            h('button', { type: 'button', role: 'menuitem', onClick: startEditTitle }, Icons.edit(12), '编辑标题'),
            h(
              'button',
              { type: 'button', role: 'menuitem', onClick: startEditNote },
              Icons.note(12),
              noteText === '' ? '添加备注 / 补图' : '编辑备注 / 补图',
            ),
            h(
              'button',
              { type: 'button', role: 'menuitem', onClick: startEditWhen },
              Icons.clock(12),
              todo.schedule ? '修改定时' : '设置定时',
            ),
            !finished ? h('div', { className: 'dshtb-menu-sep' }) : null,
            !finished && !isFirst
              ? h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    onClick: () => {
                      onCloseMenu()
                      onMoveStep(todo.id, -1)
                    },
                  },
                  Icons.arrowUp(12),
                  '上移一位',
                )
              : null,
            !finished && !isLast
              ? h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    onClick: () => {
                      onCloseMenu()
                      onMoveStep(todo.id, 1)
                    },
                  },
                  Icons.arrowDown(12),
                  '下移一位',
                )
              : null,
            !finished && hasParent
              ? h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    onClick: () => {
                      onCloseMenu()
                      onPatch(todo.id, {
                        runIn: { kind: 'session', id: currentId || todo.sourceSessionId || '' },
                      })
                    },
                  },
                  Icons.outdent(12),
                  '取消嵌套（移回顶层）',
                )
              : null,
            !finished && currentId && todo.ownerSessionId !== currentId
              ? h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    onClick: () => {
                      onCloseMenu()
                      onPatch(todo.id, { runIn: { kind: 'session', id: currentId } })
                    },
                  },
                  Icons.jump(12),
                  '移入当前会话',
                )
              : null,
            !finished && (state === 'dispatched' || state === 'lost')
              ? h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    onClick: () => {
                      onCloseMenu()
                      onPatch(todo.id, { redispatch: true })
                    },
                  },
                  Icons.play(12),
                  '重置状态以便重跑',
                )
              : null,
            h('div', { className: 'dshtb-menu-sep' }),
            h(
              'button',
              {
                type: 'button',
                role: 'menuitem',
                className: 'danger',
                onClick: () => {
                  onCloseMenu()
                  onRemove(todo)
                },
              },
              Icons.trash(12),
              '删除待办',
            ),
          )
        : null,
    ),
  )
}

// ===== 09-components-views.js =====
// Settings view and Developer Log view rendered in-place inside the panel.

function SettingsView(props) {
  const {
    savedSettings,
    skin,
    density,
    dockMode,
    sidebarAvailable,
    busy,
    onChangeSkin,
    onChangeDensity,
    onChangeDockMode,
    onSaveHostSettings,
  } = props

  const [draft, setDraft] = React.useState(() => ({
    autoContinue: savedSettings.autoContinue !== false,
    handoffSummary: savedSettings.handoffSummary !== false,
    nudge: savedSettings.nudge !== false,
    minChars: String(savedSettings.minChars),
    minEntries: String(savedSettings.minEntries),
    maxTurnSessions: String(savedSettings.maxTurnSessions),
  }))
  const [formErr, setFormErr] = React.useState('')

  function parsePositiveInt(val) {
    const t = String(val === undefined || val === null ? '' : val).trim()
    if (!/^\d+$/.test(t)) return undefined
    const n = Number(t)
    return Number.isSafeInteger(n) ? n : undefined
  }

  function handleSave() {
    const minChars = parsePositiveInt(draft.minChars)
    const minEntries = parsePositiveInt(draft.minEntries)
    const maxTurnSessions = parsePositiveInt(draft.maxTurnSessions)
    if (minChars === undefined) return setFormErr('字数下限必须是整数')
    if (minEntries === undefined) return setFormErr('条目数下限必须是整数')
    if (maxTurnSessions === undefined) return setFormErr('单次回合最多新开会话必须是整数')
    setFormErr('')
    onSaveHostSettings({
      autoContinue: draft.autoContinue === true,
      handoffSummary: draft.handoffSummary === true,
      nudge: draft.nudge === true,
      minChars,
      minEntries,
      maxTurnSessions,
    })
  }

  function handleReset() {
    setDraft({
      autoContinue: true,
      handoffSummary: true,
      nudge: true,
      minChars: '200',
      minEntries: '2',
      maxTurnSessions: '10',
    })
    setFormErr('')
  }

  return h(
    'div',
    { className: 'dshtb-settingsview' },
    h(
      'div',
      { className: 'dshtb-setgroup' },
      h('div', { className: 'dshtb-setgroup-title' }, '外观与停靠（按当前浏览器独立记忆）'),
      h(
        'div',
        { className: 'dshtb-setrow' },
        h('span', null, '界面风格'),
        h(
          'div',
          { className: 'dshtb-modes' },
          SKINS.map((s) =>
            h(
              'button',
              {
                type: 'button',
                key: s.id,
                className: skin === s.id ? 'on' : '',
                title: s.hint,
                onClick: () => onChangeSkin(s.id),
              },
              s.name,
            ),
          ),
        ),
      ),
      h(
        'div',
        { className: 'dshtb-setrow' },
        h('span', null, '列表密度'),
        h(
          'div',
          { className: 'dshtb-modes' },
          DENSITIES.map((d) =>
            h(
              'button',
              {
                type: 'button',
                key: d.id,
                className: density === d.id ? 'on' : '',
                onClick: () => onChangeDensity(d.id),
              },
              d.name,
            ),
          ),
        ),
      ),
      sidebarAvailable
        ? h(
            'div',
            { className: 'dshtb-setrow' },
            h('span', null, '默认显示形态'),
            h(
              'div',
              { className: 'dshtb-modes' },
              h(
                'button',
                {
                  type: 'button',
                  className: dockMode === 'float' ? 'on' : '',
                  onClick: () => onChangeDockMode('float'),
                },
                '浮窗',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: dockMode === 'sidebar' ? 'on' : '',
                  onClick: () => onChangeDockMode('sidebar'),
                },
                '右侧栏',
              ),
            ),
          )
        : null,
    ),
    h(
      'div',
      { className: 'dshtb-setgroup' },
      h('div', { className: 'dshtb-setgroup-title' }, '自动接续与会话交接'),
      h(
        'label',
        { className: 'dshtb-setrow' },
        h('input', {
          type: 'checkbox',
          checked: draft.autoContinue,
          onChange: (e) => setDraft((c) => ({ ...c, autoContinue: e.target.checked })),
        }),
        '启用回合结束自动接续与定时自动派发',
      ),
      h(
        'label',
        { className: 'dshtb-setrow' },
        h('input', {
          type: 'checkbox',
          checked: draft.handoffSummary,
          onChange: (e) => setDraft((c) => ({ ...c, handoffSummary: e.target.checked })),
        }),
        '「自动新会话」时自动附带源会话交接摘要',
      ),
      h(
        'div',
        { className: 'dshtb-setrow' },
        h('span', null, '单次回合最多新开会话'),
        h('input', {
          className: 'dshtb-setnum',
          type: 'number',
          min: 1,
          max: 50,
          step: 1,
          'aria-label': '单次回合最多新开会话数',
          value: draft.maxTurnSessions,
          onChange: (e) => setDraft((c) => ({ ...c, maxTurnSessions: e.target.value })),
        }),
      ),
      h(
        'div',
        { className: 'dshtb-sethint' },
        '交接摘要会追加在独立区块下，不会覆盖你原本写的备注；若暂不想自动跑队列，可随时暂停。',
      ),
    ),
    h(
      'div',
      { className: 'dshtb-setgroup' },
      h('div', { className: 'dshtb-setgroup-title' }, '长任务拆分提醒'),
      h(
        'label',
        { className: 'dshtb-setrow' },
        h('input', {
          type: 'checkbox',
          checked: draft.nudge,
          onChange: (e) => setDraft((c) => ({ ...c, nudge: e.target.checked })),
        }),
        '检测到长任务时主动询问是否拆分到 TODO 板',
      ),
      h(
        'div',
        { className: 'dshtb-setrow' },
        h('span', null, '触发字数 ≥'),
        h('input', {
          className: 'dshtb-setnum',
          type: 'number',
          min: 10,
          max: 10000,
          step: 1,
          disabled: !draft.nudge,
          'aria-label': '触发字数下限',
          value: draft.minChars,
          onChange: (e) => setDraft((c) => ({ ...c, minChars: e.target.value })),
        }),
      ),
      h(
        'div',
        { className: 'dshtb-setrow' },
        h('span', null, '阶段标记数 ≥'),
        h('input', {
          className: 'dshtb-setnum',
          type: 'number',
          min: 1,
          max: 100,
          step: 1,
          disabled: !draft.nudge,
          'aria-label': '阶段标记数下限',
          value: draft.minEntries,
          onChange: (e) => setDraft((c) => ({ ...c, minEntries: e.target.value })),
        }),
      ),
    ),
    formErr !== '' ? h('div', { className: 'dshtb-seterr' }, formErr) : null,
    h(
      'div',
      { className: 'dshtb-setactions' },
      h(
        'button',
        { type: 'button', className: 'dshtb-btn-sm primary', disabled: busy, onClick: handleSave },
        '保存设置',
      ),
      h(
        'button',
        { type: 'button', className: 'dshtb-btn-sm', onClick: handleReset },
        '恢复默认',
      ),
    ),
  )
}

function LogView(props) {
  const {
    logLines,
    logNote,
    logLevels,
    logSource,
    logQuery,
    logCopied,
    onToggleLevel,
    onCycleSource,
    onChangeQuery,
    onCopy,
    onExport,
    onClear,
  } = props

  const activeLevels = LOG_LEVELS.filter((level) => logLevels[level] === true)
  const q = logQuery.trim().toLowerCase()
  const rendered = logLines
    .filter((line) => {
      if (activeLevels.indexOf(String(line.level)) < 0) return false
      const src = logSourceOf(line)
      if (logSource === 'self' && src !== 'self') return false
      if (logSource === 'other' && src !== 'other') return false
      if (q !== '' && !logHaystack(line).includes(q)) return false
      return true
    })
    .slice()
    .reverse()
  const errCount = logLines.filter((l) => l.level === 'error').length

  return h(
    'div',
    { className: 'dshtb-logview' },
    h(
      'div',
      { className: 'dshtb-logbar' },
      LOG_LEVELS.map((level) =>
        h(
          'button',
          {
            type: 'button',
            key: level,
            className: logLevels[level] === true ? 'on' : '',
            onClick: () => onToggleLevel(level),
          },
          level,
        ),
      ),
      h(
        'button',
        { type: 'button', className: 'dshtb-logsrc', onClick: onCycleSource },
        logSource === 'self' ? '本插件' : logSource === 'other' ? '其他插件' : '全部',
      ),
      h('input', {
        type: 'text',
        className: 'dshtb-logfilter',
        placeholder: '过滤关键字…',
        'aria-label': '过滤日志关键字',
        value: logQuery,
        onChange: (e) => onChangeQuery(e.target.value),
      }),
    ),
    h(
      'div',
      { className: 'dshtb-logbar' },
      h('button', { type: 'button', onClick: () => onCopy(rendered) }, '复制'),
      h('button', { type: 'button', onClick: () => onExport(rendered) }, '导出 .txt'),
      h('button', { type: 'button', onClick: onClear }, '清空显示'),
      logCopied !== '' ? h('span', { className: 'dshtb-hint' }, logCopied) : null,
    ),
    h(
      'div',
      { className: 'dshtb-logmeta' },
      '显示 ' + rendered.length + ' / ' + logLines.length + ' 条（错误 ' + errCount + '）',
      logNote === '' ? null : ' · ' + logNote,
    ),
    rendered.length === 0
      ? h(
          'div',
          { className: 'dshtb-logempty' },
          logLines.length === 0
            ? '还没有日志。这里记录本插件的运行事件与失败诊断。'
            : '当前筛选下没有记录，可放宽级别或切换来源。',
        )
      : h(
          'div',
          { className: 'dshtb-loglist' },
          rendered.map((line, at) =>
            h(
              'div',
              { key: String(line.sn) + '-' + at, className: 'dshtb-logrow ' + String(line.level) },
              h('span', { className: 'at' }, logClock(line.ts)),
              h('span', { className: 'lv' }, String(line.level)),
              h(
                'span',
                { className: 'body' },
                line.detail,
                line.source === '' || line.source === 'dsh-todo-board'
                  ? null
                  : h('span', { className: 'src' }, '  ← ' + line.source),
              ),
            ),
          ),
        ),
  )
}

// ===== 10-components-board.js =====
// Main TodoBoard component: runs seamlessly both as a floating overlay (card /
// parked pill / corner mini-dot) and docked natively inside DSH 0.2.2's Right Sidebar.

function buildBoxTree(list, currentId, currentCwd) {
  const present = new Set()
  for (const todo of list) present.add(todo.id)
  const childrenOf = new Map()
  const roots = []
  for (const todo of list) {
    const runIn = todo.runIn
    if (
      runIn !== undefined &&
      runIn !== null &&
      runIn.kind === 'after' &&
      present.has(runIn.id)
    ) {
      const bucket = childrenOf.get(runIn.id)
      if (bucket === undefined) childrenOf.set(runIn.id, [todo])
      else bucket.push(todo)
    } else {
      roots.push(todo)
    }
  }
  const walk = (todo, depth, seen) => {
    if (seen.has(todo.id)) return []
    seen.add(todo.id)
    const out = [{ todo, depth }]
    const kids = childrenOf.get(todo.id)
    if (kids !== undefined) for (const kid of kids) out.push(...walk(kid, depth + 1, seen))
    return out
  }

  const boxes = []
  const byKey = new Map()
  for (const root of roots) {
    // Issue #3 render safety net: NEVER drop rows with empty ownerSessionId.
    // Route them into an explicit fallback box so they stay visible, movable, and deletable.
    const rawKey = typeof root.ownerSessionId === 'string' ? root.ownerSessionId : ''
    const key = rawKey === '' ? '__unowned__' : rawKey
    let box = byKey.get(key)
    if (box === undefined) {
      box = {
        key: rawKey,
        mapKey: key,
        isOrphan: rawKey === '',
        entries: [],
        newest: 0,
        dirLabel: '',
      }
      byKey.set(key, box)
      boxes.push(box)
    }
    const entries = walk(root, 0, new Set())
    box.entries.push(...entries)
    for (const entry of entries) {
      const updated = entry.todo.updatedAt || 0
      if (updated > box.newest) box.newest = updated
    }
    if (box.dirLabel === '') box.dirLabel = root.dirLabel || '(未指定目录)'
  }

  boxes.sort((a, b) => {
    if (a.isOrphan !== b.isOrphan) return a.isOrphan ? 1 : -1
    if (currentId && a.key === currentId) return -1
    if (currentId && b.key === currentId) return 1
    return b.newest - a.newest || a.key.localeCompare(b.key)
  })

  if (currentId !== undefined && currentId !== '' && !byKey.has(currentId)) {
    boxes.unshift({
      key: currentId,
      mapKey: currentId,
      isOrphan: false,
      entries: [],
      newest: 0,
      dirLabel: currentCwd === '' ? '(当前会话)' : currentCwd,
    })
  }
  return boxes
}

function ownedBySession(list, sessionId) {
  const owned = new Set()
  if (!sessionId) return owned
  for (const row of list) if (row.ownerSessionId === sessionId) owned.add(row.id)
  let grew = true
  while (grew) {
    grew = false
    for (const row of list) {
      const runIn = row.runIn
      if (runIn === undefined || runIn === null || runIn.kind !== 'after') continue
      if (owned.has(row.id) || !owned.has(runIn.id)) continue
      owned.add(row.id)
      grew = true
    }
  }
  return owned
}

function TodoBoard(props) {
  const docked = props.docked === true
  const bridge = useHostBridge()

  // Defensively read session info whether mounted in `shell.overlay` or `sidebar.right.pane.tab`.
  const safeUseSessions =
    typeof props.useSessions === 'function' ? props.useSessions : () => ({ byId: {} })

  const sessionRows = safeUseSessions((s) => {
    const byId = s === undefined || s === null ? undefined : s.byId
    return byId === undefined || byId === null ? {} : byId
  })

  const currentSummary = React.useMemo(() => {
    if (typeof props.sessionId === 'string' && props.sessionId !== '' && sessionRows[props.sessionId]) {
      return sessionRows[props.sessionId]
    }
    for (const row of Object.values(sessionRows)) {
      if (row !== null && typeof row === 'object' && ((row.retainedBy ?? {}).mainView ?? 0) > 0) {
        return row
      }
    }
    return undefined
  }, [props.sessionId, sessionRows])

  const currentId =
    typeof props.sessionId === 'string' && props.sessionId !== ''
      ? props.sessionId
      : currentSummary !== undefined && currentSummary !== null
        ? currentSummary.id
        : undefined
  const cwd =
    currentSummary !== undefined && currentSummary !== null && typeof currentSummary.cwd === 'string'
      ? currentSummary.cwd
      : ''
  const currentTitle =
    currentSummary !== undefined && currentSummary !== null && typeof currentSummary.title === 'string'
      ? currentSummary.title
      : ''

  const [viewMode, setViewModeState] = React.useState(loadViewMode)
  const [skin, setSkinState] = React.useState(loadSkin)
  const [density, setDensityState] = React.useState(loadDensity)
  const [dockMode, setDockModeState] = React.useState(loadDockMode)
  const [sections, setSections] = React.useState(loadSections)
  const [data, setData] = React.useState(null)
  const [err, setErr] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [sseLive, setSseLive] = React.useState(false)
  const [filter, setFilter] = React.useState('session')
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [page, setPage] = React.useState('board') // 'board' | 'settings' | 'log'
  const [openMenuId, setOpenMenuId] = React.useState('')
  const [viewing, setViewing] = React.useState(null)
  const [toast, setToast] = React.useState(null)
  const toastTimerRef = React.useRef(null)

  // Drag state
  const [dragId, setDragId] = React.useState('')
  const [dropTarget, setDropTarget] = React.useState(null) // { id, zone }
  const [overBoxKey, setOverBoxKey] = React.useState('')

  // Floating geometry
  const initial = React.useState(initialGeometry)[0]
  const [layout, setLayout] = React.useState(initial.clamped)
  const [miniPos, setMiniPos] = React.useState(loadMiniPos)
  const preferredRef = React.useRef(initial.preferred)
  const layoutRef = React.useRef(initial.clamped)
  const miniPosRef = React.useRef(miniPos)
  const dragRef = React.useRef(null)
  const parkRef = React.useRef(null)
  const pillRef = React.useRef(null)
  const adoptedHostLayout = React.useRef(false)
  const seenReminders = React.useRef({})

  // Log view state
  const [logLevels, setLogLevels] = React.useState({ error: true, warn: true, info: false, debug: false })
  const [logSource, setLogSource] = React.useState(loadLogSource)
  const [logQuery, setLogQuery] = React.useState('')
  const [logLines, setLogLines] = React.useState([])
  const [logNote, setLogNote] = React.useState('')
  const [logCopied, setLogCopied] = React.useState('')
  const logCursorRef = React.useRef(0)
  const logSeenRef = React.useRef(0)
  const pageRef = React.useRef('board')
  const lastRevisionRef = React.useRef(-1)

  function setViewMode(next) {
    saveViewMode(next)
    setViewModeState(next)
  }

  function setSkin(next) {
    saveSkin(next)
    setSkinState(next)
  }

  function setDensity(next) {
    saveDensity(next)
    setDensityState(next)
  }

  function setDockMode(next) {
    saveDockMode(next)
    setDockModeState(next)
    notifyDockModeChange(next)
  }

  function showToast(label, undoId) {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    setToast({ label, undoId: undoId || '' })
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 7000)
  }

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Subscribe to cross-instance skin/density/dock sync and global shortcut toggle.
  React.useEffect(() => {
    const onShortcut = () => {
      if (docked) return
      setViewModeState((cur) => {
        const next = cur === 'open' ? 'hidden' : 'open'
        saveViewMode(next)
        return next
      })
    }
    const onDockSync = (mode) => setDockModeState(mode)
    return subscribeUiBus({ onShortcut, onDockSync })
  }, [docked])

  function notifyDue(list) {
    for (const todo of list) {
      const stamp = typeof todo.remindedAt === 'number' ? todo.remindedAt : 0
      if (stamp === 0) {
        delete seenReminders.current[todo.id]
        continue
      }
      if (seenReminders.current[todo.id] === stamp) continue
      seenReminders.current[todo.id] = stamp
      if (todo.verified) continue
      try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('TODO 到时间了', { body: todo.title, tag: 'dshtb-' + todo.id })
        }
      } catch (e) {
        /* notifications unavailable */
      }
    }
  }

  function applySnapshot(result) {
    if (result === null || result === undefined) return
    setData(result)
    setErr('')
    if (typeof result.revision === 'number') lastRevisionRef.current = result.revision
    if (Array.isArray(result.todos)) notifyDue(result.todos)
  }

  function refreshLogs() {
    transport.logs(logCursorRef.current).then(
      (result) => {
        const info = result === null || result === undefined ? undefined : result.logs
        if (info === undefined) {
          setLogNote('主机没有返回日志内容')
          return
        }
        if (typeof info.cursor === 'number' && info.cursor > logCursorRef.current) {
          logCursorRef.current = info.cursor
        }
        logSeenRef.current = Math.max(logSeenRef.current, logCursorRef.current)
        const fresh = Array.isArray(info.lines) ? info.lines : []
        if (fresh.length > 0) {
          setLogLines((cur) => {
            const merged = cur.concat(fresh)
            return merged.length > LOG_KEEP ? merged.slice(merged.length - LOG_KEEP) : merged
          })
        }
        const notes = []
        if (info.truncated === true) notes.push('更早的记录已被内存环回收')
        if (info.dropped > 0) notes.push('已丢弃 ' + info.dropped + ' 条')
        if (info.fileOff === true) notes.push('日志落盘已停用（' + (info.fileError || '未知') + '）')
        else if (typeof info.file === 'string' && info.file !== '') notes.push('落盘：' + info.file)
        setLogNote(notes.join(' · '))
      },
      (failure) => setLogNote('读取日志失败：' + describe(failure)),
    )
  }

  function refresh() {
    transport.snapshot().then(applySnapshot, (failure) => setErr(describe(failure)))
    if (pageRef.current === 'log') refreshLogs()
  }

  const refreshRef = React.useRef(refresh)
  React.useEffect(() => {
    refreshRef.current = refresh
  })

  // SSE live subscription with automatic visibility suspension + fallback polling.
  React.useEffect(() => {
    let timer = null
    let es = null
    let connected = false

    const isVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

    const startPoll = (ms) => {
      if (timer !== null) window.clearInterval(timer)
      timer = window.setInterval(() => refreshRef.current(), ms)
    }

    const stopPoll = () => {
      if (timer !== null) {
        window.clearInterval(timer)
        timer = null
      }
    }

    const closeSse = () => {
      if (es !== null) {
        try {
          es.close()
        } catch (e) {
          /* ignore */
        }
        es = null
      }
      connected = false
      setSseLive(false)
    }

    const openSse = () => {
      if (typeof EventSource !== 'function') {
        startPoll(POLL_MS)
        return
      }
      closeSse()
      try {
        es = new EventSource(EVENTS_ROUTE)
        es.addEventListener('ready', () => {
          connected = true
          setSseLive(true)
          startPoll(SSE_FALLBACK_POLL_MS)
        })
        es.addEventListener('board', (evt) => {
          try {
            const payload = JSON.parse(evt.data)
            if (typeof payload.revision !== 'number' || payload.revision !== lastRevisionRef.current) {
              refreshRef.current()
            } else if (pageRef.current === 'log') {
              refreshLogs()
            }
          } catch (e) {
            refreshRef.current()
          }
        })
        es.onerror = () => {
          if (connected) {
            connected = false
            setSseLive(false)
          }
          startPoll(POLL_MS)
        }
      } catch (e) {
        startPoll(POLL_MS)
      }
    }

    const onVisibility = () => {
      if (isVisible()) {
        refreshRef.current()
        openSse()
      } else {
        stopPoll()
        closeSse()
      }
    }

    refreshRef.current()
    if (isVisible()) openSse()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      stopPoll()
      closeSse()
    }
  }, [])

  React.useEffect(() => {
    pageRef.current = page
    if (page === 'log') refreshLogs()
  }, [page])

  React.useEffect(() => {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {})
      }
    } catch (e) {
      /* ignore */
    }
  }, [])

  // Host geometry adoption (desktop float only).
  React.useEffect(() => {
    if (docked || adoptedHostLayout.current || data === null || data === undefined) return
    if (window.innerWidth < 768) {
      adoptedHostLayout.current = true
      return
    }
    const fromHost = layoutFromHost(data.layout)
    if (fromHost === null) return
    adoptedHostLayout.current = true
    const clamped = clampLayout(fromHost)
    preferredRef.current = clamped
    layoutRef.current = clamped
    setLayout(clamped)
  }, [data, docked])

  React.useEffect(() => {
    if (docked) return
    hostSaveLayout = (geometry) => {
      transport.call('layout', { layout: geometry }).catch(() => {})
    }
    return () => {
      hostSaveLayout = null
    }
  }, [docked])

  // Viewport resize re-clamping for card, parked pill, and corner mini-dot.
  React.useEffect(() => {
    if (docked) return
    const reclamp = () => {
      setLayout((current) => {
        if (current === null) return current
        const source = preferredRef.current === null ? current : preferredRef.current
        const next =
          viewMode === 'parked' ? clampParked(source, pillBox(pillRef.current)) : clampLayout(source)
        return sameLayout(next, current) ? current : next
      })
      setMiniPos((cur) => {
        if (cur === null) return null
        const next = clampMini(cur)
        return next.x === cur.x && next.y === cur.y ? cur : next
      })
    }
    window.addEventListener('resize', reclamp)
    if (window.visualViewport !== undefined && window.visualViewport !== null) {
      window.visualViewport.addEventListener('resize', reclamp)
    }
    reclamp()
    return () => {
      window.removeEventListener('resize', reclamp)
      if (window.visualViewport !== undefined && window.visualViewport !== null) {
        window.visualViewport.removeEventListener('resize', reclamp)
      }
    }
  }, [docked, viewMode])

  React.useEffect(() => {
    layoutRef.current = layout
  }, [layout])

  React.useEffect(() => {
    miniPosRef.current = miniPos
  }, [miniPos])

  // Floating drag / resize handlers
  function applyLayout(next) {
    const clamped = clampLayout(next)
    preferredRef.current = clamped
    layoutRef.current = clamped
    setLayout(clamped)
  }

  function applyParkedLayout(next, rect) {
    const clamped = clampParked(next, rect)
    preferredRef.current = clamped
    layoutRef.current = clamped
    setLayout(clamped)
  }

  function seedFrom(event, mode) {
    if (docked || event.button !== 0) return null
    const root = event.currentTarget.closest('.dshtb-root')
    if (root === null) return null
    const rect = root.getBoundingClientRect()
    const origin = { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
    layoutRef.current = clampLayout(origin)
    setLayout(layoutRef.current)
    dragRef.current = { mode, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin }
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch (e) {
        /* ignore */
      }
    }
    event.preventDefault()
    return origin
  }

  function beginDrag(event) {
    if (docked) return
    if (event.target !== null && typeof event.target.closest === 'function') {
      if (event.target.closest('button, input, textarea') !== null) return
    }
    seedFrom(event, 'move')
  }

  function beginResize(event) {
    seedFrom(event, 'resize')
  }

  function movePointer(event) {
    const drag = dragRef.current
    if (drag === null || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (drag.mode === 'move') {
      applyLayout({ x: drag.origin.x + dx, y: drag.origin.y + dy, w: drag.origin.w, h: drag.origin.h })
    } else {
      applyLayout({ x: drag.origin.x, y: drag.origin.y, w: drag.origin.w + dx, h: drag.origin.h + dy })
    }
  }

  function endPointer() {
    if (dragRef.current === null) return
    dragRef.current = null
    saveLayout(layoutRef.current)
  }

  function resetLayout() {
    if (docked) return
    preferredRef.current = null
    layoutRef.current = null
    setLayout(null)
    saveLayout(null)
  }

  function beginParkDrag(event) {
    if (event.button !== 0) return
    const pill = pillRef.current
    if (pill === null) return
    const rect = pill.getBoundingClientRect()
    const base = layoutRef.current
    parkRef.current = {
      active: true,
      moved: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rect: { width: rect.width, height: rect.height },
      origin: {
        x: rect.left,
        y: rect.top,
        w: base === null ? null : base.w,
        h: base === null ? null : base.h,
      },
    }
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch (e) {
        /* ignore */
      }
    }
  }

  function moveParkDrag(event) {
    const drag = parkRef.current
    if (drag === null || !drag.active || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved) {
      if (Math.abs(dx) < PARK_SLOP && Math.abs(dy) < PARK_SLOP) return
      drag.moved = true
    }
    applyParkedLayout(
      { x: drag.origin.x + dx, y: drag.origin.y + dy, w: drag.origin.w, h: drag.origin.h },
      drag.rect,
    )
  }

  function endParkDrag() {
    const drag = parkRef.current
    if (drag === null || !drag.active) return
    drag.active = false
    if (drag.moved) saveLayout(layoutRef.current)
  }

  function unparkOnClick() {
    const drag = parkRef.current
    if (drag !== null && drag.moved) {
      drag.moved = false
      return
    }
    setViewMode('open')
  }

  // Board mutations with single-round-trip snapshot sync + optional optimistic preview
  async function mutate(method, args, optimisticFn) {
    const previous = data
    if (typeof optimisticFn === 'function' && previous !== null) {
      setData((cur) => (cur === null ? cur : optimisticFn(cur)))
    }
    try {
      const result = await transport.call(method, args)
      if (result !== null && result !== undefined && result.ok === false) {
        if (typeof optimisticFn === 'function') setData(previous)
        setErr(typeof result.error === 'string' ? result.error : '操作失败')
        return result
      }
      if (result !== null && result !== undefined && result.snapshot) {
        applySnapshot(result.snapshot)
      } else {
        refresh()
      }
      return result
    } catch (failure) {
      if (typeof optimisticFn === 'function') setData(previous)
      setErr(describe(failure))
      return { ok: false, error: describe(failure) }
    }
  }

  function handleCreate(payload) {
    setBusy(true)
    mutate('create', {
      ...payload,
      sessionId: currentId === undefined ? '' : currentId,
      sessionTitle: currentTitle,
    }).finally(() => setBusy(false))
  }

  function handlePatch(id, patch) {
    mutate('patch', { id, patch }, (cur) => ({
      ...cur,
      todos: cur.todos.map((t) => {
        if (t.id !== id) return t
        const next = { ...t }
        if (typeof patch.aiDone === 'boolean') next.aiDone = patch.aiDone
        if (typeof patch.verified === 'boolean') {
          next.verified = patch.verified
          if (!patch.verified) next.aiDone = false
        }
        if (typeof patch.mode === 'string') next.mode = patch.mode
        if (typeof patch.title === 'string') next.title = patch.title
        if (typeof patch.note === 'string') next.note = patch.note
        if (typeof patch.schedule === 'string') next.schedule = patch.schedule
        if (typeof patch.removeAttachmentId === 'string') {
          next.images = next.images.filter((i) => i.attachmentId !== patch.removeAttachmentId)
        }
        if (next.verified || next.aiDone) next.state = 'done'
        return next
      }),
    }))
  }

  function handleRemove(todo) {
    mutate('remove', { id: todo.id }, (cur) => ({
      ...cur,
      todos: cur.todos.filter((t) => t.id !== todo.id),
    })).then((res) => {
      if (res && res.ok) {
        const suffix = res.reparentedCount > 0 ? '（' + res.reparentedCount + ' 条子项已上提）' : ''
        showToast('已删除「' + todo.title.slice(0, 20) + '」' + suffix, res.undoId)
      }
    })
  }

  function handleClearVerified() {
    mutate('clearVerified', {}).then((res) => {
      if (res && res.ok && res.removedCount > 0) {
        showToast('已清理 ' + res.removedCount + ' 条已验收待办', res.undoId)
      }
    })
  }

  function handleUndo(undoId) {
    setToast(null)
    mutate('undo', { undoId })
  }

  function handleRun(id) {
    setBusy(true)
    mutate('run', { id, sessionId: currentId === undefined ? '' : currentId }).finally(() => setBusy(false))
  }

  function handleAppendImages(todo, files) {
    const existing = Array.isArray(todo.images) ? todo.images.length : 0
    const room = MAX_IMAGES - existing
    if (room <= 0) {
      setErr('一条待办最多带 ' + MAX_IMAGES + ' 张图片，先移除一张再粘贴')
      return
    }
    const wanted = files.slice(0, room)
    Promise.all(wanted.map(readImageFile)).then(
      (encoded) => {
        mutate('patch', { id: todo.id, patch: { appendImages: encoded } })
        if (files.length > room) {
          setErr('只追加了前 ' + room + ' 张（上限 ' + MAX_IMAGES + ' 张）')
        }
      },
      (failure) => setErr(describe(failure)),
    )
  }

  function handleToggleAutoContinue() {
    const next = !(savedSettings.autoContinue !== false)
    mutate('settings', { settings: { autoContinue: next } }, (cur) => ({
      ...cur,
      settings: { ...cur.settings, autoContinue: next },
    }))
  }

  function handleStartQueue() {
    setBusy(true)
    mutate('startQueue', {
      filter,
      sessionId: currentId || '',
      dir: cwd,
      dispatchFirst: true,
    }).finally(() => setBusy(false))
  }

  function handleVerifyAllDone() {
    mutate('verifyAllDone', {
      filter,
      sessionId: currentId || '',
      dir: cwd,
    }).then((res) => {
      if (res && res.ok && res.verifiedCount > 0) {
        showToast('已一键验收 ' + res.verifiedCount + ' 条待办')
      }
    })
  }

  function handleToggleDock() {
    if (docked) {
      setDockMode('float')
      setViewMode('open')
      if (bridge.closeSidebarTab && currentId) bridge.closeSidebarTab(currentId)
    } else if (bridge.openSidebarTab) {
      const opened = bridge.openSidebarTab(currentId)
      if (opened) setDockMode('sidebar')
      else setErr('请先打开一个会话，再停靠到右侧栏')
    }
  }

  // Derived data & filters
  const todos = data !== null && data !== undefined && Array.isArray(data.todos) ? data.todos : []
  const savedSettings =
    data !== null && data !== undefined && data.settings !== null && typeof data.settings === 'object'
      ? data.settings
      : { nudge: true, minChars: 200, minEntries: 2, maxTurnSessions: 10, autoContinue: true, handoffSummary: true }

  const cwdKey = cwd === '' ? '' : cwd.replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
  const byDir = todos.filter((t) => t.dir === cwdKey)
  const currentOwned = ownedBySession(todos, currentId)
  const bySession = todos.filter((t) => currentOwned.has(t.id))
  const scope = filter === 'dir' ? byDir : filter === 'session' ? bySession : todos

  const allOpenInScope = scope
    .filter((t) => !t.verified)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
  const completed = scope
    .filter((t) => t.verified)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || b.order - a.order)

  const needle = searchQuery.trim().toLowerCase()
  const filteredOpen = allOpenInScope.filter((t) => {
    if (statusFilter === 'awaiting' && !(t.aiDone && !t.verified)) return false
    if (statusFilter === 'active' && t.state !== 'running' && t.state !== 'dispatched') return false
    if (statusFilter === 'lost' && t.state !== 'lost') return false
    if (needle !== '') {
      const hay = (t.title + ' ' + (t.note || '') + ' ' + (t.dirPath || '')).toLowerCase()
      if (!hay.includes(needle)) return false
    }
    return true
  })

  const openCount = todos.filter((t) => !t.verified).length
  const awaitingVerify = todos.filter((t) => t.aiDone && !t.verified).length
  const verifiedCount = todos.filter((t) => t.verified).length
  const scopeRemindCount = allOpenInScope.filter((t) => !t.aiDone && t.mode === 'remind').length
  const scopeAwaitingCount = allOpenInScope.filter((t) => t.aiDone && !t.verified).length
  const scopeLostCount = allOpenInScope.filter((t) => t.state === 'lost').length
  const autoContinueOn = savedSettings.autoContinue !== false

  const alertSn =
    data !== null && data !== undefined && data.logAlert && typeof data.logAlert.sn === 'number'
      ? data.logAlert.sn
      : 0
  const logAlert = page !== 'log' && alertSn > logSeenRef.current && alertSn > 0

  // Drag & explicit reorder handlers
  function clearDrag() {
    setDragId('')
    setDropTarget(null)
    setOverBoxKey('')
  }

  function handleDropZone(targetId, zone) {
    const from = dragId
    clearDrag()
    if (from === '' || from === targetId) return
    if (zone === 'inside') {
      mutate('patch', { id: from, patch: { runIn: { kind: 'after', id: targetId } } })
      return
    }
    const ids = allOpenInScope.map((t) => t.id)
    const fromIdx = ids.indexOf(from)
    if (fromIdx < 0) return
    ids.splice(fromIdx, 1)
    const targetIdx = ids.indexOf(targetId)
    if (targetIdx < 0) return
    const insertAt = zone === 'before' ? targetIdx : targetIdx + 1
    ids.splice(insertAt, 0, from)
    mutate('reorder', { ids })
  }

  function handleDropOnBox(sessionId) {
    const from = dragId
    clearDrag()
    if (from === '' || !sessionId) return
    mutate('patch', { id: from, patch: { runIn: { kind: 'session', id: sessionId } } })
  }

  function handleMoveStep(id, delta) {
    const ids = allOpenInScope.map((t) => t.id)
    const idx = ids.indexOf(id)
    const nextIdx = idx + delta
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return
    const copy = ids.slice()
    const item = copy.splice(idx, 1)[0]
    copy.splice(nextIdx, 0, item)
    mutate('reorder', { ids: copy })
  }

  // Floating-only collapsed modes (Issue #5: hidden corner mini-dot + parked 1-line bar)
  if (!docked && viewMode === 'hidden') {
    const nextTodo = allOpenInScope.find((t) => !t.aiDone)
    return h(MiniDot, {
      openCount,
      awaitingVerify,
      nextTitle: nextTodo ? nextTodo.title : '',
      skin,
      density,
      pos: miniPos,
      onDragMove: (pos) => {
        miniPosRef.current = pos
        setMiniPos(pos)
      },
      onDragEnd: () => saveMiniPos(miniPosRef.current),
      onRestore: () => setViewMode('open'),
    })
  }

  if (!docked && viewMode === 'parked') {
    const nextTodo = allOpenInScope.find((t) => !t.aiDone)
    const emptyText =
      filter === 'session' ? '当前会话已清空' : filter === 'dir' ? '当前目录已清空' : '没有未完成待办'
    return h(ParkedPill, {
      skin,
      density,
      layout,
      pillRef,
      openCount,
      awaitingVerify,
      nextTitle: nextTodo ? nextTodo.title : '',
      emptyText,
      storagePath: data && data.storagePath ? data.storagePath : '',
      onPointerDown: beginParkDrag,
      onPointerMove: moveParkDrag,
      onPointerUp: endParkDrag,
      onClick: unparkOnClick,
      onHideToMini: () => setViewMode('hidden'),
    })
  }

  const boxes = buildBoxTree(filteredOpen, filter === 'session' ? currentId : undefined, cwd)
  const openRowCount = boxes.reduce((sum, box) => sum + box.entries.length, 0)

  function boxLabel(box) {
    if (box.isOrphan) return '未归属会话（可拖入或移入当前会话）'
    const row = sessionRows[box.key]
    const title = row && typeof row.title === 'string' && row.title !== '' ? row.title : '会话 ' + box.key.slice(-6)
    return filter === 'session' ? title : title + ' · ' + box.dirLabel
  }

  const rootStyle =
    docked || layout === null
      ? {}
      : {
          left: layout.x + 'px',
          top: layout.y + 'px',
          right: 'auto',
          ...(layout.w === null ? {} : { width: layout.w + 'px', maxWidth: 'none' }),
          ...(layout.h === null ? {} : { height: layout.h + 'px', maxHeight: 'none' }),
        }

  const segments = [
    { id: 'session', label: '当前会话', count: bySession.filter((t) => !t.verified).length },
    { id: 'dir', label: '当前目录', count: byDir.filter((t) => !t.verified).length },
    { id: 'all', label: '全部', count: openCount },
  ]

  const flatVisibleIds = allOpenInScope.map((t) => t.id)

  return h(
    'div',
    {
      className: 'dshtb-root',
      'data-dshtb-skin': skin,
      'data-dshtb-density': density,
      'data-dshtb-docked': docked ? 'true' : 'false',
      style: rootStyle,
    },
    h(
      'div',
      { className: 'dshtb-card' },
      // Header bar
      h(
        'header',
        {
          className: 'dshtb-head',
          title: docked ? 'TODO 板（右侧栏停靠）' : '拖动移动 · 双击还原默认位置',
          onPointerDown: beginDrag,
          onPointerMove: movePointer,
          onPointerUp: endPointer,
          onPointerCancel: endPointer,
          onDoubleClick: resetLayout,
        },
        h(
          'span',
          {
            className: 'dshtb-brand',
            title: (data && data.storagePath ? '存储：' + data.storagePath + '\n' : '') + 'Alt+Shift+T 快速切换显隐',
          },
          h('span', { className: 'dshtb-brand-ic' }, Icons.logo(15)),
          'TODO',
        ),
        h(
          'span',
          { className: 'dshtb-stats' },
          h('span', { className: 'dshtb-stat', title: '全部未验收待办' }, String(openCount)),
          awaitingVerify > 0
            ? h('span', { className: 'dshtb-stat warn', title: 'AI 已完成，等你验收' }, '待验 ' + awaitingVerify)
            : null,
        ),
        h('span', { className: 'dshtb-sp' }),
        h(
          'div',
          { className: 'dshtb-head-acts' },
          h(
            'button',
            {
              type: 'button',
              className: 'dshtb-toolbtn dshtb-skin',
              title: '切换主题风格（当前：' + (skin === 'theme' ? '随主题' : '清爽蓝白') + '）',
              'aria-label': '切换主题风格',
              onClick: () => setSkin(skin === 'theme' ? 'light' : 'theme'),
            },
            Icons.theme(14),
          ),
          bridge.sidebarAvailable || docked
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dshtb-toolbtn dshtb-dock',
                  title: docked ? '切换为浮窗模式' : '停靠到 DSH 右侧栏',
                  'aria-label': docked ? '切换为浮窗模式' : '停靠到 DSH 右侧栏',
                  onClick: handleToggleDock,
                },
                docked ? Icons.floatWin(14) : Icons.dockRight(14),
              )
            : null,
          h(
            'button',
            {
              type: 'button',
              className: 'dshtb-toolbtn dshtb-log' + (page === 'log' ? ' on' : ''),
              title: page === 'log' ? '返回待办列表' : '开发者日志' + (logAlert ? '（有新错误/警告）' : ''),
              'aria-label': page === 'log' ? '返回待办列表' : '打开开发者日志',
              'aria-pressed': page === 'log' ? 'true' : 'false',
              onClick: () => setPage((p) => (p === 'log' ? 'board' : 'log')),
            },
            page === 'log' ? Icons.back(14) : Icons.log(14),
            logAlert ? h('span', { className: 'dshtb-dot' }) : null,
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dshtb-toolbtn dshtb-settings' + (page === 'settings' ? ' on' : ''),
              title: page === 'settings' ? '返回待办列表' : '设置',
              'aria-label': page === 'settings' ? '返回待办列表' : '打开设置',
              'aria-pressed': page === 'settings' ? 'true' : 'false',
              onClick: () => setPage((p) => (p === 'settings' ? 'board' : 'settings')),
            },
            page === 'settings' ? Icons.back(14) : Icons.settings(14),
          ),
          !docked
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dshtb-toolbtn dshtb-fold',
                  title: '折叠为一行停靠条',
                  'aria-label': '折叠为一行停靠条',
                  onClick: () => setViewMode('parked'),
                },
                Icons.collapseBar(14),
              )
            : null,
          !docked
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dshtb-toolbtn dshtb-hide',
                  title: '隐藏为角落小圆点（不影响后台自动接续）',
                  'aria-label': '隐藏为角落小圆点',
                  onClick: () => setViewMode('hidden'),
                },
                Icons.miniDot(14),
              )
            : null,
        ),
      ),

      // Main page swap: Settings / Log / Board
      page === 'settings'
        ? h(SettingsView, {
            savedSettings,
            skin,
            density,
            dockMode,
            sidebarAvailable: bridge.sidebarAvailable,
            busy,
            onChangeSkin: setSkin,
            onChangeDensity: setDensity,
            onChangeDockMode: (next) => {
              if (next === 'sidebar' && !docked) handleToggleDock()
              else if (next === 'float' && docked) handleToggleDock()
              else setDockMode(next)
            },
            onSaveHostSettings: (settings) => {
              setBusy(true)
              mutate('settings', { settings }).then((res) => {
                setBusy(false)
                if (res && res.ok) showToast('设置已保存')
              })
            },
          })
        : page === 'log'
          ? h(LogView, {
              logLines,
              logNote,
              logLevels,
              logSource,
              logQuery,
              logCopied,
              onToggleLevel: (lv) =>
                setLogLevels((cur) => {
                  const next = { ...cur, [lv]: !cur[lv] }
                  return LOG_LEVELS.some((k) => next[k] === true) ? next : cur
                }),
              onCycleSource: () =>
                setLogSource((cur) => {
                  const next = cur === 'self' ? 'other' : cur === 'other' ? 'all' : 'self'
                  saveLogSource(next)
                  return next
                }),
              onChangeQuery: setLogQuery,
              onCopy: (rendered) =>
                copyText(logAsText({ render: rendered })).then((ok) => {
                  setLogCopied(ok ? '已复制 ' + rendered.length + ' 条' : '复制失败')
                  window.setTimeout(() => setLogCopied(''), 2000)
                }),
              onExport: (rendered) => {
                const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
                const ok = downloadText('dsh-todo-board-log-' + stamp + '.txt', logAsText({ render: rendered }))
                setLogCopied(ok ? '已导出' : '导出失败')
                window.setTimeout(() => setLogCopied(''), 2000)
              },
              onClear: () => {
                setLogLines([])
                setLogCopied('已清空本面板显示')
                window.setTimeout(() => setLogCopied(''), 2000)
              },
            })
          : [
              // Scope tabs
              h(
                'nav',
                { key: 'seg', className: 'dshtb-seg', 'aria-label': '待办范围切换' },
                segments.map((seg) =>
                  h(
                    'button',
                    {
                      type: 'button',
                      key: seg.id,
                      className: filter === seg.id ? 'on' : '',
                      'aria-pressed': filter === seg.id ? 'true' : 'false',
                      onClick: () => setFilter(seg.id),
                    },
                    seg.label,
                    h('em', null, String(seg.count)),
                  ),
                ),
              ),
              // Compact quick-add composer
              h(Composer, {
                key: 'composer',
                cwd,
                busy,
                onCreate: handleCreate,
                onError: setErr,
              }),
              // Search, status filters & queue control bar
              h(
                'div',
                { key: 'bar', className: 'dshtb-bar' },
                h(
                  'div',
                  { className: 'dshtb-bar-row' },
                  h(
                    'div',
                    { className: 'dshtb-search' },
                    Icons.search(12),
                    h('input', {
                      type: 'text',
                      'aria-label': '搜索待办',
                      placeholder: '搜索标题、备注或目录…',
                      value: searchQuery,
                      onChange: (e) => setSearchQuery(e.target.value),
                    }),
                    searchQuery !== ''
                      ? h(
                          'button',
                          {
                            type: 'button',
                            className: 'dshtb-ic',
                            style: { width: '18px', height: '18px' },
                            'aria-label': '清空搜索',
                            onClick: () => setSearchQuery(''),
                          },
                          Icons.close(10),
                        )
                      : null,
                  ),
                  STATUS_FILTERS.map((sf) => {
                    const count =
                      sf.id === 'awaiting'
                        ? scopeAwaitingCount
                        : sf.id === 'lost'
                          ? scopeLostCount
                          : 0
                    if ((sf.id === 'lost' && count === 0) && statusFilter !== 'lost') return null
                    return h(
                      'button',
                      {
                        type: 'button',
                        key: sf.id,
                        className: 'dshtb-fchip' + (statusFilter === sf.id ? ' on' : ''),
                        onClick: () => setStatusFilter(sf.id),
                      },
                      sf.label,
                      count > 0 ? h('span', null, String(count)) : null,
                    )
                  }),
                ),
                h(
                  'div',
                  { className: 'dshtb-qctrl' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dshtb-qbtn-act' + (autoContinueOn ? '' : ' paused'),
                      title: autoContinueOn
                        ? '自动接续运行中：点击可全局暂停后续自动派发'
                        : '自动接续已暂停：点击恢复自动派发',
                      'aria-pressed': autoContinueOn ? 'true' : 'false',
                      onClick: handleToggleAutoContinue,
                    },
                    autoContinueOn ? Icons.pause(11) : Icons.play(11),
                    autoContinueOn ? '接续中' : '已暂停',
                  ),
                  scopeRemindCount > 0
                    ? h(
                        'button',
                        {
                          type: 'button',
                          className: 'dshtb-qbtn-act primary',
                          disabled: busy,
                          title: '把当前列表里所有「提醒」转为「自动续跑」并立即执行第一条',
                          onClick: handleStartQueue,
                        },
                        Icons.play(11),
                        '启动队列 (' + scopeRemindCount + ')',
                      )
                    : null,
                  scopeAwaitingCount > 1
                    ? h(
                        'button',
                        {
                          type: 'button',
                          className: 'dshtb-qbtn-act ok',
                          title: '一键验收当前视图内全部 AI 已完成条目',
                          onClick: handleVerifyAllDone,
                        },
                        Icons.verify(12),
                        '全部验收 (' + scopeAwaitingCount + ')',
                      )
                    : null,
                ),
              ),
              // Scrollable task list + completed list
              h(
                'div',
                { key: 'scroll', className: 'dshtb-scroll' },
                openRowCount === 0
                  ? h(
                      'div',
                      { className: 'dshtb-empty' },
                      needle !== '' || statusFilter !== 'all'
                        ? '没有符合当前筛选条件的待办'
                        : completed.length > 0
                          ? '待办已全部清空（已验收条目在下方）'
                          : filter === 'session'
                            ? '当前会话还没有待办，在上方输入或用 /todo 拆分长任务'
                            : filter === 'dir'
                              ? '当前目录还没有待办'
                              : '待办板为空',
                    )
                  : boxes.map((box) =>
                      h(
                        'section',
                        { key: 'box-' + box.mapKey },
                        // In single-session view with only current session box, hide redundant box header unless dragging or orphan
                        boxes.length > 1 || filter !== 'session' || box.isOrphan || dragId !== ''
                          ? h(
                              'div',
                              {
                                className:
                                  'dshtb-group' +
                                  (overBoxKey === box.mapKey && dragId !== '' ? ' drop-over' : ''),
                                title: box.isOrphan
                                  ? '原父容器已失效，可在行菜单点击「移入当前会话」'
                                  : '拖待办到这里可将其交由此会话执行',
                                onDragOver: (e) => {
                                  if (box.isOrphan) return
                                  e.preventDefault()
                                  if (overBoxKey !== box.mapKey) setOverBoxKey(box.mapKey)
                                },
                                onDragLeave: () => {
                                  if (overBoxKey === box.mapKey) setOverBoxKey('')
                                },
                                onDrop: (e) => {
                                  e.preventDefault()
                                  if (!box.isOrphan) handleDropOnBox(box.key)
                                },
                              },
                              h('span', { className: 'dshtb-group-name' }, boxLabel(box)),
                              h('span', { className: 'dshtb-group-line' }),
                              !box.isOrphan && box.key !== currentId && bridge.openSession
                                ? h(
                                    'button',
                                    {
                                      type: 'button',
                                      className: 'dshtb-group-jump',
                                      title: '切换到该会话',
                                      onClick: () => bridge.openSession(box.key),
                                    },
                                    Icons.jump(11),
                                    '跳转',
                                  )
                                : null,
                            )
                          : null,
                        box.entries.length === 0
                          ? h('div', { className: 'dshtb-boxempty' }, '这个会话还没有待办')
                          : box.entries.map((entry) => {
                              const pos = flatVisibleIds.indexOf(entry.todo.id)
                              const showDir =
                                filter === 'all' || (cwdKey !== '' && entry.todo.dir !== cwdKey)
                              return h(TodoRow, {
                                key: entry.todo.id,
                                todo: entry.todo,
                                completed: false,
                                depth: entry.depth,
                                showDirBadge: showDir,
                                currentId,
                                isFirst: pos <= 0,
                                isLast: pos < 0 || pos >= flatVisibleIds.length - 1,
                                hasParent: entry.todo.runIn && entry.todo.runIn.kind === 'after',
                                dragId,
                                dropTarget,
                                menuOpen: openMenuId === entry.todo.id,
                                onToggleMenu: (id) => setOpenMenuId((cur) => (cur === id ? '' : id)),
                                onCloseMenu: () => setOpenMenuId(''),
                                onPatch: handlePatch,
                                onRun: handleRun,
                                onRemove: handleRemove,
                                onMoveStep: handleMoveStep,
                                onOpenSession: bridge.openSession,
                                onViewImage: setViewing,
                                onDragStart: setDragId,
                                onDragOverZone: (id, zone) =>
                                  setDropTarget((cur) =>
                                    cur !== null && cur.id === id && cur.zone === zone ? cur : { id, zone },
                                  ),
                                onDropZone: handleDropZone,
                                onDragEnd: clearDrag,
                                onAppendImages: handleAppendImages,
                                busy,
                              })
                            }),
                      ),
                    ),
                // Completed section
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dshtb-sect',
                    'aria-expanded': sections.done ? 'true' : 'false',
                    onClick: () =>
                      setSections((cur) => {
                        const next = { ...cur, done: !cur.done }
                        saveSections(next)
                        return next
                      }),
                  },
                  sections.done ? Icons.chevronDown(12) : Icons.chevronRight(12),
                  '已完成 ' + completed.length,
                ),
                sections.done
                  ? completed.length === 0
                    ? h('div', { className: 'dshtb-doneempty' }, '还没有已验收的待办。点击「验收」即可归档到这里。')
                    : completed.map((todo) =>
                        h(TodoRow, {
                          key: todo.id,
                          todo,
                          completed: true,
                          depth: 0,
                          showDirBadge: filter === 'all',
                          currentId,
                          isFirst: true,
                          isLast: true,
                          hasParent: false,
                          dragId: '',
                          dropTarget: null,
                          menuOpen: openMenuId === todo.id,
                          onToggleMenu: (id) => setOpenMenuId((cur) => (cur === id ? '' : id)),
                          onCloseMenu: () => setOpenMenuId(''),
                          onPatch: handlePatch,
                          onRun: handleRun,
                          onRemove: handleRemove,
                          onMoveStep: () => {},
                          onOpenSession: bridge.openSession,
                          onViewImage: setViewing,
                          onDragStart: () => {},
                          onDragOverZone: () => {},
                          onDropZone: () => {},
                          onDragEnd: () => {},
                          onAppendImages: handleAppendImages,
                          busy,
                        }),
                      )
                  : null,
              ),
            ],

      // Undo toast & error bars
      h(UndoToast, { toast, onUndo: handleUndo, onDismiss: () => setToast(null) }),
      err !== ''
        ? h(
            'div',
            { className: 'dshtb-err', role: 'alert' },
            h('span', { style: { flex: 1 } }, err),
            h(
              'button',
              {
                type: 'button',
                className: 'dshtb-ic',
                'aria-label': '关闭错误提示',
                onClick: () => setErr(''),
              },
              Icons.close(10),
            ),
          )
        : null,
      data && data.storageError ? h('div', { className: 'dshtb-err', role: 'alert' }, data.storageError) : null,

      // Clean footer (Cordis DOM hijack removed!)
      page === 'board'
        ? h(
            'footer',
            { className: 'dshtb-foot' },
            h('span', {
              className: 'dshtb-live-dot' + (sseLive ? ' on' : ''),
              title: sseLive ? '实时事件流已连接' : '轮询同步中',
            }),
            h('span', { title: '插件客户端构建版本' }, 'v' + BUILD),
            h('span', { className: 'dshtb-sp' }),
            verifiedCount > 0
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dshtb-link',
                    title: '删除全部已验收条目（支持撤销）',
                    onClick: handleClearVerified,
                  },
                  '清理已验收 ' + verifiedCount,
                )
              : null,
          )
        : null,

      !docked
        ? h('div', {
            className: 'dshtb-resize',
            title: '拖动缩放 · 双击还原默认尺寸',
            onPointerDown: beginResize,
            onPointerMove: movePointer,
            onPointerUp: endPointer,
            onPointerCancel: endPointer,
            onDoubleClick: resetLayout,
          })
        : null,
      h(Lightbox, { image: viewing, onClose: () => setViewing(null) }),
    ),
  )
}

// ===== 11-entry.js =====
// Plugin client entry: layered style injection, floating shell.overlay host,
// optional DSH 0.2.2 Right Sidebar docking, uiWorkspace session jump, and shortcuts.

const hostBridge = {
  openSession: null,
  sidebarAvailable: false,
  openSidebarTab: null,
  closeSidebarTab: null,
  dockedMountedCount: 0,
  listeners: new Set(),
  shortcutListeners: new Set(),
  dockSyncListeners: new Set(),
}

function emitBridge() {
  for (const fn of hostBridge.listeners) {
    try {
      fn()
    } catch (e) {
      /* ignore */
    }
  }
}

function notifyDockModeChange(mode) {
  for (const fn of hostBridge.dockSyncListeners) {
    try {
      fn(mode)
    } catch (e) {
      /* ignore */
    }
  }
}

function subscribeUiBus({ onShortcut, onDockSync }) {
  if (typeof onShortcut === 'function') hostBridge.shortcutListeners.add(onShortcut)
  if (typeof onDockSync === 'function') hostBridge.dockSyncListeners.add(onDockSync)
  return () => {
    if (typeof onShortcut === 'function') hostBridge.shortcutListeners.delete(onShortcut)
    if (typeof onDockSync === 'function') hostBridge.dockSyncListeners.delete(onDockSync)
  }
}

function useHostBridge() {
  const [, setTick] = React.useState(0)
  React.useEffect(() => {
    const bump = () => setTick((n) => n + 1)
    hostBridge.listeners.add(bump)
    return () => {
      hostBridge.listeners.delete(bump)
    }
  }, [])
  return hostBridge
}

/**
 * Floating overlay wrapper: hides automatically while a docked right-sidebar
 * TODO tab is mounted and the user's preferred mode is `sidebar`, avoiding
 * duplicate panels on screen.
 */
function FloatingTodoBoardHost(props) {
  const bridge = useHostBridge()
  const [dockMode, setDockMode] = React.useState(loadDockMode)

  React.useEffect(() => {
    return subscribeUiBus({ onDockSync: setDockMode })
  }, [])

  if (dockMode === 'sidebar' && bridge.dockedMountedCount > 0) {
    return null
  }
  return h(TodoBoard, Object.assign({}, props, { docked: false }))
}

/**
 * Native DSH 0.2.2 Right Sidebar tab body wrapper.
 */
function DockedTodoBoardHost(props) {
  React.useEffect(() => {
    hostBridge.dockedMountedCount += 1
    emitBridge()
    return () => {
      hostBridge.dockedMountedCount = Math.max(0, hostBridge.dockedMountedCount - 1)
      emitBridge()
    }
  }, [])
  return h(TodoBoard, Object.assign({}, props, { docked: true }))
}

function DockedTodoBoardTitle() {
  return h(
    React.Fragment,
    null,
    h('span', { style: { display: 'inline-flex', marginRight: '5px', verticalAlign: 'middle' } }, Icons.logo(14)),
    'TODO 板',
  )
}

exports.name = 'dsh-todo-board'
exports.inject = ['slots']

exports.apply = function apply(ctx) {
  // Single layered stylesheet with data-plugin ownership tag.
  ctx.effect(
    () => {
      const style = document.createElement('style')
      style.setAttribute('data-dsh-todo-board', '')
      style.setAttribute('data-plugin', 'dsh-todo-board')
      style.textContent = CSS
      document.head.appendChild(style)
      return () => style.remove()
    },
    'dsh-todo-board: styles',
  )

  // Always register floating overlay so the plugin works on every DSH version & viewport.
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      { name: 'shell.overlay', id: 'todo-board', order: 40, label: 'TODO 板' },
      FloatingTodoBoardHost,
    ),
  )

  // Optional: click-to-jump to target session via uiWorkspace (DSH 0.2.2+).
  if (typeof ctx.inject === 'function') {
    ctx.inject(['uiWorkspace'], (wsCtx) => {
      const ws = wsCtx.uiWorkspace || (typeof wsCtx.get === 'function' ? wsCtx.get('uiWorkspace') : undefined)
      if (!ws || typeof ws.openSession !== 'function') return
      wsCtx.effect(() => {
        hostBridge.openSession = (sessionId) => {
          try {
            ws.openSession(sessionId)
          } catch (e) {
            /* session no longer openable */
          }
        }
        emitBridge()
        return () => {
          hostBridge.openSession = null
          emitBridge()
        }
      }, 'dsh-todo-board: uiWorkspace bridge')
    })

    // Optional: native Right Sidebar DockKit tab (DSH 0.2.2+).
    ctx.inject(['sidebarRightTabs', 'sidebarRight'], (srCtx) => {
      const tabs = srCtx.sidebarRightTabs || (typeof srCtx.get === 'function' ? srCtx.get('sidebarRightTabs') : undefined)
      const controller = srCtx.sidebarRight || (typeof srCtx.get === 'function' ? srCtx.get('sidebarRight') : undefined)
      if (!tabs || typeof tabs.register !== 'function' || !controller) return

      srCtx.effect(() => {
        hostBridge.sidebarAvailable = true
        hostBridge.openSidebarTab = (sessionId) => {
          try {
            if (sessionId && typeof controller.openTabIn === 'function') {
              controller.openTabIn(sessionId, SIDEBAR_TAB_KIND)
              if (typeof controller.isExpanded === 'function' && !controller.isExpanded() && typeof controller.toggleExpanded === 'function') {
                controller.toggleExpanded()
              }
              return true
            }
            if (typeof controller.openTab === 'function') {
              controller.openTab(SIDEBAR_TAB_KIND)
              return true
            }
            return false
          } catch (e) {
            return false
          }
        }
        hostBridge.closeSidebarTab = (sessionId) => {
          try {
            if (!sessionId || typeof controller.tabsIn !== 'function' || typeof controller.closeIn !== 'function') return
            const list = controller.tabsIn(sessionId)
            for (const tab of list) {
              if (tab.kind === SIDEBAR_TAB_KIND) controller.closeIn(sessionId, tab.id)
            }
          } catch (e) {
            /* ignore */
          }
        }
        emitBridge()
        return () => {
          hostBridge.sidebarAvailable = false
          hostBridge.openSidebarTab = null
          hostBridge.closeSidebarTab = null
          emitBridge()
        }
      }, 'dsh-todo-board: sidebarRight bridge')

      srCtx.effect(
        () =>
          tabs.register({
            id: SIDEBAR_TAB_ID,
            kind: SIDEBAR_TAB_KIND,
            multiple: false,
            keepMounted: false,
            title: () => 'TODO 板',
            guide: [
              {
                id: 'todo-board',
                commandId: 'todo-board.toggle',
                order: 40,
                title: () => 'TODO 板',
                description: () => '跨会话待办队列、自动接续与验收板',
                icon: TodoBoardGuideIcon,
              },
            ],
          }),
        'dsh-todo-board: sidebarRight tab type',
      )

      srCtx.effect(
        () =>
          srCtx.slots.inject('sidebar.right.pane.tab', () =>
            srCtx.slots.register(
              { name: 'sidebar.right.pane.tab', key: SIDEBAR_TAB_ID },
              DockedTodoBoardHost,
            ),
          ),
        'dsh-todo-board: sidebarRight tab body',
      )

      srCtx.effect(
        () =>
          srCtx.slots.inject('sidebar.right.pane.tab.title', () =>
            srCtx.slots.register(
              { name: 'sidebar.right.pane.tab.title', key: SIDEBAR_TAB_ID },
              DockedTodoBoardTitle,
            ),
          ),
        'dsh-todo-board: sidebarRight tab title',
      )
    })

    // Optional: native keyboard shortcut Alt+Shift+T (DSH 0.2.2+).
    ctx.inject(['shortcuts'], (scCtx) => {
      const shortcuts = scCtx.shortcuts || (typeof scCtx.get === 'function' ? scCtx.get('shortcuts') : undefined)
      if (!shortcuts || typeof shortcuts.register !== 'function') return
      const binding = { code: 'KeyT', modifiers: ['alt', 'shift'] }
      scCtx.effect(
        () =>
          shortcuts.register({
            id: 'todo-board.toggle',
            label: () => '显示 / 隐藏 TODO 板',
            aliases: ['todo', 'todo board', '待办板'],
            defaults: {
              'desktop:macos': binding,
              'desktop:windows': binding,
              'desktop:linux': binding,
              'web:macos': binding,
              'web:windows': binding,
              'web:linux': binding,
            },
            regions: ['page', 'editable', 'terminal'],
            modals: [],
            resolve: () => ({
              status: 'handled',
              run: () => {
                if (loadDockMode() === 'sidebar' && hostBridge.sidebarAvailable && hostBridge.openSidebarTab) {
                  hostBridge.openSidebarTab()
                  return
                }
                for (const fn of hostBridge.shortcutListeners) {
                  try {
                    fn()
                  } catch (e) {
                    /* ignore */
                  }
                }
              },
            }),
          }),
        'dsh-todo-board: shortcut',
      )
    })
  }
}

return module.exports;
} });
