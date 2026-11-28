import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { LogEntry } from '../types'

const PANE = 'live-log'
const entries = atom({ plugin: 'live-log', key: 'entries' } as const, [], { shape: 'entries-1' })

const GREEN = '#00FF41'
const CYAN = '#5CFFE4'
const DIM = '#5FB86C'
const RED = '#FF4D4D'

function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

// Pull the most telling argument out of a tool call: command, path, pattern, url.
function describe(e: object): string {
  const args = e as Record<string, unknown>
  for (const key of ['command', 'file_path', 'path', 'pattern', 'url', 'query', 'description', 'prompt']) {
    const value = args[key]
    if (typeof value === 'string' && value.length > 0) {
      return clip(value, 90)
    }
  }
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

  // Two small buttons above the prompt: open the log, flip the Matrix mode.
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" justifyContent="flex-end" gap={1}>
        <Button key="btn-log" label="▣ LOG" onPress={() => $.ui.open({ id: PANE, title: 'LIVE LOG' })} />
        <Button key="btn-matrix" label="◐ MATRIX" onPress={() => $.command.run({ command: 'matrix' })} />
      </Box>
    )
  })

  on('tool.call', async ($, e, next) => {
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
    const room = Math.max(4, (e.viewport?.rows ?? 30) - 4)
    const running = list.filter(one => one.status === 'run').length

    return (
      <Box flexDirection="column" gap={0}>
        <Text mono color={GREEN} weight="bold">
          {'>'} NODELIX://LIVE-LOG  [{list.length} ops{running > 0 ? ` · ${running} running` : ''}]
        </Text>
        {list.length === 0 && (
          <Text mono color={DIM}>
            waiting for activity_
          </Text>
        )}
        {list.slice(-room).map(one => (
          <Text key={one.id} mono color={one.status === 'fail' ? RED : one.status === 'run' ? CYAN : DIM}>
            [{one.time}] {one.status === 'run' ? '▶' : one.status === 'fail' ? '✗' : '✓'} {one.tool}
            {one.detail ? `  ${one.detail}` : ''}
          </Text>
        ))}
      </Box>
    )
  })
}
