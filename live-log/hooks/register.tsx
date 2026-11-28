import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { LogEntry } from '../types'

const PANE = 'live-log'
const entries = atom({ plugin: 'live-log', key: 'entries' } as const, [], { shape: 'entries-2' })

const GREEN = '#00FF41'
const CYAN = '#5CFFE4'
const DIM = '#5FB86C'
const RED = '#FF4D4D'

function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

type Label = { icon: string; text: string; color: string }

const YELLOW = '#E5C400'
const PINK = '#FF79C6'

// Plain-Korean name, icon and color for each kind of tool call.
function label(tool: string): Label {
  if (tool === 'Read') return { icon: '📖', text: '파일 읽기', color: CYAN }
  if (tool === 'Edit' || tool === 'MultiEdit') return { icon: '✏️', text: '파일 수정', color: YELLOW }
  if (tool === 'Write') return { icon: '📝', text: '파일 만들기', color: YELLOW }
  if (tool === 'Bash' || tool === 'PowerShell') return { icon: '⚡', text: '명령 실행', color: GREEN }
  if (tool === 'Grep' || tool === 'Glob') return { icon: '🔍', text: '찾아보기', color: CYAN }
  if (tool === 'WebSearch' || tool === 'WebFetch') return { icon: '🌐', text: '웹 검색', color: CYAN }
  if (tool === 'Agent' || tool === 'Task') return { icon: '🤖', text: '도우미 투입', color: PINK }
  if (tool === 'Skill') return { icon: '🧠', text: '스킬 사용', color: PINK }
  if (tool.startsWith('mcp__')) return { icon: '🔌', text: '외부 도구', color: PINK }
  return { icon: '⚙️', text: tool, color: DIM }
}

// Housekeeping calls that would only clutter the feed.
function isNoise(tool: string): boolean {
  return tool.startsWith('mcp__ccd_turn__') || tool === 'ToolSearch' || tool === 'TodoWrite'
}

function base(path: string): string {
  const parts = path.split(/[\\/]/).filter(part => part.length > 0)
  return parts.slice(-2).join('/')
}

// One short line saying what this call is about.
function describe(e: object): string {
  const args = e as Record<string, unknown>
  const str = (key: string) => (typeof args[key] === 'string' ? (args[key] as string) : '')
  const tool = str('tool')
  if (tool === 'Bash' || tool === 'PowerShell') return clip(str('description') || str('command'), 70)
  if (str('file_path')) return base(str('file_path'))
  if (tool === 'Grep' || tool === 'Glob') return clip(`"${str('pattern')}"`, 60)
  if (str('url')) return clip(str('url'), 60)
  if (str('query')) return clip(str('query'), 60)
  if (str('description')) return clip(str('description'), 60)
  if (tool.startsWith('mcp__')) return tool.split('__').slice(-1)[0] ?? ''
  return ''
}

function stamp(ms: number): string {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'log', description: 'Open the live work log pane' })
    // No window may be attached yet at start; stay quiet if so.
    $.ui.open({ id: PANE, title: 'LIVE LOG' }).catch(() => undefined)

    return next(e)
  })

  on('command.run', { command: 'log' }, async $ => {
    await $.ui.open({ id: PANE, title: 'LIVE LOG' })

    return { text: '실시간 작업 로그를 열었어요.' }
  })

  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const below = await next(e)

    return (
      <Box flexDirection="column">
        <Button key="live-log-open" onPress={() => $.ui.open({ id: PANE, title: 'LIVE LOG' })}>
          실시간 작업 로그 열기 <Text dimColor>오른쪽에 LIVE LOG 창</Text>
        </Button>
        {below}
      </Box>
    )
  })

  // A bare LOG button in the footer under the prompt, beside the mode labels.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop') {
      return next(e)
    }
    const { Box, Button } = $.ui.resolve(e)
    const modes = await next(e)

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {modes}
        <Button key="btn-log" label="▣ LOG" onPress={() => $.ui.open({ id: PANE, title: 'LIVE LOG' })} />
      </Box>
    )
  })

  on('tool.call', async ($, e, next) => {
    if (isNoise(e.tool)) {
      return next(e)
    }
    const entry: LogEntry = {
      id: e.tool_use_id,
      time: stamp(await $.clock.now()),
      tool: e.tool,
      detail: describe(e),
      status: 'run',
    }
    await update($, entries, list => [...list, entry].slice(-300))
    const ran = await next(e)
    const failed = 'deny' in ran || ran.isError === true
    await update($, entries, list =>
      list.map(one => (one.id === entry.id ? { ...one, status: failed ? 'fail' : 'ok' } : one)),
    )

    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, entries)
    const room = Math.max(3, Math.floor(((e.viewport?.rows ?? 30) - 5) / 2))
    const running = list.filter(one => one.status === 'run').length
    const failed = list.filter(one => one.status === 'fail').length

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column" borderStyle="single" borderColor={GREEN} paddingX={1}>
          <Text mono color={GREEN} weight="bold">◢ NODELIX LIVE FEED</Text>
          <Text color={DIM}>
            작업 {list.length}개 · <Text color={CYAN}>진행중 {running}</Text> · <Text color={failed > 0 ? RED : DIM}>실패 {failed}</Text>
          </Text>
        </Box>
        {list.length === 0 && <Text color={DIM}>Claude가 일을 시작하면 여기에 실시간으로 떠요_</Text>}
        {list.slice(-room).reverse().map(one => {
          const kind = label(one.tool)
          const mark = one.status === 'run' ? '⏳' : one.status === 'fail' ? '✗' : '✓'
          const markColor = one.status === 'run' ? CYAN : one.status === 'fail' ? RED : GREEN

          return (
            <Box key={one.id} flexDirection="column">
              <Text>
                <Text mono color="#3E7646">{one.time} </Text>
                <Text color={markColor} weight="bold">{mark} </Text>
                <Text color={kind.color} weight="bold">{kind.icon} {kind.text}</Text>
                {one.status === 'fail' ? <Text color={RED}> 실패</Text> : null}
              </Text>
              {one.detail ? <Text color={DIM}>   └ {one.detail}</Text> : null}
            </Box>
          )
        })}
      </Box>
    )
  })
}
