/**
 * ChatGPT to PDF - Popup Script
 */

document.addEventListener('DOMContentLoaded', async () => {
  const stateActive = document.getElementById('state-active');
  const stateInactive = document.getElementById('state-inactive');
  const chatTitleEl = document.getElementById('active-chat-title');
  const exportBtn = document.getElementById('btn-export-now');
  const openChatGptBtn = document.getElementById('btn-open-chatgpt');

  // Query active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  const isChatGPT = tab && tab.url && (tab.url.includes('chatgpt.com') || tab.url.includes('chat.openai.com'));

  if (isChatGPT) {
    stateActive.classList.remove('hidden');
    stateInactive.classList.add('hidden');

    // Clean title
    let title = tab.title || 'Active Conversation';
    title = title.replace(/\s*[-–|]\s*(ChatGPT|OpenAI).*$/i, '').trim();
    if (!title || title.toLowerCase() === 'chatgpt') {
      title = 'Active Conversation';
    }
    chatTitleEl.textContent = title;

    exportBtn.addEventListener('click', async () => {
      try {
        await chrome.tabs.sendMessage(tab.id, { action: 'OPEN_EXPORT_MODAL' });
      } catch (e) {
        console.warn('Sending message failed, injecting content script:', e);
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content/extractor.js', 'content/print-template.js', 'content/content.js']
        });
        await chrome.scripting.insertCSS({
          target: { tabId: tab.id },
          files: ['content/content.css']
        });
        setTimeout(() => {
          chrome.tabs.sendMessage(tab.id, { action: 'OPEN_EXPORT_MODAL' });
        }, 150);
      }
      window.close();
    });

  } else {
    stateActive.classList.add('hidden');
    stateInactive.classList.remove('hidden');

    openChatGptBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://chatgpt.com' });
      window.close();
    });
  }
});
