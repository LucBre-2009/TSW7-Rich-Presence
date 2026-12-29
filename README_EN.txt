TSW7 Discord Rich Presence – Xbox/Windows version
=================================================

This adapted version is based on the original TSW7 Discord Rich Presence project. Steam detection and Steam credentials have been removed. The app detects Train Sim World 7 through its local CommAPI.

Requirements
------------
* Windows 10/11
* Train Sim World 7 (Xbox app / Microsoft Store)
* TSW7 started with the CommAPI enabled (-httpapi)
* Discord Desktop
* Node.js (when running from source)
* A Discord Application ID

Setup
-----
1. Start TSW7 and verify that http://127.0.0.1:31270/info is reachable.
2. Start the app.
3. Enter your Discord Application ID and select Start Rich Presence.
4. In the Discord Developer Portal, add a large Rich Presence image with the asset key "tsw7_logo".

CommAPI key
-----------
The app automatically searches the Windows Documents and OneDrive Documents folders for:
* My Games\TrainSimWorld7WGDK\Saved\Config\CommAPIKey.txt
* My Games\TrainSimWorld7\Saved\Config\CommAPIKey.txt

The key is read locally and is not sent to Discord. The app queries the local API at 127.0.0.1:31270.

Displayed data
--------------
* Locomotive class (when ObjectClass is available)
* Service name from DriverAid.PlayerInfo
* Location or TrackData marker
* Session duration

Data availability can vary by route, vehicle, and game state. A TrackData marker is not guaranteed to be the next station.

Location privacy
----------------
The original project uses OpenStreetMap Nominatim reverse geocoding to turn coordinates from DriverAid.PlayerInfo into a readable place name. Those coordinates are sent to the Nominatim service. Disable the geocoding function in source if you do not want this.

Run from source
---------------
Open PowerShell in the project folder and run:

  npm install
  npm start

Troubleshooting
---------------
* CommAPI key not found: check that CommAPIKey.txt exists in the WGDK Documents folder.
* No Rich Presence: open Discord Desktop, verify the Application ID, and make sure TSW7 is running.
* No game data: verify that http://127.0.0.1:31270/info is reachable and the CommAPI key is valid.

License
-------
The original project code is provided under the MIT License. The original license file is retained.
