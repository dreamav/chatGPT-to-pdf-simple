# ChatGPT to PDF Exporter (Chrome Extension)

A lightweight, privacy-focused Chrome Extension (Manifest V3) that exports any active ChatGPT conversation (`chatgpt.com` and `chat.openai.com`) into clean, vector-quality PDF documents.

---

## ✨ Features

- **📄 High-Fidelity Vector PDF**: Crisp vector typography at any zoom level, selectable and searchable text, preserved hyperlinks.
- **🚫 Zero Cut-Off Blocks**: Automatically prevents code blocks, tables, and message bubbles from being sliced horizontally across page breaks (`break-inside: avoid`).
- **💻 Code Syntax Highlighting**: Formats code blocks with custom syntax styling and language badges (Python, JavaScript, Go, Rust, Bash, SQL, etc.).
- **📐 Mathematical Formulas**: Full support for rendered LaTeX / KaTeX equations.
- **🧠 Reasoning / Thinking Process**: Full support for o1 / o3 reasoning models. Includes an instant toggle switch in the export modal to include or exclude thinking steps.
- **🎨 Custom Print Themes**:
  - **Light Theme**: Ink-saver mode designed for clean paper printing.
  - **Dark Theme**: Modern high-contrast display layout.
- **🔘 Non-Intrusive Floating Action Button**: Directly accessible inside ChatGPT with a 1-click modal.
- **⌨️ Keyboard Shortcut**: Press `Alt + P` (or `Option + P` on macOS) on any ChatGPT page to instantly open the export dialog.
- **🔒 100% Private & Client-Side**: No servers, no tracking, no external API requests. All parsing and PDF rendering occurs entirely inside your browser.

---

## 🚀 Installation Guide

### Step 1: Open Chrome Extensions
In Google Chrome, navigate to:
```text
chrome://extensions/
```
*(On Microsoft Edge: `edge://extensions/` | On Brave: `brave://extensions/`)*

### Step 2: Enable Developer Mode
In the top-right corner of the Extensions page, turn on the **Developer mode** toggle switch.

### Step 3: Load the Unpacked Extension
1. Click the **"Load unpacked"** (Загрузить распакованное расширение) button in the top-left corner.
2. Select the extension directory:
   ```text
   e:\vibecoding\chatgpt-to-pdf
   ```
3. The extension **ChatGPT to PDF Exporter** is now installed and ready!

*(Optional: Click the puzzle icon in Chrome's top toolbar and pin 📌 "ChatGPT to PDF Exporter" for quick access).*

---

## 📖 How to Use

1. Open [ChatGPT](https://chatgpt.com) and navigate to any conversation.
2. Look at the bottom-right corner: you will see the emerald **"Export PDF"** floating button.
3. Click the button (or press `Alt + P`):
   - Review conversation statistics (Message count, Model name, Reasoning steps).
   - Customize your export (Theme, Reasoning toggle, Font size).
4. Click **"Save to PDF"**:
   - Chrome's native print window will appear.
   - Set destination to **"Save as PDF"** (Сохранить как PDF).
   - Click **Save**!

---

## 🛠 Project Structure

```
chatgpt-to-pdf/
├── manifest.json              # Chrome Manifest V3 configuration
├── icons/                     # Vector SVG and multi-resolution PNG icons (16, 32, 48, 128)
│   ├── icon.svg
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
├── popup/                     # Toolbar popup UI
│   ├── popup.html             # Popup layout with status & quick trigger
│   ├── popup.css              # Dark theme styling
│   └── popup.js               # Tab detection and action messaging
├── content/                   # Content scripts injected into ChatGPT
│   ├── extractor.js           # Conversation DOM parser and sanitizer
│   ├── print-template.js      # Print-ready HTML generator with @media print CSS
│   ├── content.css            # Floating button and export modal styles
│   └── content.js             # SPA observer and print coordinator
└── background/                # Service worker
    └── background.js          # Hotkey and extension click router
```

---

## 🛡 Privacy & Security
This extension does not collect, transmit, or store your conversations on any external servers. All operations run locally within your browser tab.
