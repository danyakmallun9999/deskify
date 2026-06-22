/**
 * colors.js
 * Formatting tokens and utility outputs for the deskify CLI.
 */

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  underline: '\x1b[4m',
  blink: '\x1b[5m',
  reverse: '\x1b[7m',
  hidden: '\x1b[8m',
  
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  
  bgBlack: '\x1b[40m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m'
};

const log = {
  info: (msg) => console.log(`${colors.cyan}info:${colors.reset} ${msg}`),
  success: (msg) => console.log(`${colors.green}success:${colors.reset} ${colors.bright}${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}warning:${colors.reset} ${msg}`),
  error: (msg) => console.error(`${colors.red}error:${colors.reset} ${colors.bright}${msg}${colors.reset}`),
  bold: (msg) => console.log(`${colors.bright}${msg}${colors.reset}`),
  accent: (msg) => console.log(`${colors.magenta}${msg}${colors.reset}`)
};

module.exports = {
  colors,
  log
};
