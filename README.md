# Deskify 🚀

[![NPM Version](https://img.shields.io/npm/v/deskify-cli.svg)](https://www.npmjs.com/package/deskify-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D14.0.0-blue.svg)](https://nodejs.org/)
[![Platform](https://img.shields.io/badge/platform-Linux-orange.svg)](#)

An ambitious, interactive, and **zero-dependency** CLI tool designed to effortlessly convert any web page into a native-feeling Linux desktop application using Electron (via Nativefier) in a single command.

```text
      _           _   _  __       
   __| | ___  ___| |_( )/ _|_   _ 
  / _` |/ _ \/ __| |/ /| |_| | | |
 | (_| |  __/\__ \    <|  _| |_| |
  \__,_|\___||___/_|\_\\_|  \__, |
                            |___/ 
   Web to Linux Desktop App Packager
```

---

## 💡 The Problem

Running websites as desktop applications in Linux is fantastic for productivity, but doing it manually via Electron or Nativefier involves a tedious and repetitive sequence:
1. **Compiling**: Running complex CLI arguments for resolution, persisting sessions, and restricting domains.
2. **Permissions Fix**: Electron applications on modern Linux distros fail to start unless the `chrome-sandbox` file is owned by root and given `4755` setuid permissions (due to kernel user-namespace changes).
3. **Shortcut Integration**: Manually writing `.desktop` launch files inside `~/.local/share/applications/` and resolving icons.
4. **The Dash Icon Bug (`StartupWMClass`)**: Nativefier appends a dynamic 6-character hash (e.g. `nextcloud-nativefier-a8e93f`) to the Electron window class (`WM_CLASS`) on compile. If your `.desktop` launcher has an outdated hash, **your launcher icon breaks in the Dash/Dock** (showing a generic gear icon or a duplicate unpinned icon).

**Deskify solves all of these pains automatically in one prompt-driven wizard.**

---

## ✨ Features

- 🖥️ **Interactive Wizard**: No command arguments to memorize. Simply type `deskify` and follow the beautiful, colorized prompts.
- 🔗 **Smart Defaults**: Enter any URL (e.g., `https://panggon.danyakmallun.dev`) and Deskify will automatically extract the app name, domain, and set up domain boundary regexes (`.*panggon\.danyakmallun\.dev.*`) so links inside the app stay inside, and outside links open in your default browser.
- 🎨 **Favicon Auto-Downloader**: Automatically downloads and configures the highest quality favicon from Google APIs to use as the app launcher icon.
- 🔑 **Auto-Sandbox Permission Fix**: Automatically runs `sudo chown root:root` and `sudo chmod 4755` on `chrome-sandbox` inside the interactive terminal, ensuring the app boots successfully.
- 🎯 **Dynamic StartupWMClass Tracking**: Automatically parses the generated `package.json` inside the Electron source code, extracts the unique Nativefier build hash, and writes the correct `StartupWMClass` to ensure application launcher matching in your system app menu and dock.
- 📦 **App Directory Organization**: Moves the generated packages out of your home directory and places them inside a clean `~/Apps` folder (or custom directory).
- ⚡ **Zero-Dependency**: Written purely in native Node.js API. No `node_modules` required to download or run.

---

## 🚀 Quick Start

### 1. Requirements

Ensure you have Node.js and NPM installed on your Linux system. Deskify checks for these on boot.
On Ubuntu/Debian/Mint:
```bash
sudo apt update && sudo apt install -y nodejs npm
```

### 2. Global Installation (Official Release)

Install it globally directly from [npmjs.com](https://www.npmjs.com/package/deskify-cli):
```bash
npm install -g deskify-cli
```

Once installed, simply run it in any directory:
```bash
deskify
```

*Note: If your system throws a "command not found: deskify" error, you can also run it instantly via `npx`:*
```bash
npx deskify-cli
```

### 3. Local Installation / Development

If you want to run or build the project locally from the cloned repository:
```bash
# Clone the repository
git clone https://github.com/<your-username>/deskify.git
cd deskify

# Run locally
node deskify.js

# Or link/install your local build globally
npm install -g .
```

---

## 🛠️ How It Works

```mermaid
graph TD
    A[User Types URL & Name] --> B[Pre-flight Check: Node/NPM/Apt]
    B --> C[Auto-download High-Res Favicon]
    C --> D[Compile Webapp via Nativefier]
    D --> E[Move app package to ~/Apps/]
    E --> F[Parse generated package.json for Name & Hash]
    F --> G[Reconstruct exact StartupWMClass]
    G --> H[Run Sudo chmod/chown on chrome-sandbox]
    H --> I[Generate ~/.local/share/applications/App.desktop]
    I --> J[Run update-desktop-database]
    J --> K[App appears in System Search & Dock with proper icon!]
```

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
