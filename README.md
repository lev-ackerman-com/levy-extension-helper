<h1 align="center">Levy Helper</h1>

<p align="center">
  A browser extension for enhanced compatibility and browsing protection.
</p>

<p align="center">
  <img src="adblock-helper/icons/icon128.png" width="128" alt="Levy Helper">
</p>

A Chromium-based browser extension designed to enhance the browsing and playback experience on the website. Levy Helper provides improved playback compatibility through optimized network request handling, while offering optional ad-domain filtering and popup protection to help minimize unwanted interruptions during browsing. It also includes customizable protection settings, website-specific controls, and activity counters, allowing users to manage how the extension operates according to their preferences. With a lightweight design and straightforward configuration, Levy Helper aims to provide a smoother, more convenient, and more controlled viewing experience.

## Features

- **All-sites mode** — extends ad and popup blocking to other websites. This setting is experimental and is disabled by default.
- **Ad-domain blocking** — blocks domains from the bundled filter lists while browsing the Levy website.
- **Popup protection** — blocks popup attempts from supported video frames and can close popup tabs opened by those frames.
- **Protection controls** — enable or disable protection features from the extension popup.
- **Activity counters** — view available popup and blocked-request counts.


## Requirements

- A desktop Chromium-based browser that supports Manifest V3, such as:
  - Google Chrome
  - Microsoft Edge
  - Brave
  - Opera
  - Vivaldi
- The extracted Levy Helper extension folder.
- Access to the configured Levy website.

> **Compatibility:** This extension is intended for desktop Chromium-based browsers. It is not intended for Firefox, Safari, or mobile browsers.

## Installation

1. Download the ZIP package.
2. Extract the ZIP file to a folder on your computer. Keep this folder in place; do not delete or move it after installation.
3. Open your browser's extension management page:
   - **Chrome:** `chrome://extensions`
   - **Edge:** `edge://extensions`
   - **Brave:** `brave://extensions`
   - **Opera:** `opera://extensions`
   - **Vivaldi:** `vivaldi://extensions`
4. Turn on **Developer mode**.
5. Select **Load unpacked**.
6. Browse to the extracted `adblock-helper` folder — the folder that directly contains `manifest.json`.
7. Select the folder and confirm.

The Levy Helper icon should now appear in your browser's extensions area.

### Installation screenshots

Add your screenshots to `assets/images/` using the filenames below. The images are intentionally left for you to provide.

| Step | Screenshot |
|---|---|
| Open the browser's extension management page | `assets/images/2.png` |
| Enable Developer mode | `assets/images/3.png` |
| Select Load unpacked | `assets/images/4.png` |
| Choose the folder containing `manifest.json` | `assets/images/5.png` |



## Using the Extension

1. Open the Levy website in a supported browser.
2. Select the **Levy Helper** icon in the browser toolbar.
3. Use the switch at the top of the popup to turn protection features on or off.
4. Open **Settings** to manage individual protection options.
5. Reload the Levy page after changing popup-blocking settings when prompted by the extension.

### Settings

| Setting | Description |
|---|---|
| Block Ad domains | Blocks known advertising domains within the supported Levy browsing scope. |
| Block Ad popups | Prevents supported popup and new-tab actions from the player. |
| Close popup Ad tabs | Closes popup tabs that are still opened by supported player frames. |
| Block on all sites | Experimental. Extends ad-domain and popup blocking to other websites. Disabled by default. |
| Allow site | Excludes a website from all-sites protection. |

The **Block on all sites** option can interfere with website features such as sign-in, payments, or page content. Leave it disabled unless you understand the effects. If a website stops working while this mode is enabled, use **Allow site** for that website.

## Updating

1. Download the latest release package.
2. Extract it to a folder, replacing the previous extension files.
3. Open the browser's extension management page.
4. Find **Levy Helper** and select **Reload**.

If you installed the extension from a folder, keep using that folder path when reloading it.

## Troubleshooting

- **The extension does not appear:** Confirm that Developer mode is enabled and that you selected the folder containing `manifest.json`.
- **The extension shows an error:** Open the browser's extension management page and review the error details shown for Levy Helper.
- **Changes do not take effect:** Reload the extension from the extension management page, then reload the Levy website.
- **A website feature stops working:** Turn off **Block on all sites**, or add the affected website to the allow list.
- **Playback still does not work:** Confirm that you are using the configured Levy website and that the video server is supported by the player.

## Permissions

Levy Helper requests browser permissions for request-rule management, local extension storage, navigation events, and script injection. These permissions support its playback compatibility, protection controls, and popup-blocking features.

The extension stores its settings and counters using the browser's extension storage. It does not include an account sign-in or an extension-specific analytics service.

## Project Structure

```text
adblock-helper/
├── assets/
│   └── images/
│       ├── 2.png
│       ├── 3.png
│       ├── 4.png
│       └── 5.png
├── icons/
├── manifest.json
├── background.js
├── content.js
├── popblock.js
├── popblock_all.js
├── popbridge.js
├── popup.html
├── popup.css
├── popup.js
├── adblock_domains.txt
└── adblock_domains_extra.txt
```


