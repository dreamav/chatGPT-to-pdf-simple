/**
 * ChatGPT to PDF - Extractor Module
 * Fetches complete conversation tree from backend API (bypassing DOM virtualization)
 * with robust DOM fallback.
 */

window.ChatGPTExtractor = (function () {
  'use strict';

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Lightweight, robust Markdown to HTML renderer for ChatGPT API responses
   */
  function markdownToHtml(md) {
    if (!md) return '';

    // 1. Code blocks: ```lang ... ```
    const codeBlocks = [];
    let processed = md.replace(/```([a-zA-Z0-9_+#.-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
      const index = codeBlocks.length;
      const cleanLang = lang.trim().toLowerCase();
      const langAttr = cleanLang ? ` data-language="${escapeHtml(cleanLang)}"` : '';
      codeBlocks.push(`<pre${langAttr}><code>${escapeHtml(code.trim())}</code></pre>`);
      return `__CODE_BLOCK_${index}__`;
    });

    // 2. Math display blocks: $$ ... $$
    const mathBlocks = [];
    processed = processed.replace(/\$\$([\s\S]*?)\$\$/g, (match, math) => {
      const index = mathBlocks.length;
      mathBlocks.push(`<div class="math-block"><code>${escapeHtml(math.trim())}</code></div>`);
      return `__MATH_BLOCK_${index}__`;
    });

    // 3. Tables
    processed = processed.replace(/((\|[^\n]+\|\r?\n)((?:\|[^\n]+\|\r?\n)+))/g, (match) => {
      const lines = match.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) return match;

      const parseRow = (line) => line.split('|').slice(1, -1).map(c => c.trim());
      const headerCols = parseRow(lines[0]);
      const isSep = lines[1].replace(/[\s|:-]/g, '').length === 0;
      if (!isSep) return match;

      let tableHtml = '<table><thead><tr>';
      headerCols.forEach(col => {
        tableHtml += `<th>${escapeHtml(col)}</th>`;
      });
      tableHtml += '</tr></thead><tbody>';

      for (let i = 2; i < lines.length; i++) {
        const rowCols = parseRow(lines[i]);
        tableHtml += '<tr>';
        rowCols.forEach(col => {
          tableHtml += `<td>${escapeHtml(col)}</td>`;
        });
        tableHtml += '</tr>';
      }
      tableHtml += '</tbody></table>';
      return tableHtml;
    });

    // 4. Headings
    processed = processed.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    processed = processed.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    processed = processed.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // 5. Blockquotes
    processed = processed.replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>');

    // 6. Inline code
    processed = processed.replace(/`([^`]+)`/g, (match, code) => `<code>${escapeHtml(code)}</code>`);

    // 7. Bold and Italic
    processed = processed.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    processed = processed.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // 8. Lists
    processed = processed.replace(/^[\*\-] (.*$)/gim, '<li>$1</li>');
    processed = processed.replace(/(<li>[\s\S]*?<\/li>)/gim, '<ul>$1</ul>');
    processed = processed.replace(/<\/ul>\s*<ul>/g, '');

    // 9. Paragraphs
    const paragraphs = processed.split(/\n\s*\n/);
    processed = paragraphs.map(p => {
      const trimmed = p.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('<h') || trimmed.startsWith('<table') ||
          trimmed.startsWith('__CODE_BLOCK_') || trimmed.startsWith('__MATH_BLOCK_') ||
          trimmed.startsWith('<ul') || trimmed.startsWith('<ol') || trimmed.startsWith('<blockquote')) {
        return trimmed;
      }
      return `<p>${trimmed.replace(/\n/g, '<br>')}</p>`;
    }).filter(Boolean).join('\n');

    // Restore code blocks and math blocks
    codeBlocks.forEach((codeHtml, idx) => {
      processed = processed.replace(`__CODE_BLOCK_${idx}__`, codeHtml);
    });
    mathBlocks.forEach((mathHtml, idx) => {
      processed = processed.replace(`__MATH_BLOCK_${idx}__`, mathHtml);
    });

    return processed;
  }

  /**
   * Fetch active session access token
   */
  async function getAccessToken() {
    try {
      const res = await fetch('/api/auth/session', { credentials: 'include' });
      if (!res.ok) return null;
      const data = await res.json();
      return data.accessToken || null;
    } catch (e) {
      console.warn('ChatGPT to PDF: could not get access token:', e);
      return null;
    }
  }

  /**
   * Fetch complete conversation tree from backend API
   */
  async function fetchConversationFromBackend(conversationId) {
    const token = await getAccessToken();
    const headers = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`/backend-api/conversation/${conversationId}`, {
      headers: headers,
      credentials: 'include'
    });

    if (!res.ok) {
      throw new Error(`Backend API returned status ${res.status}`);
    }

    const data = await res.json();
    return parseConversationTree(data);
  }

  /**
   * Walk conversation tree from current_node to root to get complete chronological order
   */
  function parseConversationTree(data) {
    const { title, create_time, mapping, current_node } = data;
    if (!mapping || !current_node) {
      throw new Error('Invalid conversation payload');
    }

    const chain = [];
    let currId = current_node;

    while (currId && mapping[currId]) {
      const node = mapping[currId];
      chain.push(node);
      currId = node.parent;
    }

    // Reverse to chronological order (from message 1 to the end)
    chain.reverse();

    const messages = [];
    let detectedModel = 'ChatGPT';

    chain.forEach((node, idx) => {
      const msg = node.message;
      if (!msg) return;

      const role = msg.author?.role;
      // Skip system messages or hidden tool calls
      if (role !== 'user' && role !== 'assistant') return;

      if (msg.metadata?.model_slug) {
        detectedModel = msg.metadata.model_slug;
      }

      // Extract text content
      let text = '';
      if (msg.content) {
        if (Array.isArray(msg.content.parts)) {
          text = msg.content.parts.map(p => {
            if (typeof p === 'string') return p;
            if (p && p.text) return p.text;
            return '';
          }).join('\n');
        } else if (typeof msg.content.text === 'string') {
          text = msg.content.text;
        }
      }

      if (!text.trim()) return;

      // Extract thinking / thoughts
      const thoughts = [];
      if (msg.metadata) {
        if (msg.metadata.thought) {
          thoughts.push({
            label: 'Thinking Process',
            html: `<p>${escapeHtml(msg.metadata.thought)}</p>`
          });
        }
      }

      const htmlContent = markdownToHtml(text);

      messages.push({
        id: msg.id || `msg-${idx}`,
        role: role,
        authorName: role === 'user' ? 'You' : (msg.metadata?.model_slug || 'ChatGPT'),
        htmlContent: htmlContent,
        plainText: text,
        normalizedText: text.replace(/\s+/g, ' ').trim(),
        thoughts: thoughts
      });
    });

    const dateStr = create_time
      ? new Date(create_time * 1000).toLocaleDateString(undefined, {
          year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        })
      : new Date().toLocaleDateString(undefined, {
          year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

    return {
      title: title || 'ChatGPT Conversation',
      model: detectedModel,
      date: dateStr,
      url: window.location.href,
      messages: messages
    };
  }

  /**
   * DOM Extractor Fallback (used if not in /c/ or offline)
   */
  function extractFromDOM() {
    let title = document.title.replace(/\s*[-–|]\s*(ChatGPT|OpenAI).*$/i, '').trim();
    if (!title || title.toLowerCase() === 'chatgpt') {
      title = 'ChatGPT Conversation';
    }

    const messages = [];
    const seenSignatures = new Set();
    let lastText = '';

    // Search articles or conversation turns
    const main = document.querySelector('main') || document.body;
    let articles = Array.from(main.querySelectorAll('article'));
    if (articles.length === 0) {
      articles = Array.from(document.querySelectorAll('article, [data-testid^="conversation-turn-"]'));
    }

    // Filter nested
    articles = articles.filter(node => !articles.some(other => other !== node && other.contains(node)));

    articles.forEach((art, idx) => {
      const isUser = art.querySelector('[data-message-author-role="user"]') ||
                     art.getAttribute('data-message-author-role') === 'user' ||
                     art.querySelector('[data-testid="user-avatar"]') ||
                     art.querySelector('.font-user-message');
      const role = isUser ? 'user' : 'assistant';

      const clone = art.cloneNode(true);
      // Remove buttons
      clone.querySelectorAll('button, svg, [aria-label*="Copy"]').forEach(el => el.remove());

      const contentEl = clone.querySelector('.markdown, .prose, .whitespace-pre-wrap, .font-user-message') || clone;
      const text = contentEl.textContent.trim();
      const normalized = text.replace(/\s+/g, ' ').trim();

      if (!normalized) return;
      if (lastText === normalized) return; // avoid duplicate in a row

      const sig = `${role}:::${normalized.slice(0, 150)}:::${normalized.length}`;
      if (seenSignatures.has(sig)) return;

      seenSignatures.add(sig);
      lastText = normalized;

      messages.push({
        id: `dom-msg-${idx}`,
        role: role,
        authorName: role === 'user' ? 'You' : 'ChatGPT',
        htmlContent: contentEl.innerHTML.trim(),
        plainText: text,
        normalizedText: normalized,
        thoughts: []
      });
    });

    return {
      title: title,
      model: 'ChatGPT',
      date: new Date().toLocaleDateString(undefined, {
        year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
      }),
      url: window.location.href,
      messages: messages
    };
  }

  /**
   * Main entrypoint: API first, DOM fallback
   */
  async function extractConversation() {
    // Check if URL has conversation ID: /c/<uuid>
    const match = window.location.pathname.match(/\/c\/([a-zA-Z0-9-]+)/);
    if (match && match[1]) {
      try {
        const conversationId = match[1];
        const apiData = await fetchConversationFromBackend(conversationId);
        if (apiData && apiData.messages && apiData.messages.length > 0) {
          return apiData;
        }
      } catch (err) {
        console.warn('ChatGPT to PDF: Backend fetch error, falling back to DOM:', err);
      }
    }

    // Fallback: DOM extraction
    return extractFromDOM();
  }

  return {
    extractConversation: extractConversation
  };
})();
