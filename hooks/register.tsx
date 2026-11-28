import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { HUD } from './hud'
import { makeColors } from './make-colors.js'

// Matrix: near-black surfaces with a faint green tint, neon green accent.
const { theme, problems } = makeColors({
  label: 'Matrix',
  only: 'dark',
  roles: { accent: '#00FF41', danger: '#FF4D4D', success: '#39FF14', warning: '#E5C400', pro: '#00E0A0' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#000000',
        'surface-1': '#000000',
        'surface-2': '#08100A',
        'surface-3': '#0C160E',
        'text-primary': '#D8FFD8',
        'text-secondary': '#8FE89A',
        'text-muted': '#5FB86C',
      },
    },
  },
})

// Hacker mode: still HUD backdrop, all text in code type, glowing user messages.
const HACKER: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'hud', glass: { blur: 0, tint: '#000000', opacity: 0.5 } },
  style: {
    Text: { fontFamily: ['code'], fontSize: 15, lineHeight: 24 },
    Heading: { fontFamily: ['code'], color: '#5CFFE4', fontWeight: 'bold', letterSpacing: 1 },
    UserMessage: {
      fontFamily: ['code'],
      color: '#00FF41',
      backgroundColor: '#03140A',
      borderColor: '#00FF41',
      borderWidth: 1,
      radius: 2,
      padding: 12,
      shadow: { x: 0, y: 0, blur: 12, color: '#00FF4155' },
    },
    AssistantMessage: { color: '#D8FFD8', backgroundColor: '#000000', paddingX: 8 },
    ToolUse: { fontFamily: ['code'], color: '#5FB86C', backgroundColor: '#050A06', radius: 2, paddingX: 8 },
  },
}

// Work mode: still black ground, normal reading type, green kept for accents.
const CALM: ThemeSetArgs = {
  colors: theme,
  backdrop: { color: '#000000' },
  style: {
    Heading: { color: '#5CFFE4', fontWeight: 'bold' },
    UserMessage: { fontFamily: ['code'], color: '#00FF41', backgroundColor: '#03140A', radius: 4, padding: 12 },
    ToolUse: { fontFamily: ['code'], color: '#5FB86C' },
  },
}

const MODE_KEY = 'mode'

async function apply($: EngineInterface, mode: string): Promise<void> {
  const look = mode === 'calm' ? CALM : HACKER
  try {
    // A terminal draws no theme; stay quiet there instead of showing a status line.
    await $.theme.set(look)
  } catch (error) {
    $.ui.log(String(error))
    await $.theme.set({ colors: theme, backdrop: { color: '#000000' } })
  }
}

async function toggle($: EngineInterface): Promise<string> {
  const now = String((await $.store.get(MODE_KEY)) ?? 'calm')
  const mode = now === 'calm' ? 'hacker' : 'calm'
  await $.store.set(MODE_KEY, mode)
  await apply($, mode)

  return mode
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    await $.command.register({
      name: 'matrix',
      description: 'Switch the Matrix look: hacker (HUD frame) or calm (easy on the eyes)',
    })
    // Every session starts in the calm, easy-on-the-eyes mode.
    await $.store.set(MODE_KEY, 'calm')
    await apply($, 'calm')

    return next(e)
  })

  on('command.run', { command: 'matrix' }, async $ => {
    const mode = await toggle($)

    return { text: mode === 'calm' ? '작업 모드: 눈 편한 버전으로 바꿨어요.' : '해커 모드: 시스템 접속 완료.' }
  })

  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const below = await next(e)

    return (
      <Box flexDirection="column">
        <Button key="matrix-toggle" onPress={() => toggle($)}>
          매트릭스 모드 전환 <Text dimColor>해커 모드 / 작업 모드</Text>
        </Button>
        {below}
      </Box>
    )
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={HUD} alt="Still green corner brackets and system labels over black" />
  })
}
