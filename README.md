# TSW7 Rich Presence

A Discord Rich Presence integration for **Train Sim World 7 (Xbox / Microsoft Store version)**.

This project reads live game information through the local Train Sim World Comm API and displays it on Discord.

## Features

- Displays the currently detected train and service.
- Shows the current train speed.
- Displays the player's current location using GPS coordinates.
- Shows `Close to [Location]` while driving.
- Displays `In Menu` when no train is detected.
- Automatically updates Discord Rich Presence.
- Includes a launcher for starting the Rich Presence alongside the game.

## Requirements

- Windows 10 or Windows 11
- Train Sim World 7 (Xbox / Microsoft Store version)
- Discord Desktop
- Node.js and npm
- Access to the local Train Sim World Comm API

## Project Structure

```text
TSW7-Rich-Presence/
├── README.md
├── .gitignore
├── START TSW7 Modded.bat
└── Discord Rich Presence/
    ├── Start-RichPresence.ps1
    └── tsw7-xbox-port/
        ├── electron-main.js
        ├── index.js
        ├── renderer.js
        ├── preload.js
        ├── index.html
        ├── style.css
        ├── locos.json
        ├── package.json
        └── package-lock.json
```

*The exact contents may change as the project develops.*

## Installation

1. Install Node.js.
2. Clone or download this repository.
3. Open a terminal in the `tsw7-xbox-port` directory.
4. Install the dependencies:

```bash
npm install
```

5. Make sure Train Sim World 7 and Discord are installed.
6. Configure the launcher and Comm API connection for your system.
7. Start the Rich Presence using the included launcher.

## How It Works

The application communicates with the locally running Train Sim World Comm API.

It reads information such as player location, current service and train speed. This data is then used to update the Discord Rich Presence through the Discord RPC integration.

The project is designed for the Xbox / Microsoft Store version of Train Sim World 7.

## Development

The project uses:

- JavaScript
- Node.js
- Electron
- Discord RPC
- PowerShell

Install dependencies with `npm install` inside the application directory.

## Disclaimer

This is an unofficial community project. It is not affiliated with, endorsed by, or supported by Dovetail Games, Microsoft, Xbox or Discord.

Train Sim World is a trademark of Dovetail Games.

## License

See the included license file for license terms.
