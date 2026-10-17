/**
 * ChatGPT to PDF - Extractor Module
 * Robustly parses and sanitizes ChatGPT conversation DOM.
 */

window.ChatGPTExtractor = (function () {
  'use strict';

  /**
   * Extract conversation title
   */
  function getConversationTitle() {
    // 1. Try active conversation title in sidebar
    const activeSidebar = document.querySelector('nav li[data-active="true"] a, nav a.bg-token-sidebar-surface-secondary, nav [aria-current="page"]');
    if (activeSidebar) {
      const titleSpan = activeSidebar.querySelector('div, span');
      if (titleSpan && titleSpan.textContent.trim()) {
        return titleSpan.textContent.trim();
      }
    }

    // 2. Try page title (format: "Title - ChatGPT" or "Title | OpenAI")
    const title = document.title;
    if (title && !title.toLowerCase().startsWith('chatgpt') && !title.toLowerCase().startsWith('new chat')) {
      return title.replace(/\s*[-–|]\s*(ChatGPT|OpenAI).*$/i, '').trim();
    }

    // 3. Fallback: inspect the first user message
    const firstUserMsg = document.querySelector('[data-message-author-role="user"]');
    if (firstUserMsg) {
      const text = firstUserMsg.textContent.trim();
      if (text) {
        return text.slice(0, 50) + (text.length > 50 ? '...' : '');
      }
    }

    // 4. Default fallback with date
    const now = new Date();
    return `ChatGPT Conversation (${now.toLocaleDateString()})`;
  }

  /**
   * Detect AI Model (e.g. GPT-4o, o1, GPT-3.5)
   */
  function getModelName() {
    const modelSelectors = [
      'button[data-testid="model-switcher-dropdown-button"]',
      'button[aria-haspopup="menu"] span',
      '[data-testid="model-selector"]',
      '.text-token-text-secondary'
    ];

    for (const sel of modelSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = el.textContent.trim();
        if (/gpt|o1|o3|claude|gemini|auto/i.test(text)) {
          return text.replace(/\n+/g, ' ').trim();
        }
      }
    }
    return 'ChatGPT';
  }

  /**
   * Remove interactive buttons and UI clutter from cloned DOM nodes
   */
  function sanitizeMessageNode(node) {
    // Selectors for elements that should NOT be in the PDF
    const unwantedSelectors = [
      'button',                         // All interactive buttons (copy, retry, thumbs up/down)
      '[aria-label*="Copy"]',
      '[aria-label*="Good response"]',
      '[aria-label*="Bad response"]',
      '[aria-label*="Read aloud"]',
      '[aria-label*="Edit"]',
      '[data-testid*="action"]',
      '[data-testid*="copy"]',
      '.gizmo-shadow-stroke',
      '.text-xs.text-token-text-tertiary', // metadata buttons row
      '.flex.items-center.justify-end',    // button containers
      '.empty\\:hidden'
    ];

    unwantedSelectors.forEach(selector => {
      try {
        node.querySelectorAll(selector).forEach(el => {
          // Keep button only if it's the toggle for reasoning, handled separately
          if (!el.closest('[data-thought-block]')) {
            el.remove();
          }
        });
      } catch (e) {
        // Ignore selector errors
      }
    });

    // Clean up code blocks: preserve language and clean pre
    node.querySelectorAll('pre').forEach(pre => {
      // Find language header if present
      let language = '';
      const headerSpan = pre.querySelector('span, div');
      if (headerSpan && headerSpan.textContent) {
        const langCandidate = headerSpan.textContent.trim().toLowerCase();
        if (/^[a-z0-9+#_.-]+$/.test(langCandidate) && langCandidate !== 'copy' && langCandidate !== 'code') {
          language = langCandidate;
        }
      }

      // Check code class e.g. class="language-python"
      const codeEl = pre.querySelector('code');
      if (codeEl) {
        const classMatch = codeEl.className.match(/language-([a-z0-9+#_.-]+)/i);
        if (classMatch) {
          language = classMatch[1];
        }
      }

      // Set custom data attribute for print styling
      if (language) {
        pre.setAttribute('data-language', language);
      }
    });

    // Fix relative image links or SVGs
    node.querySelectorAll('img').forEach(img => {
      img.setAttribute('loading', 'eager');
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
    });

    return node;
  }

  /**
   * Extract thinking/reasoning blocks (e.g. from o1 or o3 models)
   */
  function extractThoughtBlocks(articleNode) {
    const thoughts = [];
    const thoughtSelectors = [
      '[data-testid="thought-process"]',
      'details',
      '[class*="thought"]',
      '[class*="reasoning"]'
    ];

    thoughtSelectors.forEach(sel => {
      articleNode.querySelectorAll(sel).forEach(el => {
        // Verify it contains thought/reasoning text
        const text = el.textContent.trim();
        if (text && (text.toLowerCase().includes('thought') || text.toLowerCase().includes('thinking') || el.tagName.toLowerCase() === 'details')) {
          const clone = el.cloneNode(true);
          // Remove toggle summary button if details
          const summary = clone.querySelector('summary');
          const summaryText = summary ? summary.textContent.trim() : 'Thinking Process';
          if (summary) summary.remove();

          thoughts.push({
            label: summaryText || 'Thinking Process',
            html: clone.innerHTML
          });
          el.remove(); // Remove from main article content so it doesn't duplicate
        }
      });
    });

    return thoughts;
  }

  /**
   * Extract all messages from the active conversation
   */
  function extractConversation() {
    const title = getConversationTitle();
    const model = getModelName();
    const now = new Date();
    const formattedDate = now.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const messages = [];

    // Strategy 1: Find articles with data-message-author-role
    let articles = Array.from(document.querySelectorAll('article'));

    // Strategy 2: If no <article> tags, look for role attributes directly
    if (articles.length === 0) {
      articles = Array.from(document.querySelectorAll('[data-message-author-role]'));
    }

    // Strategy 3: Fallback to main content container turns
    if (articles.length === 0) {
      const main = document.querySelector('main');
      if (main) {
        articles = Array.from(main.querySelectorAll('div[data-testid^="conversation-turn-"], div.w-full'));
      }
    }

    articles.forEach((article, index) => {
      const roleAttr = article.getAttribute('data-message-author-role') ||
                       article.querySelector('[data-message-author-role]')?.getAttribute('data-message-author-role');

      // Determine author role
      let role = 'assistant';
      if (roleAttr) {
        role = roleAttr.toLowerCase() === 'user' ? 'user' : 'assistant';
      } else {
        // Heuristic fallback: check if user avatar or user turn class exists
        const isUser = article.classList.contains('user-turn') ||
                       article.querySelector('[data-testid="user-avatar"]') ||
                       article.querySelector('.font-user-message') ||
                       article.querySelector('[class*="user"]');
        role = isUser ? 'user' : 'assistant';
      }

      // Clone node to safely sanitize without affecting live webpage
      const clone = article.cloneNode(true);

      // Extract thoughts if assistant
      let thoughts = [];
      if (role === 'assistant') {
        thoughts = extractThoughtBlocks(clone);
      }

      // Sanitize unwanted buttons and widgets
      sanitizeMessageNode(clone);

      // Find the main text/markdown content container
      let contentEl = clone.querySelector('.markdown, .prose, [class*="prose"], .whitespace-pre-wrap, .font-user-message');
      if (!contentEl) {
        contentEl = clone;
      }

      const innerHtml = contentEl.innerHTML.trim();
      const plainText = contentEl.textContent.trim();

      // Skip empty artifacts or empty spacer turns
      if (!innerHtml && thoughts.length === 0) {
        return;
      }

      messages.push({
        id: `msg-${index}`,
        role: role,
        authorName: role === 'user' ? 'You' : (model || 'ChatGPT'),
        htmlContent: innerHtml,
        plainText: plainText,
        thoughts: thoughts
      });
    });

    return {
      title: title,
      model: model,
      date: formattedDate,
      url: window.location.href,
      messages: messages
    };
  }

  return {
    extractConversation: extractConversation,
    getConversationTitle: getConversationTitle
  };
})();
