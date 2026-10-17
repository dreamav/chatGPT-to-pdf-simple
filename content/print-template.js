/**
 * ChatGPT to PDF - Print Template Generator
 * Generates an isolated, print-ready HTML document with publication-grade CSS.
 */

window.ChatGPTPrintTemplate = (function () {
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

  function generateHtml(conversationData, options = {}) {
    const {
      theme = 'light',                // 'light' (clean paper) or 'dark'
      includeThoughts = true,         // include o1/o3 reasoning
      fontSize = 'normal',            // 'compact', 'normal', 'large'
      includeHeader = true,           // show title & metadata banner
      includeAvatars = true           // show role badges
    } = options;

    const isDark = theme === 'dark';

    // Font size scaling
    let bodyFontSize = '14px';
    let lineHeight = '1.6';
    if (fontSize === 'compact') {
      bodyFontSize = '12px';
      lineHeight = '1.5';
    } else if (fontSize === 'large') {
      bodyFontSize = '16px';
      lineHeight = '1.7';
    }

    // Build message elements
    const messagesHtml = conversationData.messages.map((msg, index) => {
      const isUser = msg.role === 'user';
      const roleClass = isUser ? 'msg-user' : 'msg-assistant';
      const badgeText = isUser ? 'You' : (msg.authorName || 'ChatGPT');
      const badgeIcon = isUser
        ? `<svg class="badge-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`
        : `<svg class="badge-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>`;

      // Optional Thoughts block
      let thoughtsHtml = '';
      if (includeThoughts && msg.thoughts && msg.thoughts.length > 0) {
        thoughtsHtml = msg.thoughts.map(th => `
          <div class="thought-container">
            <div class="thought-header">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z"/></svg>
              <span>${escapeHtml(th.label)}</span>
            </div>
            <div class="thought-content">
              ${th.html}
            </div>
          </div>
        `).join('');
      }

      return `
        <div class="message-block ${roleClass}" id="msg-item-${index}">
          ${includeAvatars ? `
            <div class="message-header">
              <span class="role-badge ${isUser ? 'badge-user' : 'badge-assistant'}">
                ${badgeIcon}
                <span>${escapeHtml(badgeText)}</span>
              </span>
            </div>
          ` : ''}
          ${thoughtsHtml}
          <div class="message-body">
            ${msg.htmlContent}
          </div>
        </div>
      `;
    }).join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(conversationData.title)} | PDF Export</title>
  <style>
    /* Reset & Base Fonts */
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: ${bodyFontSize};
      line-height: ${lineHeight};
      color: ${isDark ? '#e2e8f0' : '#1e293b'};
      background-color: ${isDark ? '#0f172a' : '#ffffff'};
      padding: 24px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .container {
      max-width: 860px;
      margin: 0 auto;
    }

    /* Document Header Banner */
    .document-header {
      border-bottom: 2px solid ${isDark ? '#334155' : '#e2e8f0'};
      padding-bottom: 16px;
      margin-bottom: 24px;
    }

    .header-top {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;
    }

    .app-icon {
      width: 28px;
      height: 28px;
      fill: #10a37f;
      flex-shrink: 0;
    }

    .document-title {
      font-size: 1.5rem;
      font-weight: 700;
      color: ${isDark ? '#f8fafc' : '#0f172a'};
      line-height: 1.3;
    }

    .document-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      font-size: 0.85rem;
      color: ${isDark ? '#94a3b8' : '#64748b'};
    }

    .meta-tag {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: ${isDark ? '#1e293b' : '#f1f5f9'};
      padding: 3px 10px;
      border-radius: 9999px;
      font-weight: 500;
    }

    /* Message Blocks */
    .message-block {
      margin-bottom: 20px;
      border-radius: 12px;
      padding: 16px;
      break-inside: auto;
      page-break-inside: auto;
    }

    .msg-user {
      background-color: ${isDark ? '#1e293b' : '#f8fafc'};
      border: 1px solid ${isDark ? '#334155' : '#e2e8f0'};
      break-after: avoid;
      page-break-after: avoid;
    }

    .msg-assistant {
      background-color: ${isDark ? '#0f172a' : '#ffffff'};
      border: 1px solid ${isDark ? '#1e293b' : '#f1f5f9'};
      break-inside: auto;
      page-break-inside: auto;
    }

    .message-header {
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      break-after: avoid;
      page-break-after: avoid;
    }

    .role-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .badge-user {
      background: #e0f2fe;
      color: #0369a1;
    }

    .badge-assistant {
      background: #dcfce7;
      color: #15803d;
    }

    .badge-icon {
      width: 14px;
      height: 14px;
    }

    /* Thoughts Block */
    .thought-container {
      background: ${isDark ? '#1e1b4b' : '#f5f3ff'};
      border-left: 3px solid #8b5cf6;
      border-radius: 0 8px 8px 0;
      padding: 10px 14px;
      margin-bottom: 14px;
      font-size: 0.9em;
      color: ${isDark ? '#c4b5fd' : '#5b21b6'};
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .thought-header {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
      margin-bottom: 6px;
    }

    .thought-content {
      line-height: 1.5;
    }

    /* Markdown & Typography Elements */
    .message-body {
      word-break: break-word;
    }

    .message-body p {
      margin-bottom: 12px;
    }

    .message-body p:last-child {
      margin-bottom: 0;
    }

    .message-body h1, .message-body h2, .message-body h3, .message-body h4 {
      margin-top: 18px;
      margin-bottom: 10px;
      font-weight: 700;
      color: ${isDark ? '#f1f5f9' : '#0f172a'};
      page-break-after: avoid;
      break-after: avoid;
    }

    .message-body h1 { font-size: 1.35em; border-bottom: 1px solid ${isDark ? '#334155' : '#e2e8f0'}; padding-bottom: 4px; }
    .message-body h2 { font-size: 1.2em; }
    .message-body h3 { font-size: 1.05em; }

    .message-body ul, .message-body ol {
      margin-left: 24px;
      margin-bottom: 14px;
    }

    .message-body li {
      margin-bottom: 4px;
    }

    .message-body blockquote {
      border-left: 4px solid #10a37f;
      padding-left: 12px;
      margin: 12px 0;
      color: ${isDark ? '#94a3b8' : '#475569'};
      font-style: italic;
    }

    /* Code Blocks */
    pre {
      background: ${isDark ? '#020617' : '#1e293b'} !important;
      color: #f8fafc !important;
      border-radius: 8px;
      padding: 14px 16px;
      margin: 14px 0;
      overflow-x: auto;
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      font-size: 0.88em;
      line-height: 1.5;
      page-break-inside: avoid;
      break-inside: avoid;
      position: relative;
    }

    pre[data-language]::before {
      content: attr(data-language);
      position: absolute;
      top: 6px;
      right: 12px;
      font-size: 0.72rem;
      text-transform: uppercase;
      font-weight: 700;
      color: #94a3b8;
      letter-spacing: 0.5px;
    }

    code {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
    }

    :not(pre) > code {
      background: ${isDark ? '#334155' : '#f1f5f9'};
      color: ${isDark ? '#f43f5e' : '#e11d48'};
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.88em;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 14px 0;
      page-break-inside: avoid;
      break-inside: avoid;
      font-size: 0.9em;
    }

    th, td {
      border: 1px solid ${isDark ? '#334155' : '#cbd5e1'};
      padding: 8px 12px;
      text-align: left;
    }

    th {
      background-color: ${isDark ? '#1e293b' : '#f8fafc'};
      font-weight: 600;
    }

    tr:nth-child(even) {
      background-color: ${isDark ? '#020617' : '#fcfcfd'};
    }

    /* Math / KaTeX rendering */
    .katex, .katex-display {
      font-size: 1.05em;
      margin: 8px 0;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    /* Images */
    img {
      max-width: 100%;
      height: auto;
      border-radius: 8px;
      margin: 10px 0;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    /* Document Footer */
    .document-footer {
      border-top: 1px solid ${isDark ? '#334155' : '#e2e8f0'};
      padding-top: 14px;
      margin-top: 32px;
      display: flex;
      justify-content: space-between;
      font-size: 0.75rem;
      color: ${isDark ? '#64748b' : '#94a3b8'};
    }

    /* Print Specific Media Styles */
    @media print {
      body {
        background: #ffffff !important;
        color: #0f172a !important;
        padding: 0 !important;
      }

      .container {
        max-width: 100% !important;
      }

      .msg-user {
        background-color: #f8fafc !important;
        border: 1px solid #e2e8f0 !important;
      }

      .message-block {
        break-inside: auto !important;
        page-break-inside: auto !important;
      }

      .msg-user {
        background-color: #f8fafc !important;
        border: 1px solid #e2e8f0 !important;
        break-after: avoid !important;
        page-break-after: avoid !important;
      }

      .msg-assistant {
        background-color: #ffffff !important;
        border: 1px solid #f1f5f9 !important;
        break-inside: auto !important;
        page-break-inside: auto !important;
      }

      .message-header {
        break-after: avoid !important;
        page-break-after: avoid !important;
      }

      p {
        orphans: 2;
        widows: 2;
      }

      pre {
        background: #1e293b !important;
        color: #f8fafc !important;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      table, tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      @page {
        margin: 12mm 12mm 12mm 12mm;
        size: auto;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    ${includeHeader ? `
      <header class="document-header">
        <div class="header-top">
          <svg class="app-icon" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
          <h1 class="document-title">${escapeHtml(conversationData.title)}</h1>
        </div>
        <div class="document-meta">
          <span class="meta-tag">🤖 ${escapeHtml(conversationData.model)}</span>
          <span class="meta-tag">📅 ${escapeHtml(conversationData.date)}</span>
          <span class="meta-tag">💬 ${conversationData.messages.length} messages</span>
        </div>
      </header>
    ` : ''}

    <main class="conversation-flow">
      ${messagesHtml}
    </main>

    <footer class="document-footer">
      <span>Exported with ChatGPT to PDF Exporter</span>
      <span>${escapeHtml(conversationData.url)}</span>
    </footer>
  </div>
</body>
</html>`;
  }

  return {
    generateHtml: generateHtml
  };
})();
