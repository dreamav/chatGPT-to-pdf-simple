// Background service worker for ChatGPT to PDF Exporter

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  
  if (tab.url && (tab.url.includes("chatgpt.com") || tab.url.includes("chat.openai.com"))) {
    try {
      await chrome.tabs.sendMessage(tab.id, { action: "OPEN_EXPORT_MODAL" });
    } catch (err) {
      console.warn("Could not message content script, reloading content script:", err);
      // Fallback: inject script if not ready
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content/extractor.js", "content/print-template.js", "content/content.js"]
      });
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ["content/content.css"]
      });
      setTimeout(() => {
        chrome.tabs.sendMessage(tab.id, { action: "OPEN_EXPORT_MODAL" });
      }, 200);
    }
  } else {
    // If user clicked while on another tab, let them know or open ChatGPT
    console.log("ChatGPT to PDF: Current tab is not ChatGPT.");
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "export-to-pdf") {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id && (tab.url?.includes("chatgpt.com") || tab.url?.includes("chat.openai.com"))) {
      try {
        await chrome.tabs.sendMessage(tab.id, { action: "OPEN_EXPORT_MODAL" });
      } catch (err) {
        console.warn("Failed to send command to tab:", err);
      }
    }
  }
});
