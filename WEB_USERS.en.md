# MyBridge — Guide for Web Users

[Nederlands](WEB_GEBRUIKERS.md) | [English](WEB_USERS.en.md) | [Français](UTILISATEURS_WEB.fr.md)

> **Note:** This guide applies only to the **web version (and PWA)** of MyBridge (when you open MyBridge in a browser on desktop, smartphone, or tablet). If you use the **Electron desktop app** on Windows, macOS, or Linux, these browser settings do not apply to you.

---

## 1. Local Storage of Game Data (`localStorage`)

When you use MyBridge in the browser, your local data is stored **on your own device** in your browser's **`localStorage`**. For solo play, practice, and analysis, no game data or preferences are sent to an external server. Only when you explicitly use online features (4-player casual tables, online tournaments/competitions, or Daylong/Challenge) are the required game and registration details exchanged through the `MyBridge-tables` backend.

Local data includes:
- played and in-progress hands (game history);
- progress in club and tournament exercises;
- your personal preferences (language, card style, theme, and selected bidding system);
- custom bidding systems.

### Important Tips on Saving and Clearing Data
- **Stays local on this device:** data saved on your tablet is not automatically visible on another device or in another browser.
- **Private / incognito window:** in a private window, the browser deletes locally stored data as soon as you close the window. Use a normal browser window to keep your progress.
- **Clearing browser or site data:** clearing site data or cookies/storage for MyBridge in your browser settings will also delete your saved hands and preferences.
- **Playing without storage:** on startup you can also choose to play for the current session only without persistent storage; your progress will not be kept after closing the browser.

---

## 2. Installing MyBridge as an App (PWA) on Desktop and Tablet

You can install the web version of MyBridge as a convenient **PWA app** (Progressive Web App) on your desktop computer, tablet, or smartphone. MyBridge opens in its own window without an address bar and updates automatically whenever a new version is released.

### Desktop (Windows, macOS, Linux)

#### Google Chrome / Microsoft Edge
1. Open MyBridge in **Chrome** or **Edge**.
2. Click the **install icon** on the right side of the address bar (monitor with a down arrow / `+` icon), or open the menu (`⋮` in Chrome / `…` in Edge) → **Install MyBridge** (or *Apps → Install this site as an app*).
3. Confirm with **Install**.
4. MyBridge will appear in your Start menu, Dock, or applications list and open as a standalone window.

#### macOS (Safari)
1. Open MyBridge in **Safari**.
2. In the menu bar, choose **File → Add to Dock…**
3. Check the name (**MyBridge**) and click **Add**.

> **Tip:** Firefox on desktop does not support direct PWA installation; use Chrome, Edge, Safari (macOS), or the standalone **Electron desktop app** (available on the GitHub Releases page).

### iPad / iPhone (Safari)
1. Open MyBridge in **Safari**.
2. Tap the **Share** button at the top (or bottom) (the square with an upward arrow).
3. Scroll down in the share sheet and tap **Add to Home Screen**.
4. Check the name (**MyBridge**) and tap **Add** in the top-right corner.

### Android Tablet / Phone (Chrome)
1. Open MyBridge in **Google Chrome**.
2. Tap the **menu (`⋮`)** in the top-right corner.
3. Choose **Add to Home screen** or **Install app**.
4. Confirm the name (**MyBridge**) and tap **Add** / **Install**.

After adding it, the green **MyBridge** icon appears directly on your Home Screen, Start menu, or Dock.
