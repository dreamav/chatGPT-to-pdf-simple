/**
 * ChatGPT to PDF - Content Script
 * Injects floating action button, manages export modal, and triggers print engine.
 */

(function () {
  'use strict';

  // Prevent multiple injections
  if (window.__chatgptPdfInjected) return;
  window.__chatgptPdfInjected = true;

  // Default export preferences
  let currentSettings = {
    theme: 'light',
    includeThoughts: true,
    fontSize: 'normal',
    includeHeader: true,
    includeAvatars: true
  };

  // Load saved preferences if available
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['chatgptPdfSettings'], (res) => {
      if (res && res.chatgptPdfSettings) {
        currentSettings = { ...currentSettings, ...res.chatgptPdfSettings };
      }
    });
  }

  function saveSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ chatgptPdfSettings: currentSettings });
    }
  }

  /**
   * Inject Floating Action Button
   */
  function ensureFloatingButton() {
    if (document.getElementById('chatgpt-pdf-fab')) return;

    const fab = document.createElement('div');
    fab.id = 'chatgpt-pdf-fab';
    fab.className = 'chatgpt-pdf-fab';
    fab.title = 'Export this conversation to PDF (Alt+P)';
    fab.innerHTML = `
      <svg viewBox="0 0 24 24">
        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
      </svg>
      <span>Export PDF</span>
    `;

    fab.addEventListener('click', (e) => {
      e.stopPropagation();
      openExportModal();
    });

    document.body.appendChild(fab);
  }

  /**
   * Build and open Export Modal
   */
  let modalOverlay = null;

  function createModal() {
    if (modalOverlay) return;

    modalOverlay = document.createElement('div');
    modalOverlay.id = 'chatgpt-pdf-modal-overlay';
    modalOverlay.className = 'chatgpt-pdf-modal-overlay';

    modalOverlay.innerHTML = `
      <div class="chatgpt-pdf-modal" role="dialog" aria-modal="true">
        <div class="chatgpt-pdf-modal-header">
          <div class="chatgpt-pdf-modal-title-group">
            <div class="chatgpt-pdf-modal-icon">
              <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
            </div>
            <div>
              <div class="chatgpt-pdf-modal-title">Export Chat to PDF</div>
              <div class="chatgpt-pdf-modal-subtitle" id="chatgpt-pdf-modal-chat-title">Preparing conversation...</div>
            </div>
          </div>
          <button class="chatgpt-pdf-close-btn" id="chatgpt-pdf-close-btn" title="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        </div>

        <div class="chatgpt-pdf-modal-body">
          <div class="chatgpt-pdf-summary-card">
            <div class="chatgpt-pdf-stat">
              <span class="chatgpt-pdf-stat-val" id="chatgpt-pdf-stat-messages">0</span>
              <span class="chatgpt-pdf-stat-label">Messages</span>
            </div>
            <div class="chatgpt-pdf-stat">
              <span class="chatgpt-pdf-stat-val" id="chatgpt-pdf-stat-model">ChatGPT</span>
              <span class="chatgpt-pdf-stat-label">Model</span>
            </div>
            <div class="chatgpt-pdf-stat">
              <span class="chatgpt-pdf-stat-val" id="chatgpt-pdf-stat-thoughts">0</span>
              <span class="chatgpt-pdf-stat-label">Reasoning Steps</span>
            </div>
          </div>

          <!-- Color Theme -->
          <div class="chatgpt-pdf-option-row">
            <div class="chatgpt-pdf-option-info">
              <span class="chatgpt-pdf-option-label">Color Theme</span>
              <span class="chatgpt-pdf-option-desc">Light is recommended for printing (saves ink)</span>
            </div>
            <div class="chatgpt-pdf-segmented-group" id="chatgpt-pdf-theme-group">
              <button type="button" class="chatgpt-pdf-segment-btn ${currentSettings.theme === 'light' ? 'active' : ''}" data-value="light">Light</button>
              <button type="button" class="chatgpt-pdf-segment-btn ${currentSettings.theme === 'dark' ? 'active' : ''}" data-value="dark">Dark</button>
            </div>
          </div>

          <!-- Include Thinking/Reasoning Process -->
          <div class="chatgpt-pdf-option-row">
            <div class="chatgpt-pdf-option-info">
              <span class="chatgpt-pdf-option-label">Include Reasoning Blocks</span>
              <span class="chatgpt-pdf-option-desc">Include model thought process (o1 / o3)</span>
            </div>
            <label class="chatgpt-pdf-switch">
              <input type="checkbox" id="chatgpt-pdf-toggle-thoughts" ${currentSettings.includeThoughts ? 'checked' : ''}>
              <span class="chatgpt-pdf-slider"></span>
            </label>
          </div>

          <!-- Font Size -->
          <div class="chatgpt-pdf-option-row">
            <div class="chatgpt-pdf-option-info">
              <span class="chatgpt-pdf-option-label">Document Font Size</span>
              <span class="chatgpt-pdf-option-desc">Adjust typography scale for readability</span>
            </div>
            <div class="chatgpt-pdf-segmented-group" id="chatgpt-pdf-font-group">
              <button type="button" class="chatgpt-pdf-segment-btn ${currentSettings.fontSize === 'compact' ? 'active' : ''}" data-value="compact">Compact</button>
              <button type="button" class="chatgpt-pdf-segment-btn ${currentSettings.fontSize === 'normal' ? 'active' : ''}" data-value="normal">Normal</button>
              <button type="button" class="chatgpt-pdf-segment-btn ${currentSettings.fontSize === 'large' ? 'active' : ''}" data-value="large">Large</button>
            </div>
          </div>

          <!-- Header & Metadata -->
          <div class="chatgpt-pdf-option-row">
            <div class="chatgpt-pdf-option-info">
              <span class="chatgpt-pdf-option-label">Document Header & Title</span>
              <span class="chatgpt-pdf-option-desc">Show title banner, date, and model badge</span>
            </div>
            <label class="chatgpt-pdf-switch">
              <input type="checkbox" id="chatgpt-pdf-toggle-header" ${currentSettings.includeHeader ? 'checked' : ''}>
              <span class="chatgpt-pdf-slider"></span>
            </label>
          </div>
        </div>

        <div class="chatgpt-pdf-modal-footer">
          <button type="button" class="chatgpt-pdf-btn chatgpt-pdf-btn-secondary" id="chatgpt-pdf-preview-btn">
            Preview HTML
          </button>
          <button type="button" class="chatgpt-pdf-btn chatgpt-pdf-btn-primary" id="chatgpt-pdf-export-btn">
            <svg viewBox="0 0 24 24"><path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z"/></svg>
            <span>Save to PDF</span>
          </button>
        </div>
      </div>
    `;

    // Event handlers inside modal
    modalOverlay.querySelector('#chatgpt-pdf-close-btn').addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });

    // Theme toggle
    modalOverlay.querySelectorAll('#chatgpt-pdf-theme-group .chatgpt-pdf-segment-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modalOverlay.querySelectorAll('#chatgpt-pdf-theme-group .chatgpt-pdf-segment-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.theme = btn.getAttribute('data-value');
        saveSettings();
      });
    });

    // Font size toggle
    modalOverlay.querySelectorAll('#chatgpt-pdf-font-group .chatgpt-pdf-segment-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modalOverlay.querySelectorAll('#chatgpt-pdf-font-group .chatgpt-pdf-segment-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.fontSize = btn.getAttribute('data-value');
        saveSettings();
      });
    });

    // Thoughts toggle
    const thoughtsCheckbox = modalOverlay.querySelector('#chatgpt-pdf-toggle-thoughts');
    thoughtsCheckbox.addEventListener('change', () => {
      currentSettings.includeThoughts = thoughtsCheckbox.checked;
      saveSettings();
    });

    // Header toggle
    const headerCheckbox = modalOverlay.querySelector('#chatgpt-pdf-toggle-header');
    headerCheckbox.addEventListener('change', () => {
      currentSettings.includeHeader = headerCheckbox.checked;
      saveSettings();
    });

    // Preview Button
    modalOverlay.querySelector('#chatgpt-pdf-preview-btn').addEventListener('click', () => {
      triggerPreviewOrPrint(false);
    });

    // Save to PDF Button
    modalOverlay.querySelector('#chatgpt-pdf-export-btn').addEventListener('click', () => {
      triggerPreviewOrPrint(true);
    });

    document.body.appendChild(modalOverlay);
  }

  let cachedConversation = null;

  async function openExportModal() {
    createModal();

    const titleEl = document.getElementById('chatgpt-pdf-modal-chat-title');
    const countEl = document.getElementById('chatgpt-pdf-stat-messages');
    const modelEl = document.getElementById('chatgpt-pdf-stat-model');
    const thoughtsEl = document.getElementById('chatgpt-pdf-stat-thoughts');

    if (titleEl) titleEl.textContent = 'Loading full conversation history...';
    if (countEl) countEl.textContent = '...';
    if (modelEl) modelEl.textContent = '...';
    if (thoughtsEl) thoughtsEl.textContent = '...';

    modalOverlay.classList.add('active');

    try {
      const conversation = await window.ChatGPTExtractor.extractConversation();
      cachedConversation = conversation;

      if (titleEl) titleEl.textContent = conversation.title;
      if (countEl) countEl.textContent = conversation.messages.length;
      if (modelEl) modelEl.textContent = conversation.model;

      let thoughtCount = 0;
      conversation.messages.forEach(m => {
        if (m.thoughts) thoughtCount += m.thoughts.length;
      });
      if (thoughtsEl) thoughtsEl.textContent = thoughtCount;
    } catch (err) {
      console.error('ChatGPT to PDF: failed to extract conversation:', err);
      if (titleEl) titleEl.textContent = 'Failed to load conversation';
    }
  }

  function closeModal() {
    if (modalOverlay) {
      modalOverlay.classList.remove('active');
    }
  }

  /**
   * Trigger Print Dialog or Open Preview
   */
  async function triggerPreviewOrPrint(shouldPrintDirectly = true) {
    let conversation = cachedConversation;
    if (!conversation) {
      conversation = await window.ChatGPTExtractor.extractConversation();
    }

    if (!conversation || !conversation.messages || conversation.messages.length === 0) {
      alert('No messages found in this conversation to export. Please open a chat first.');
      return;
    }

    const htmlContent = window.ChatGPTPrintTemplate.generateHtml(conversation, currentSettings);

    if (!shouldPrintDirectly) {
      // Preview in new tab
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      closeModal();
      return;
    }

    // Direct Print via hidden iframe
    let printFrame = document.getElementById('chatgpt-pdf-print-frame');
    if (!printFrame) {
      printFrame = document.createElement('iframe');
      printFrame.id = 'chatgpt-pdf-print-frame';
      document.body.appendChild(printFrame);
    }

    try {
      const frameDoc = printFrame.contentDocument || printFrame.contentWindow.document;
      frameDoc.open();
      frameDoc.write(htmlContent);
      frameDoc.close();

      closeModal();

      // Give browser short moment to parse DOM, render KaTeX, images, and fonts
      setTimeout(() => {
        try {
          printFrame.contentWindow.focus();
          printFrame.contentWindow.print();
        } catch (printErr) {
          console.warn('Iframe print blocked, falling back to window print:', printErr);
          const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const win = window.open(url, '_blank');
          if (win) {
            win.onload = () => win.print();
          }
        }
      }, 400);

    } catch (e) {
      console.warn('Iframe write error, using blob fallback:', e);
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (win) {
        win.onload = () => win.print();
      }
      closeModal();
    }
  }

  // Listen for messages from background script or shortcut
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
      if (req.action === 'OPEN_EXPORT_MODAL') {
        openExportModal();
        sendResponse({ success: true });
      }
    });
  }

  // Keyboard shortcut listener (Alt+P or Option+P)
  window.addEventListener('keydown', (e) => {
    if (e.altKey && (e.key === 'p' || e.key === 'P' || e.code === 'KeyP')) {
      e.preventDefault();
      openExportModal();
    }
  });

  // Watch for page navigation in ChatGPT SPA
  ensureFloatingButton();

  const observer = new MutationObserver(() => {
    ensureFloatingButton();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

})();
