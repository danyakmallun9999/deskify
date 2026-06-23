/**
 * create.js
 * Application packaging build flow for the deskify CLI.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const { colors, log } = require('../utils/colors');
const { expandHome, ask, askYesNo } = require('../utils/prompts');
const { parseUrlDetails, downloadFaviconFlow } = require('../utils/favicon');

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

async function createFlow(hasDesktopUtils, existingConfig = null) {
  console.clear();
  printHeader();
  if (existingConfig) {
    log.bold(`--- Edit/Update Desktop Application: ${existingConfig.appName} ---`);
  } else {
    log.bold('--- Create a New Desktop Application ---');
  }
  console.log('');

  let defaultTargetUrl = existingConfig ? existingConfig.url : '';
  let defaultAppName = existingConfig ? existingConfig.appName : '';
  let defaultPersist = existingConfig ? existingConfig.persist : true;
  let defaultInternalUrls = existingConfig ? existingConfig.internalUrls : '';
  let defaultWidth = existingConfig ? existingConfig.width : '1200';
  let defaultHeight = existingConfig ? existingConfig.height : '800';
  let defaultInstallPath = existingConfig ? path.dirname(existingConfig.appFolder) : '~/Apps';
  let defaultNoSandbox = existingConfig ? existingConfig.noSandbox : false;

  let targetUrl = '';
  let appName = '';
  let iconPath = '';
  let persistSession = true;
  let internalUrlsRegex = '';
  let width = '1200';
  let height = '800';
  let installPath = '';
  let noSandbox = false;

  try {
    let targetUrlInput = '';
    while (!targetUrlInput) {
      targetUrlInput = await ask('Enter Website URL (e.g., https://nextcloud.com)', defaultTargetUrl);
      if (!targetUrlInput) {
        log.error('URL cannot be empty. Please try again.');
      }
    }

    const urlDetails = parseUrlDetails(targetUrlInput);
    targetUrl = urlDetails.cleanUrl;
    
    log.info(`Parsed Target URL: ${colors.bright}${targetUrl}${colors.reset}`);

    appName = await ask('Enter Application Name', defaultAppName || urlDetails.nameDefault);

    const useFavicon = await askYesNo('Download and use website favicon as app icon?', true);
    
    if (useFavicon) {
      const tempIconDir = path.join(os.tmpdir(), 'deskify');
      if (!fs.existsSync(tempIconDir)) {
        fs.mkdirSync(tempIconDir, { recursive: true });
      }
      const tempIconPath = path.join(tempIconDir, `${appName.toLowerCase()}_favicon.png`);
      
      const success = await downloadFaviconFlow(targetUrl, urlDetails.hostname, tempIconPath);
      
      if (success) {
        iconPath = tempIconPath;
      }
    } else {
      const localIcon = await ask('Enter local PNG icon file path (leave empty for none)');
      if (localIcon) {
        const expandedIconPath = expandHome(localIcon);
        if (fs.existsSync(expandedIconPath)) {
          iconPath = expandedIconPath;
        } else {
          log.warn(`File "${localIcon}" not found. Fallback to default Electron icon.`);
        }
      }
    }

    persistSession = await askYesNo('Persist session cookies, local storage, and cache?', defaultPersist);
    internalUrlsRegex = await ask('Internal URL pattern regex', defaultInternalUrls || urlDetails.regexDefault);
    width = await ask('Window width (pixels)', defaultWidth);
    height = await ask('Window height (pixels)', defaultHeight);
    noSandbox = await askYesNo('Disable Chromium sandbox (avoids requiring sudo)?', defaultNoSandbox);

    const installPathInput = await ask('Installation directory', defaultInstallPath);
    installPath = expandHome(installPathInput);

    console.log(`\n${colors.bright}--- Build Configuration Summary ---${colors.reset}`);
    console.log(`App Name:      ${colors.green}${appName}${colors.reset}`);
    console.log(`Target URL:    ${targetUrl}`);
    console.log(`Persist:       ${persistSession ? 'Yes' : 'No'}`);
    console.log(`Internal URLs: ${internalUrlsRegex}`);
    console.log(`Dimensions:    ${width}x${height}`);
    console.log(`Disable Sandbox: ${noSandbox ? 'Yes (Sudo-free)' : 'No (Requires Sudo)'}`);
    console.log(`Install Dir:   ${installPath}`);
    if (iconPath) {
      console.log(`Icon Path:     ${iconPath}`);
    }
    console.log(`${colors.dim}------------------------------------${colors.reset}\n`);

    const proceed = await askYesNo('Proceed with build?', true);
    if (!proceed) {
      log.warn('Build aborted by user.');
      return { success: false, cancelled: true };
    }
  } catch (e) {
    if (e.message === 'ESC') {
      log.warn('\nBuild cancelled by user (ESC pressed). Returning to Main Menu...');
      return { success: false, cancelled: true };
    }
    throw e;
  }

  // Deleting the existing application folder before rebuild to avoid folder name collisions
  if (existingConfig && existingConfig.appFolder && fs.existsSync(existingConfig.appFolder)) {
    log.info(`Deleting existing application folder for update: ${existingConfig.appFolder}`);
    try {
      fs.rmSync(existingConfig.appFolder, { recursive: true, force: true });
    } catch (e) {
      log.warn(`Could not delete existing folder: ${e.message}`);
    }
  }

  if (!fs.existsSync(installPath)) {
    log.info(`Creating installation directory: ${installPath}`);
    fs.mkdirSync(installPath, { recursive: true });
  }

  log.bold('\n[1/4] Running Nativefier compiler...');
  
  const args = [
    'nativefier',
    targetUrl,
    installPath,
    '--name', appName,
    '--width', `${width}px`,
    '--height', `${height}px`,
    '--internal-urls', internalUrlsRegex
  ];

  if (persistSession) {
    args.push('--persist');
  }

  if (iconPath) {
    args.push('--icon', iconPath);
  }

  log.info(`Running command: npx ${args.join(' ')}`);

  try {
    execSync(`npx -y ${args.map(a => `"${a}"`).join(' ')}`, { stdio: 'inherit' });
    log.success('Nativefier compile completed!');
  } catch (error) {
    log.error('Nativefier failed to compile the application.');
    console.error(error.message);
    return { success: false };
  }

  log.bold('\n[2/4] Locating generated application folder...');
  const files = fs.readdirSync(installPath);
  const targetDirName = files.find(f => {
    const isDir = fs.statSync(path.join(installPath, f)).isDirectory();
    return isDir && f.toLowerCase().includes('linux-x64') && f.toLowerCase().includes(appName.toLowerCase());
  });

  if (!targetDirName) {
    log.error(`Could not locate the generated application directory in ${installPath}.`);
    log.info(`Available folders: ${files.join(', ')}`);
    return { success: false };
  }

  const appFolder = path.join(installPath, targetDirName);
  log.success(`Located folder at: ${appFolder}`);

  const destIconPath = path.join(appFolder, 'icon.png');
  if (iconPath && !fs.existsSync(destIconPath)) {
    try {
      fs.copyFileSync(iconPath, destIconPath);
      log.info(`Copied application icon to: ${destIconPath}`);
    } catch (e) {
      log.warn(`Could not copy icon to root: ${e.message}`);
    }
  }

  try {
    fs.chmodSync(appFolder, 0o755);
    if (fs.existsSync(destIconPath)) {
      fs.chmodSync(destIconPath, 0o644);
      try {
        execSync('command -v convert', { stdio: 'ignore' });
        log.info('Optimizing icon resolution (resizing to 256x256)...');
        execSync(`convert "${destIconPath}" -resize 256x256 "${destIconPath}"`, { stdio: 'ignore' });
        log.success('Icon optimized and resized successfully!');
      } catch (e) {}
    }
  } catch (e) {
    log.warn(`Could not adjust permissions on folder/icon: ${e.message}`);
  }

  log.bold('\n[3/4] Resolving Linux window class (StartupWMClass)...');
  const pkgPath = path.join(appFolder, 'resources', 'app', 'package.json');
  let startupWMClass = appName;
  let packageJsonName = '';

  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      packageJsonName = pkg.name;
      log.info(`Found internal app ID in package.json: ${colors.bright}${packageJsonName}${colors.reset}`);
      startupWMClass = packageJsonName;
      log.success(`Calculated StartupWMClass: ${colors.bright}${startupWMClass}${colors.reset}`);
    } catch (e) {
      log.warn(`Could not parse internal package.json: ${e.message}. Using app name fallback.`);
    }
  } else {
    log.warn('Could not find internal package.json. StartupWMClass might be inaccurate.');
  }

  if (noSandbox) {
    log.info('\n[4/4] Skipping chrome-sandbox permissions adjustment (sandbox disabled)...');
  } else {
    log.bold('\n[4/4] Setting up sandbox execution permissions (requires sudo)...');
    const chromeSandboxPath = path.join(appFolder, 'chrome-sandbox');
    if (fs.existsSync(chromeSandboxPath)) {
      log.info(`Applying root ownership and SUID bit to: ${chromeSandboxPath}`);
      try {
        execSync(`sudo chown root:root "${chromeSandboxPath}" && sudo chmod 4755 "${chromeSandboxPath}"`, { stdio: 'inherit' });
        log.success('Sandbox permissions applied successfully!');
      } catch (e) {
        log.error('Failed to configure chrome-sandbox permissions.');
        log.info('You may need to run this command manually:');
        console.log(`  sudo chown root:root "${chromeSandboxPath}" && sudo chmod 4755 "${chromeSandboxPath}"`);
      }
    } else {
      log.warn('chrome-sandbox file not found in build directory. Skipping permission adjustment.');
    }
  }

  log.bold('\n[5/5] Generating Desktop Shortcut launcher...');
  const desktopEntriesDir = expandHome('~/.local/share/applications');
  if (!fs.existsSync(desktopEntriesDir)) {
    fs.mkdirSync(desktopEntriesDir, { recursive: true });
  }

  // Delete the old desktop shortcut if updating to avoid leftovers (e.g. if the name changed)
  if (existingConfig && existingConfig.filePath && fs.existsSync(existingConfig.filePath)) {
    try {
      fs.unlinkSync(existingConfig.filePath);
      log.info(`Cleaned up old desktop shortcut: ${existingConfig.filePath}`);
    } catch (e) {
      log.warn(`Could not delete old desktop shortcut: ${e.message}`);
    }
  }

  const desktopFilePath = path.join(desktopEntriesDir, `${appName.replace(/\s+/g, '')}.desktop`);
  const execPath = path.join(appFolder, appName);
  const finalIconPath = fs.existsSync(destIconPath) ? destIconPath : (iconPath || 'electron');

  const desktopContent = `[Desktop Entry]
Name=${appName}
Comment=${appName} Web Desktop App
Exec=${execPath}${noSandbox ? ' --no-sandbox' : ''}
Icon=${finalIconPath}
Terminal=false
Type=Application
Categories=Network;WebBrowser;Application;
StartupWMClass=${startupWMClass}
X-Generated-By=deskify
X-Deskify-URL=${targetUrl}
X-Deskify-Width=${width}
X-Deskify-Height=${height}
X-Deskify-Persist=${persistSession}
X-Deskify-NoSandbox=${noSandbox}
X-Deskify-InternalUrls=${internalUrlsRegex}
`;

  try {
    fs.writeFileSync(desktopFilePath, desktopContent, 'utf8');
    fs.chmodSync(desktopFilePath, 0o755);
    log.success(`Shortcut created successfully at: ${desktopFilePath}`);

    if (hasDesktopUtils) {
      log.info('Updating local desktop shortcut registry database...');
      execSync(`update-desktop-database "${desktopEntriesDir}"`, { stdio: 'ignore' });
      log.success('Desktop shortcuts database updated!');
    }
  } catch (e) {
    log.error(`Failed to write desktop launcher: ${e.message}`);
  }

  if (useFavicon && iconPath && fs.existsSync(iconPath)) {
    try {
      fs.unlinkSync(iconPath);
    } catch (e) {}
  }

  console.log(`\n${colors.green}${colors.bright}==================================================${colors.reset}`);
  console.log(`${colors.green}${colors.bright} 🎉 CONGRATULATIONS! APP CREATED SUCCESSFULLY 🎉${colors.reset}`);
  console.log(`${colors.green}${colors.bright}==================================================${colors.reset}`);
  console.log(`App Name:      ${colors.bright}${appName}${colors.reset}`);
  console.log(`Folder Path:   ${colors.cyan}${appFolder}${colors.reset}`);
  console.log(`Shortcut Path: ${colors.cyan}${desktopFilePath}${colors.reset}`);
  console.log(`WM_Class ID:   ${colors.magenta}${startupWMClass}${colors.reset}`);
  console.log(`\nYou can now search for "${appName}" in your Linux App menu! 🚀\n`);
  return { success: true };
}

module.exports = {
  createFlow
};
