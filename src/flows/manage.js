/**
 * manage.js
 * Application list and management flow for the deskify CLI.
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const { colors, log } = require('../utils/colors');
const { expandHome, selectOption, askYesNo, waitForKey } = require('../utils/prompts');
const { createFlow } = require('./create');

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

async function getDeskifyApps() {
  const desktopEntriesDir = expandHome('~/.local/share/applications');
  if (!fs.existsSync(desktopEntriesDir)) {
    return [];
  }

  const files = fs.readdirSync(desktopEntriesDir);
  const apps = [];

  for (const file of files) {
    if (file.endsWith('.desktop')) {
      const filePath = path.join(desktopEntriesDir, file);
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        if (content.includes('X-Generated-By=deskify')) {
          const nameMatch = content.match(/^Name=(.+)$/m);
          const execMatch = content.match(/^Exec=(.+)$/m);
          const iconMatch = content.match(/^Icon=(.+)$/m);
          
          const urlMatch = content.match(/^X-Deskify-URL=(.+)$/m);
          const widthMatch = content.match(/^X-Deskify-Width=(.+)$/m);
          const heightMatch = content.match(/^X-Deskify-Height=(.+)$/m);
          const persistMatch = content.match(/^X-Deskify-Persist=(.+)$/m);
          const noSandboxMatch = content.match(/^X-Deskify-NoSandbox=(.+)$/m);
          const internalUrlsMatch = content.match(/^X-Deskify-InternalUrls=(.+)$/m);

          const appName = nameMatch ? nameMatch[1].trim() : file.replace('.desktop', '');
          let execRaw = execMatch ? execMatch[1].trim() : '';
          
          if (execRaw.startsWith('"') && execRaw.endsWith('"')) {
            execRaw = execRaw.slice(1, -1);
          }

          let execPath = execRaw;
          let hasNoSandboxFlag = execRaw.includes('--no-sandbox');
          if (hasNoSandboxFlag) {
            execPath = execRaw.replace('--no-sandbox', '').trim();
          }

          let appFolder = execPath ? path.dirname(execPath) : '';

          apps.push({
            file,
            filePath,
            appName,
            execPath,
            appFolder,
            icon: iconMatch ? iconMatch[1].trim() : '',
            url: urlMatch ? urlMatch[1].trim() : '',
            width: widthMatch ? widthMatch[1].trim() : '1200',
            height: heightMatch ? heightMatch[1].trim() : '800',
            persist: persistMatch ? persistMatch[1].trim() === 'true' : true,
            noSandbox: noSandboxMatch ? noSandboxMatch[1].trim() === 'true' : hasNoSandboxFlag,
            internalUrls: internalUrlsMatch ? internalUrlsMatch[1].trim() : ''
          });
        }
      } catch (e) {}
    }
  }
  return apps;
}

async function uninstallSingleApp(hasDesktopUtils, app) {
  log.warn(`\nAre you sure you want to permanently delete ${colors.red}${app.appName}${colors.reset}?`);
  log.warn('This will delete:');
  log.warn(`  - Shortcut:  ${app.filePath}`);
  if (app.appFolder && fs.existsSync(app.appFolder)) {
    log.warn(`  - App Folder: ${app.appFolder}`);
  }
  console.log('');

  try {
    const confirm = await askYesNo('Confirm uninstallation?', false);
    if (!confirm) {
      log.info('Uninstallation cancelled.');
      return false;
    }
  } catch (e) {
    if (e.message === 'ESC') {
      log.warn('\nUninstallation cancelled by user (ESC pressed).');
      return false;
    }
    throw e;
  }

  try {
    if (fs.existsSync(app.filePath)) {
      fs.unlinkSync(app.filePath);
      log.success(`Deleted shortcut file: ${app.file}`);
    }
  } catch (e) {
    log.error(`Failed to delete shortcut file: ${e.message}`);
  }

  if (app.appFolder && fs.existsSync(app.appFolder)) {
    log.info(`Deleting application files at: ${app.appFolder}...`);
    try {
      fs.rmSync(app.appFolder, { recursive: true, force: true });
      log.success('Application directory deleted successfully!');
    } catch (e) {
      log.error(`Failed to delete directory: ${e.message}`);
      log.info('You may need to run this command manually as root/sudo:');
      console.log(`  sudo rm -rf "${app.appFolder}"`);
    }
  }

  if (hasDesktopUtils) {
    log.info('Updating desktop shortcuts registry database...');
    try {
      const desktopEntriesDir = expandHome('~/.local/share/applications');
      execSync(`update-desktop-database "${desktopEntriesDir}"`, { stdio: 'ignore' });
      log.success('Desktop shortcuts database updated!');
    } catch (e) {}
  }

  log.success(`\n🎉 ${app.appName} has been uninstalled successfully! 🗑️\n`);
  return true;
}

async function manageSingleApp(hasDesktopUtils, app) {
  while (true) {
    console.clear();
    printHeader();
    log.bold(`--- Application: ${app.appName} ---`);
    console.log('');
    console.log(`Name:        ${colors.bright}${app.appName}${colors.reset}`);
    console.log(`URL:         ${colors.cyan}${app.url || 'N/A'}${colors.reset}`);
    console.log(`Sandbox:     ${app.noSandbox ? colors.green + 'Disabled (Sudo-free)' : colors.yellow + 'Enabled (Requires Sudo setup)'}${colors.reset}`);
    console.log(`Persist:     ${app.persist ? 'Yes' : 'No'}`);
    console.log(`Window Size: ${app.width}x${app.height}`);
    console.log(`Folder:      ${app.appFolder}`);
    console.log(`Shortcut:    ${app.filePath}`);
    console.log('');

    const options = [
      'Launch Application',
      'Edit / Update Configuration',
      'Uninstall Application',
      'Back to List'
    ];

    const selectedIdx = await selectOption('Choose action', options, 0);

    if (selectedIdx === 0) {
      log.info(`Launching ${app.appName} in background...`);
      try {
        const runExec = app.noSandbox ? `"${app.execPath}" --no-sandbox` : `"${app.execPath}"`;
        const child = spawn(runExec, [], {
          shell: true,
          detached: true,
          stdio: 'ignore'
        });
        child.unref();
        log.success('Launched successfully!');
        await new Promise(r => setTimeout(r, 1500));
      } catch (e) {
        log.error(`Failed to launch application: ${e.message}`);
        await waitForKey();
      }
    } else if (selectedIdx === 1) {
      const result = await createFlow(hasDesktopUtils, app);
      if (result && result.success) {
        const refreshedApps = await getDeskifyApps();
        const updated = refreshedApps.find(a => a.filePath === app.filePath || a.appName === app.appName);
        if (updated) {
          app = updated;
        } else {
          return; 
        }
        await waitForKey();
      }
    } else if (selectedIdx === 2) {
      const success = await uninstallSingleApp(hasDesktopUtils, app);
      if (success) {
        await waitForKey();
        return; 
      }
    } else if (selectedIdx === 3) {
      return; 
    }
  }
}

async function manageFlow(hasDesktopUtils) {
  while (true) {
    console.clear();
    printHeader();
    log.bold('--- List & Manage Existing Applications ---');
    console.log('');

    const apps = await getDeskifyApps();

    if (apps.length === 0) {
      log.info('No applications generated by deskify were found.');
      await waitForKey();
      return;
    }

    const options = apps.map(app => `${app.appName} ${colors.dim}(${app.url || 'No URL stored'})${colors.reset}`);
    options.push('Back to Main Menu');

    const selectedIdx = await selectOption('Select an application to manage', options, 0);

    if (selectedIdx === options.length - 1) {
      return;
    }

    const targetApp = apps[selectedIdx];
    await manageSingleApp(hasDesktopUtils, targetApp);
  }
}

module.exports = {
  manageFlow
};
