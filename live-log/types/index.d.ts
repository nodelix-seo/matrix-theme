export type LogEntry = {
  id: string
  time: string
  tool: string
  detail: string
  status: 'run' | 'ok' | 'fail'
}

declare module 'claude-code' {
  interface PluginState {
    'live-log': { entries: Shaped<LogEntry[]> }
  }
}
