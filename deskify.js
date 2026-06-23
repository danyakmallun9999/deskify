#!/usr/bin/env node

/**
 * deskify.js
 * Entry point for the deskify CLI.
 * Author: Antigravity AI
 * License: MIT
 */

const { execSync } = require('child_process');
const { colors, log } = require('./src/utils/colors');
const { selectOption, waitForKey } = require('./src/utils/prompts');
const { startSpinner, stopSpinner } = require('./src/utils/spinner');
const { createFlow } = require('./src/flows/create');
const { manageFlow } = require('./src/flows/manage');
const { uninstallFlow } = require('./src/flows/uninstall');

function printHeader() {
  console.clear();
  console.log(`${colors.cyan}${colors.bright}`);
  console.log(`      _           _   _  __       `);
  console.log(`   __| | ___  ___| |_( )/ _|_   _ `);
  console.log(`  / _\` |/ _ \\/ __| |/ /| |_| | | |`);
  console.log(` | (_| |  __/\\__ \\    <|  _| |_| |`);
  console.log(`  \\__,_|\\___||___/_|\\_\\\\_|  \\__, |`);
  console.log(`                            |___/ `);
  console.log(`   Web to Linux Desktop App Packager${colors.reset}`);
  console.log(`${colors.dim}--------------------------------------------------${colors.reset}\n`);
}

function runPreflightChecks() {
  startSpinner('Running system pre-flight checks...');
  
  try {
    execSync('node -v', { stdio: 'ignore' });
  } catch (e) {
    stopSpinner(false, 'Pre-flight checks failed.');
    log.error('Node.js is not installed or not in PATH.');
    process.exit(1);
  }

  try {
    execSync('npm -v', { stdio: 'ignore' });
  } catch (e) {
    stopSpinner(false, 'Pre-flight checks failed.');
    log.error('NPM is not installed or not in PATH.');
    process.exit(1);
  }

  let hasDesktopUtils = true;
  try {
    execSync('command -v update-desktop-database', { stdio: 'ignore' });
  } catch (e) {
    hasDesktopUtils = false;
  }

  stopSpinner(true, 'Pre-flight checks passed successfully!\n');
  if (!hasDesktopUtils) {
    log.warn('update-desktop-database not found. Shortcuts might not register instantly.');
  }
  return { hasDesktopUtils };
}

async function main() {
  while (true) {
    printHeader();
    const { hasDesktopUtils } = runPreflightChecks();

    const options = [
      'Create a new Desktop App',
      'List & Manage existing Apps',
      'Uninstall an existing App',
      'Exit'
    ];

    const selectedIdx = await selectOption('Deskify Main Menu', options, 0);
    
    if (selectedIdx === 0) {
      try {
        const result = await createFlow(hasDesktopUtils);
        if (result && result.success) {
          await waitForKey();
        } else if (result && result.cancelled) {
          // Return to main menu directly
        } else {
          await waitForKey();
        }
      } catch (e) {
        log.error('An error occurred during application creation:');
        console.error(e);
        await waitForKey();
      }
    } else if (selectedIdx === 1) {
      try {
        await manageFlow(hasDesktopUtils);
      } catch (e) {
        log.error('An error occurred during application management:');
        console.error(e);
        await waitForKey();
      }
    } else if (selectedIdx === 2) {
      try {
        const result = await uninstallFlow(hasDesktopUtils);
        if (result && result.success) {
          await waitForKey();
        } else if (result && result.cancelled) {
          // Return to main menu directly
        } else {
          await waitForKey();
        }
      } catch (e) {
        log.error('An error occurred during application uninstallation:');
        console.error(e);
        await waitForKey();
      }
    } else if (selectedIdx === 3) {
      log.info('Thank you for using Deskify! Goodbye! 👋');
      process.exit(0);
    }
  }
}

main().catch((err) => {
  log.error('An unexpected error occurred during execution:');
  console.error(err);
  process.exit(1);
});
