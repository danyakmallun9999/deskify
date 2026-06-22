/**
 * prompts.js
 * Interactive keyboard prompts for the deskify CLI.
 */

const readline = require('readline');
const os = require('os');
const { colors } = require('./colors');

function expandHome(pathStr) {
  if (!pathStr) return '';
  if (pathStr.startsWith('~/') || pathStr === '~') {
    return pathStr.replace('~', os.homedir());
  }
  return pathStr;
}

function ask(questionText, defaultValue = '') {
  return new Promise((resolve, reject) => {
    const prompt = defaultValue 
      ? `${colors.bright}${questionText}${colors.reset} ${colors.dim}(default: ${defaultValue})${colors.reset}: `
      : `${colors.bright}${questionText}${colors.reset}: `;
      
    process.stdout.write(prompt);
    
    let buffer = '';
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    readline.emitKeypressEvents(process.stdin, rl);
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    
    function onKeypress(str, key) {
      if (key) {
        if (key.name === 'escape') {
          cleanup();
          reject(new Error('ESC'));
          return;
        }
        if (key.ctrl && key.name === 'c') {
          cleanup();
          process.stdout.write('\n');
          process.exit(0);
        }
        if (key.name === 'return' || key.name === 'enter') {
          cleanup();
          process.stdout.write('\n');
          resolve(buffer.trim() || defaultValue);
          return;
        }
        if (key.name === 'backspace') {
          if (buffer.length > 0) {
            buffer = buffer.slice(0, -1);
            process.stdout.write('\r\x1B[2K');
            process.stdout.write(prompt + buffer);
          }
          return;
        }
      }
      
      if (str && str.length === 1 && !key.ctrl && !key.meta) {
        buffer += str;
        process.stdout.write(str);
      }
    }
    
    function cleanup() {
      process.stdin.removeListener('keypress', onKeypress);
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(false);
      }
      rl.close();
    }
    
    process.stdin.on('keypress', onKeypress);
  });
}

async function askYesNo(questionText, defaultYes = true) {
  const defaultStr = defaultYes ? 'Y/n' : 'y/N';
  const answer = await ask(`${questionText} (${defaultStr})`);
  if (!answer) return defaultYes;
  return answer.toLowerCase().startsWith('y');
}

function selectOption(questionText, options, defaultIndex = 0) {
  return new Promise((resolve) => {
    let selectedIndex = defaultIndex;
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    readline.emitKeypressEvents(process.stdin, rl);
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    
    process.stdout.write('\x1B[?25l');

    function renderMenu() {
      console.log(`\n${colors.bright}${colors.cyan}❯${colors.reset} ${colors.bright}${questionText}${colors.reset}`);
      options.forEach((opt, idx) => {
        if (idx === selectedIndex) {
          console.log(`  ${colors.cyan}${colors.bright}❯ ${opt}${colors.reset}`);
        } else {
          console.log(`    ${colors.dim}${opt}${colors.reset}`);
        }
      });
    }

    renderMenu();

    function onKeypress(str, key) {
      const linesToMove = options.length + 2;
      process.stdout.write(`\x1B[${linesToMove}A`);
      for (let i = 0; i < linesToMove; i++) {
        process.stdout.write('\x1B[2K\n');
      }
      process.stdout.write(`\x1B[${linesToMove}A`);

      if (key) {
        if (key.name === 'up') {
          selectedIndex = (selectedIndex - 1 + options.length) % options.length;
        } else if (key.name === 'down') {
          selectedIndex = (selectedIndex + 1) % options.length;
        } else if (key.name === 'return' || key.name === 'enter') {
          cleanup();
          resolve(selectedIndex);
          return;
        } else if (key.name === 'escape') {
          cleanup();
          resolve(options.length - 1);
          return;
        } else if (key.ctrl && key.name === 'c') {
          cleanup();
          process.stdout.write('\n');
          process.exit(0);
        }
      }
      renderMenu();
    }

    function cleanup() {
      process.stdin.removeListener('keypress', onKeypress);
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(false);
      }
      process.stdout.write('\x1B[?25h');
      rl.close();
      
      const linesToMove = options.length + 2;
      process.stdout.write(`\x1B[${linesToMove}A`);
      for (let i = 0; i < linesToMove; i++) {
        process.stdout.write('\x1B[2K\n');
      }
      process.stdout.write(`\x1B[${linesToMove}A`);
    }

    process.stdin.on('keypress', onKeypress);
  });
}

async function waitForKey() {
  try {
    await ask('Press Enter to return to the Main Menu...');
  } catch (e) {
    // Silently consume ESC or any other rejection to return to main menu
  }
}

module.exports = {
  expandHome,
  ask,
  askYesNo,
  selectOption,
  waitForKey
};
