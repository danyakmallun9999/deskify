/**
 * spinner.js
 * Loading spinners for the deskify CLI.
 */

const { colors } = require('./colors');

let spinnerInterval = null;

function startSpinner(msg) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let i = 0;
  process.stdout.write('\x1B[?25l');
  process.stdout.write(`${colors.cyan}${frames[0]}${colors.reset} ${msg}`);
  spinnerInterval = setInterval(() => {
    i = (i + 1) % frames.length;
    process.stdout.write(`\r${colors.cyan}${frames[i]}${colors.reset} ${msg}`);
  }, 80);
}

function stopSpinner(success = true, statusMsg = '') {
  if (spinnerInterval) {
    clearInterval(spinnerInterval);
    spinnerInterval = null;
  }
  process.stdout.write('\r\x1B[2K');
  process.stdout.write('\x1B[?25h');
  
  if (statusMsg) {
    if (success) {
      console.log(`${colors.green}✔${colors.reset} ${statusMsg}`);
    } else {
      console.log(`${colors.red}✖${colors.reset} ${statusMsg}`);
    }
  }
}

module.exports = {
  startSpinner,
  stopSpinner
};
