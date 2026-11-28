// Still HUD backdrop: corner brackets, edge labels, vignette. No motion.
const W = 1600
const H = 900

function bracket(x: number, y: number, dx: number, dy: number): string {
  const L = 46
  return `<path d="M${x} ${y + dy * L}V${y}H${x + dx * L}" fill="none" stroke="#00FF41" stroke-width="2" opacity="0.55"/>`
}

const parts: string[] = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`,
  '<defs>',
  '<radialGradient id="glow" cx="50%" cy="0%" r="70%">',
  '<stop offset="0%" stop-color="#00FF41" stop-opacity="0.10"/>',
  '<stop offset="100%" stop-color="#00FF41" stop-opacity="0"/>',
  '</radialGradient>',
  '<radialGradient id="vig" cx="50%" cy="50%" r="75%">',
  '<stop offset="55%" stop-color="#000000" stop-opacity="0"/>',
  '<stop offset="100%" stop-color="#000000" stop-opacity="0.85"/>',
  '</radialGradient>',
  '</defs>',
  '<style>text{font-family:monospace;font-size:13px;fill:#00FF41;letter-spacing:2px}</style>',
  `<rect width="${W}" height="${H}" fill="#000000"/>`,
  `<rect width="${W}" height="${H}" fill="url(#glow)"/>`,
  '<!-- corner brackets -->',
  bracket(24, 24, 1, 1),
  bracket(W - 24, 24, -1, 1),
  bracket(24, H - 24, 1, -1),
  bracket(W - 24, H - 24, -1, -1),
  '<!-- edge labels -->',
  `<text x="80" y="40" opacity="0.45">SYS://NODELIX.TERMINAL</text>`,
  `<text x="${W - 80}" y="40" opacity="0.45" text-anchor="end">LINK: SECURE // AES-256</text>`,
  `<text x="80" y="${H - 30}" opacity="0.35">NODE 0x7F3A :: UPLINK STABLE</text>`,
  `<text x="${W - 80}" y="${H - 30}" opacity="0.35" text-anchor="end">0x00FF41 // MATRIX.CORE</text>`,
  `<rect width="${W}" height="${H}" fill="url(#vig)"/>`,
  '</svg>',
]

export const HUD: string = parts.join('')
