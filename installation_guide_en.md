# MyBridge Desktop — Installation & Startup Guide

This guide explains how to install and launch the desktop version of **MyBridge** on **Linux**, **Windows**, and **macOS** using the GitHub Actions build artifacts (or a release package).

> **Note on security warnings:**  
> Because test and hobby builds are not yet signed with a paid commercial developer certificate, Windows and macOS will display a one-time security prompt on first launch. Follow the steps below for your operating system to bypass this prompt once.

---

## 1. Linux (AppImage)

**File:** `MyBridge-Linux-AppImage.zip` → contains `MyBridge-<version>.AppImage`

### Installation & Launch
An AppImage requires no system installation and runs directly as a standalone executable:

1. Extract the downloaded `.zip` archive into a folder of your choice (for example `~/Applications/`).
2. Make the `.AppImage` file executable and launch it:
   ```bash
   chmod +x MyBridge-*.AppImage
   ./MyBridge-*.AppImage
   ```
   *(GUI alternative on Linux Mint or Ubuntu: right-click the file → **Properties → Permissions → Allow executing file as program**, then double-click the file.)*

### Troubleshooting on Ubuntu 22.04 / 24.04 & Linux Mint 21 / 22
If launching fails with an error about a missing `libfuse.so.2` library, install `libfuse2` once via the terminal:

```bash
sudo apt update
sudo apt install libfuse2
```

---

## 2. Windows (Portable `.exe`)

**File:** `MyBridge-Windows-Portable.zip` → contains `MyBridge <version>.exe`

### Installation & Launch
1. Extract the `.zip` archive to a folder of your choice (for example `C:\Program Files\MyBridge\` or your Desktop).
2. Double-click `MyBridge <version>.exe`. Because this is a portable build, no separate installer wizard is required.

### Bypassing the One-Time Windows Defender SmartScreen Prompt
On first launch, Windows will typically show a blue *"Windows protected your PC"* dialog:

1. Click **More info** (just below the message text).
2. Click the **Run anyway** button that appears at the bottom.

After this one-time confirmation, MyBridge will launch directly without further prompts.

---

## 3. macOS (`.zip` / `.app`)

**File:** `MyBridge-macOS-Zip.zip` → contains `MyBridge-<version>-mac.zip` with `MyBridge.app` inside

### Installation
1. Extract the downloaded GitHub artifact archive (`MyBridge-macOS-Zip.zip`).
2. Double-click the inner archive (`MyBridge-<version>-mac.zip`) to extract `MyBridge.app`.
3. Drag `MyBridge.app` into your **Applications** folder.

### Bypassing the One-Time macOS Gatekeeper Prompt
On first launch, macOS will report that the developer cannot be verified:

1. **Via System Settings (recommended):**
   - Attempt to open `MyBridge.app` and click **Done** (or **Cancel**).
   - Open **System Settings → Privacy & Security**.
   - Scroll down to the security notice for *MyBridge* and click **Open Anyway**.
   - Confirm with your Mac password (or Touch ID).
2. **Alternative via Terminal:**
   If macOS continues to block the app, clear its quarantine attribute once in Terminal:
   ```bash
   xattr -cr /Applications/MyBridge.app
   ```

Afterwards, `MyBridge.app` will open normally via double-click or Spotlight.