/**
 * ChatGPT to PDF - Extractor Module
 * Robustly parses and sanitizes ChatGPT conversation DOM without duplicates.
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
      let language = '';
      const headerSpan = pre.querySelector('span, div');
      if (headerSpan && headerSpan.textContent) {
        const langCandidate = headerSpan.textContent.trim().toLowerCase();
        if (/^[a-z0-9+#_.-]+$/.test(langCandidate) && langCandidate !== 'copy' && langCandidate !== 'code') {
          language = langCandidate;
        }
      }

      const codeEl = pre.querySelector('code');
      if (codeEl) {
        const classMatch = codeEl.className.match(/language-([a-z0-9+#_.-]+)/i);
        if (classMatch) {
          language = classMatch[1];
        }
      }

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
        const text = el.textContent.trim();
        if (text && (text.toLowerCase().includes('thought') || text.toLowerCase().includes('thinking') || el.tagName.toLowerCase() === 'details')) {
          const clone = el.cloneNode(true);
          const summary = clone.querySelector('summary');
          const summaryText = summary ? summary.textContent.trim() : 'Thinking Process';
          if (summary) summary.remove();

          thoughts.push({
            label: summaryText || 'Thinking Process',
            html: clone.innerHTML
          });
          el.remove();
        }
      });
    });

    return thoughts;
  }

  /**
   * Find candidate conversation elements, filtered to prevent nested duplicates
   */
  function getCandidateElements() {
    const main = document.querySelector('main') || document.body;

    // Helper: keep only outermost nodes (if node B is inside node A, discard node B)
    function removeNested(list) {
      return list.filter(node => !list.some(other => other !== node && other.contains(node)));
    }

    // Strategy 1: <article> tags inside <main>
    let nodes = Array.from(main.querySelectorAll('article'));
    if (nodes.length > 0) return removeNested(nodes);

    // Strategy 2: <article> tags anywhere in document
    nodes = Array.from(document.querySelectorAll('article'));
    if (nodes.length > 0) return removeNested(nodes);

    // Strategy 3: Standard conversation turns inside main
    nodes = Array.from(main.querySelectorAll('[data-testid^="conversation-turn-"]'));
    if (nodes.length > 0) return removeNested(nodes);

    // Strategy 4: Elements with explicit author role
    nodes = Array.from(main.querySelectorAll('[data-message-author-role]'));
    if (nodes.length > 0) return removeNested(nodes);

    // Strategy 5: Message ID elements
    nodes = Array.from(main.querySelectorAll('[data-message-id]'));
    if (nodes.length > 0) return removeNested(nodes);

    // Strategy 6: Fallback for conversation turns anywhere in document
    nodes = Array.from(document.querySelectorAll('[data-testid^="conversation-turn-"]'));
    if (nodes.length > 0) return removeNested(nodes);

    return [];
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
    const seenSignatures = new Set();
    let lastNormalizedText = '';

    const candidateNodes = getCandidateElements();

    candidateNodes.forEach((node, index) => {
      // Determine author role
      let role = 'assistant';
      const roleAttr = node.getAttribute('data-message-author-role') ||
                       node.querySelector('[data-message-author-role]')?.getAttribute('data-message-author-role');

      if (roleAttr) {
        role = roleAttr.toLowerCase() === 'user' ? 'user' : 'assistant';
      } else {
        const isUser = node.classList.contains('user-turn') ||
                       node.querySelector('[data-testid="user-avatar"]') ||
                       node.querySelector('.font-user-message') ||
                       node.querySelector('[class*="user-turn"]') ||
                       node.querySelector('[class*="user-message"]');
        role = isUser ? 'user' : 'assistant';
      }

      // Clone node to safely sanitize without affecting live webpage
      const clone = node.cloneNode(true);

      // Extract thoughts if assistant
      let thoughts = [];
      if (role === 'assistant') {
        thoughts = extractThoughtBlocks(clone);
      }

      // Sanitize unwanted buttons and widgets
      sanitizeMessageNode(clone);

      // Find the main text/markdown content container
      let contentEl = clone.querySelector('.markdown, .prose, [class*="prose"], .whitespace-pre-wrap, .font-user-message, div.text-message');
      if (!contentEl) {
        contentEl = clone;
      }

      const innerHtml = contentEl.innerHTML.trim();
      const plainText = contentEl.textContent.trim();
      const normalizedText = plainText.replace(/\s+/g, ' ').trim();

      // Skip empty artifacts or empty spacer turns
      if (!normalizedText && thoughts.length === 0) {
        return;
      }

      // DEDUPLICATION GUARD 1: Consecutive identical message
      if (lastNormalizedText && lastNormalizedText === normalizedText) {
        return;
      }

      // DEDUPLICATION GUARD 2: Exact duplicate signature in conversation
      const sig = `${role}:::${normalizedText.slice(0, 200)}:::${normalizedText.length}`;
      if (seenSignatures.has(sig)) {
        return;
      }

      seenSignatures.add(sig);
      lastNormalizedText = normalizedText;

      messages.push({
        id: `msg-${index}`,
        role: role,
        authorName: role === 'user' ? 'You' : (model || 'ChatGPT'),
        htmlContent: innerHtml,
        plainText: plainText,
        normalizedText: normalizedText,
        thoughts: thoughts
      });
    });

    return {
      title: title,
      model: model,
      date: formattedDate,
      url: (typeof window !== 'undefined' && window.location) ? window.location.href : '',
      messages: messages
    };
  }

  return {
    extractConversation: extractConversation,
    getConversationTitle: getConversationTitle
  };
})();
