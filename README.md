# TSW7 Rich Presence

An unofficial Discord Rich Presence app for **Train Sim World 7 (Xbox / Microsoft Store version)**. It reads live information from the local TSW Comm API and displays the detected train, service, speed and nearby location on Discord.

## Features

- Detects the current train and service where available.
- Displays live speed in km/h.
- Uses the player's GPS position for the `Close to ...` status.
- Shows `In Menu` when no train is detected.
- Includes a small Windows desktop app for configuring and starting Rich Presence.
- Automatically searches common Documents locations for `CommAPIKey.txt`; the key is not stored in this repository.

## Requirements

- Windows 10/11, 64-bit
- Train Sim World 7 (Xbox / Microsoft Store version) with its Comm API available
- Discord Desktop
- Node.js (LTS recommended) and npm for source development/building
- WiX Toolset CLI (v4 or newer) and .NET SDK to build the MSI

## Quick start (from source)

1. Install Node.js.
2. Clone this repository.
3. Open PowerShell in the repository folder.
4. Run:

   ```powershell
   npm install
   npm start
   ```

5. Enter your Discord Application ID in the app and click **Rich Presence starten / Start Rich Presence**.
6. The app searches for the TSW `CommAPIKey.txt` automatically. Start TSW7 once and make sure its Comm API is enabled if the key is not found.

## Build the Windows MSI installer

The repository contains the installer source, not a prebuilt installer. Build the MSI on a Windows x64 machine:

1. Install Node.js and the .NET SDK.
2. Install WiX Toolset CLI:

   ```powershell
   dotnet tool install --global wix
   ```

3. Open PowerShell in the repository root.
4. Run:

   ```powershell
   .\installer\build-msi.ps1
   ```

The script packages the Electron app and creates:

`release\installer\TSW7-Rich-Presence-Setup.msi`

The MSI asks Windows Installer for an installation location and creates Start Menu and Desktop shortcuts with the included project icon. The installed app still needs Discord Desktop and a working TSW Comm API. The installer does **not** install TSW7, Discord, or enable the game's Comm API.

## GitHub Releases

Keep this repository source-only. Do not commit `node_modules`, the `release` folder, or the generated `.msi`. Upload the MSI as an asset to a GitHub Release instead.

## Project structure

```text
TSW7-Rich-Presence/
├── assets/
│   └── tsw7-rich-presence.ico
├── installer/
│   ├── Product.wxs
│   └── build-msi.ps1
├── electron-main.js
├── index.js
├── index.html
├── preload.js
├── renderer.js
├── style.css
├── locos.json
├── package.json
└── package-lock.json
```

## Disclaimer

This is an unofficial community project and is not affiliated with or endorsed by Dovetail Games, Microsoft, Xbox, or Discord. Train Sim World is a trademark of Dovetail Games.

## License

See [MIT License.md](MIT%20License.md).
