<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>GolpoGhor — Anonymous 1-on-1 Chat</title>
  <meta name="description" content="Talk to random strangers anonymously in real time. No login, no history. Match by interests in English or Bangla." />

  <!-- Open Graph / Social Share Preview -->
  <meta property="og:type" content="website" />
  <meta property="og:title" content="GolpoGhor — Talk to Someone New" />
  <meta property="og:description" content="Instant 100% anonymous 1-on-1 text chat. No sign-up required. Add your interests and start chatting now!" />
  <meta property="og:url" content="https://two-strangers-bd.onrender.com" />
  <meta name="theme-color" content="#6366f1" />

  <!-- Modern Fonts (English + Crisp Bangla) -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />

  <!-- Inline SVG Favicon -->
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%236366f1'/%3E%3Cstop offset='100%25' stop-color='%23ec4899'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' fill='white' font-family='sans-serif' font-weight='800' font-size='26'%3EGG%3C/text%3E%3C/svg%3E" />

  <style>
    :root {
      --bg: #070a13;
      --bg-glow-1: rgba(99, 102, 241, 0.22);
      --bg-glow-2: rgba(236, 72, 153, 0.16);
      --surface: rgba(17, 24, 39, 0.78);
      --surface-solid: #111827;
      --surface-2: rgba(30, 41, 59, 0.7);
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(148, 163, 184, 0.28);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #6366f1;
      --accent-2: #ec4899;
      --accent-grad: linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #ec4899 100%);
      --danger: #f43f5e;
      --warn: #f59e0b;
      --green: #22c55e;
      --you-bg: linear-gradient(135deg, #6366f1, #7c3aed);
      --stranger-bg: rgba(30, 41, 59, 0.92);
      --shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    }

    [data-theme="light"] {
      --bg: #f1f5f9;
      --bg-glow-1: rgba(99, 102, 241, 0.14);
      --bg-glow-2: rgba(236, 72, 153, 0.11);
      --surface: rgba(255, 255, 255, 0.88);
      --surface-solid: #ffffff;
      --surface-2: rgba(241, 245, 249, 0.92);
      --border: rgba(15, 23, 42, 0.1);
      --border-strong: rgba(15, 23, 42, 0.18);
      --text: #0f172a;
      --muted: #64748b;
      --stranger-bg: #e2e8f0;
      --shadow: 0 20px 50px rgba(15, 23, 42, 0.08);
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: "Plus Jakarta Sans", "Hind Siliguri", -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-tap-highlight-color: transparent;
    }

    body {
      background: var(--bg);
      color: var(--text);
      height: 100dvh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      position: relative;
    }

    .bg-orb {
      position: fixed;
      border-radius: 50%;
      filter: blur(90px);
      pointer-events: none;
      z-index: 0;
    }
    .bg-orb-1 {
      width: 420px;
      height: 420px;
      background: var(--bg-glow-1);
      top: -120px;
      left: -100px;
    }
    .bg-orb-2 {
      width: 380px;
      height: 380px;
      background: var(--bg-glow-2);
      bottom: -120px;
      right: -80px;
    }

    header {
      position: relative;
      z-index: 10;
      background: var(--surface);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-bottom: 1px solid var(--border);
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-shrink: 0;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 1.18rem;
      letter-spacing: -0.4px;
      cursor: pointer;
      user-select: none;
    }

    .brand-text {
      background: linear-gradient(90deg, var(--text) 40%, #a5b4fc 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    [data-theme="light"] .brand-text {
      background: linear-gradient(90deg, #0f172a 30%, #4f46e5 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .logo-badge {
      width: 35px;
      height: 35px;
      border-radius: 11px;
      background: var(--accent-grad);
      display: grid;
      place-items: center;
      color: #fff;
      font-size: 0.9rem;
      font-weight: 800;
      box-shadow: 0 6px 18px rgba(99, 102, 241, 0.35);
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .online-pill {
      display: flex;
      align-items: center;
      gap: 7px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--green);
      position: relative;
    }

    .dot::after {
      content: "";
      position: absolute;
      inset: -3px;
      border-radius: 50%;
      background: var(--green);
      opacity: 0.45;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0% { transform: scale(0.9); opacity: 0.6; }
      70% { transform: scale(1.9); opacity: 0; }
      100% { transform: scale(1.9); opacity: 0; }
    }

    .icon-btn {
      background: var(--surface-2);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 10px;
      height: 34px;
      padding: 0 11px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      cursor: pointer;
      font-size: 0.8rem;
      font-weight: 600;
      transition: all 0.18s ease;
    }

    .icon-btn:hover { border-color: var(--accent); transform: translateY(-1px); }

    .icon-btn svg {
      width: 15px;
      height: 15px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    #landingView {
      position: relative;
      z-index: 5;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      overflow-y: auto;
    }

    .card {
      width: 100%;
      max-width: 470px;
      background: var(--surface);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--border);
      border-radius: 24px;
      padding: 32px 26px 26px;
      text-align: center;
      box-shadow: var(--shadow);
      animation: fadeUp 0.3s ease;
    }

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .hero-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
      font-weight: 700;
      color: #a5b4fc;
      background: rgba(99, 102, 241, 0.14);
      border: 1px solid rgba(99, 102, 241, 0.3);
      padding: 5px 12px;
      border-radius: 999px;
      margin-bottom: 14px;
    }

    [data-theme="light"] .hero-badge { color: #4f46e5; }

    .card h1 {
      font-size: 1.85rem;
      font-weight: 800;
      letter-spacing: -0.5px;
      margin-bottom: 10px;
      line-height: 1.2;
    }

    .card p {
      color: var(--muted);
      font-size: 0.93rem;
      line-height: 1.55;
      margin-bottom: 22px;
    }

    .trust-row {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 22px;
    }

    .trust-pill {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--muted);
      background: var(--surface-2);
      border: 1px solid var(--border);
      padding: 4px 10px;
      border-radius: 8px;
    }

    .tag-box { text-align: left; margin-bottom: 20px; }

    .tag-box label {
      display: block;
      font-size: 0.8rem;
      color: var(--muted);
      margin-bottom: 8px;
      font-weight: 600;
    }

    .tag-input-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 8px 10px;
      min-height: 48px;
      align-items: center;
      transition: border-color 0.2s, box-shadow 0.2s;
    }

    .tag-input-wrap:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.18);
    }

    .tag-input-wrap input {
      border: none;
      background: transparent;
      color: var(--text);
      outline: none;
      flex: 1;
      min-width: 130px;
      font-size: 0.9rem;
      padding: 4px;
    }

    .tag-chip {
      background: rgba(99, 102, 241, 0.2);
      color: #c7d2fe;
      border: 1px solid rgba(99, 102, 241, 0.45);
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    [data-theme="light"] .tag-chip { color: #4338ca; background: rgba(99, 102, 241, 0.12); }

    .tag-chip button {
      background: none;
      border: none;
      color: inherit;
      cursor: pointer;
      font-weight: 700;
      font-size: 0.95rem;
      line-height: 1;
    }

    .quick-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }

    .quick-tag {
      background: var(--surface-2);
      color: var(--muted);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }

    .quick-tag.active {
      background: rgba(99, 102, 241, 0.22);
      border-color: var(--accent);
      color: #c7d2fe;
    }

    [data-theme="light"] .quick-tag.active { color: #4338ca; }

    .primary-btn {
      width: 100%;
      padding: 14px 18px;
      border: none;
      border-radius: 14px;
      background: var(--accent-grad);
      color: #fff;
      font-size: 1rem;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      box-shadow: 0 10px 26px rgba(99, 102, 241, 0.35);
    }

    .footer-links {
      margin-top: 18px;
      font-size: 0.78rem;
      color: var(--muted);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .text-link {
      background: none;
      border: none;
      color: #818cf8;
      cursor: pointer;
      font-size: 0.78rem;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    /* CHAT VIEW */
    #chatView {
      position: relative;
      z-index: 5;
      flex: 1;
      display: none;
      flex-direction: column;
      max-width: 840px;
      width: 100%;
      margin: 14px auto;
      min-height: 0;
      background: var(--surface);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--border);
      border-radius: 22px;
      overflow: hidden;
      box-shadow: var(--shadow);
    }

    .chat-status-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 18px;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border);
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text);
    }

    .status-left { display: flex; align-items: center; gap: 9px; }

    .status-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--warn);
    }
    .status-dot.connected { background: var(--green); box-shadow: 0 0 8px var(--green); }
    .status-dot.disconnected { background: var(--danger); }
    .status-dot.searching { background: var(--accent); animation: pulse 1.2s infinite; }

    .report-btn {
      background: rgba(244, 63, 94, 0.1);
      border: 1px solid rgba(244, 63, 94, 0.3);
      color: #fb7185;
      padding: 5px 11px;
      border-radius: 8px;
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
    }

    #messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 11px;
      -webkit-overflow-scrolling: touch;
    }

    #messages::-webkit-scrollbar { width: 6px; }
    #messages::-webkit-scrollbar-track { background: transparent; }
    #messages::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; }

    .sys-msg {
      align-self: center;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--muted);
      padding: 7px 15px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 500;
      text-align: center;
      margin: 4px 0;
    }

    .sys-msg.warn {
      background: rgba(245, 158, 11, 0.12);
      border-color: rgba(245, 158, 11, 0.4);
      color: var(--warn);
    }

    .sys-msg.match-tag {
      background: rgba(99, 102, 241, 0.14);
      border-color: rgba(99, 102, 241, 0.35);
      color: #a5b4fc;
    }

    [data-theme="light"] .sys-msg.match-tag { color: #4338ca; }

    .msg-row {
      display: flex;
      flex-direction: column;
      max-width: 78%;
    }

    .msg-row.you { align-self: flex-end; align-items: flex-end; }
    .msg-row.stranger { align-self: flex-start; align-items: flex-start; }

    .msg-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.7rem;
      color: var(--muted);
      margin-bottom: 4px;
      padding: 0 5px;
      font-weight: 600;
    }

    .bubble {
      padding: 10px 14px;
      border-radius: 18px;
      font-size: 0.94rem;
      line-height: 1.5;
      word-wrap: break-word;
      white-space: pre-wrap;
      transition: opacity 0.15s ease;
    }

    .msg-row.you .bubble {
      background: var(--you-bg);
      color: #fff;
      border-bottom-right-radius: 5px;
    }

    .msg-row.you.pending .bubble {
      opacity: 0.65;
    }

    .msg-row.stranger .bubble {
      background: var(--stranger-bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-bottom-left-radius: 5px;
    }

    #typingIndicator {
      padding: 0 18px 8px;
      font-size: 0.8rem;
      color: var(--muted);
      min-height: 24px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .typing-dots { display: inline-flex; gap: 3px; align-items: center; }

    .typing-dots span {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--accent);
      animation: bounce 1.2s infinite ease-in-out;
    }
    .typing-dots span:nth-child(2) { animation-delay: 0.15s; }
    .typing-dots span:nth-child(3) { animation-delay: 0.3s; }

    @keyframes bounce {
      0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
      40% { transform: translateY(-4px); opacity: 1; }
    }

    .chat-controls {
      background: var(--surface-2);
      border-top: 1px solid var(--border);
      padding: 10px 12px;
      display: flex;
      gap: 8px;
      align-items: center;
      flex-shrink: 0;
    }

    #actionBtn {
      min-width: 86px;
      height: 44px;
      padding: 0 12px;
      border-radius: 12px;
      border: 1px solid var(--border-strong);
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
      background: var(--surface-solid);
      color: var(--text);
    }

    #actionBtn.confirm { background: var(--warn); color: #000; border-color: var(--warn); }
    #actionBtn.new-chat { background: var(--accent-grad); color: #fff; border: none; }

    #msgInput {
      flex: 1;
      height: 44px;
      padding: 0 14px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--surface-solid);
      color: var(--text);
      font-size: 0.94rem;
      outline: none;
    }

    #msgInput:focus { border-color: var(--accent); }
    #msgInput:disabled { opacity: 0.5; cursor: not-allowed; }

    #sendBtn {
      height: 44px;
      padding: 0 18px;
      border-radius: 12px;
      border: none;
      background: var(--accent-grad);
      color: #fff;
      font-weight: 700;
      font-size: 0.88rem;
      cursor: pointer;
    }

    #sendBtn:disabled { opacity: 0.45; cursor: not-allowed; }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 23, 0.78);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 18px;
      z-index: 100;
    }

    .modal-backdrop.open { display: flex; }

    .modal {
      width: 100%;
      max-width: 420px;
      background: var(--surface-solid);
      border: 1px solid var(--border-strong);
      border-radius: 20px;
      padding: 24px;
      text-align: left;
      box-shadow: var(--shadow);
    }

    .modal h2 { font-size: 1.22rem; margin-bottom: 10px; font-weight: 800; }
    .modal ul { margin: 10px 0 20px 18px; color: var(--muted); font-size: 0.88rem; line-height: 1.7; }
    .modal p { color: var(--muted); font-size: 0.88rem; line-height: 1.6; margin-bottom: 14px; }

    .modal-actions { display: flex; gap: 10px; justify-content: flex-end; }

    .sec-btn {
      padding: 10px 16px;
      border-radius: 11px;
      border: 1px solid var(--border-strong);
      background: var(--surface-2);
      color: var(--text);
      font-weight: 600;
      cursor: pointer;
    }

    #toast {
      position: fixed;
      bottom: 26px;
      left: 50%;
      transform: translateX(-50%) translateY(10px);
      background: #10b981;
      color: #fff;
      padding: 10px 20px;
      border-radius: 999px;
      font-size: 0.84rem;
      font-weight: 700;
      opacity: 0;
      pointer-events: none;
      transition: all 0.2s ease;
      z-index: 200;
    }

    #toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    /* Mobile Performance & Fullscreen Optimization */
    @media (max-width: 640px) {
      body {
        background: radial-gradient(circle at top left, rgba(99, 102, 241, 0.14), transparent 50%), var(--bg);
      }
      .bg-orb { display: none; }
      header, .card, #chatView {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }
      header {
        padding: 10px 12px;
        background: var(--surface-solid);
      }
      .brand { font-size: 1.02rem; }
      .logo-badge { width: 31px; height: 31px; font-size: 0.82rem; }
      .online-pill { padding: 5px 9px; font-size: 0.74rem; }
      .icon-btn { height: 32px; padding: 0 8px; font-size: 0.75rem; }
      .card {
        padding: 24px 18px 20px;
        border-radius: 20px;
        background: var(--surface-solid);
      }
      .card h1 { font-size: 1.55rem; }
      #chatView {
        margin: 0;
        border: none;
        border-radius: 0;
        background: var(--bg);
      }
      #actionBtn { min-width: 72px; padding: 0 10px; font-size: 0.8rem; }
      #sendBtn { padding: 0 14px; }
      .msg-row { max-width: 86%; }
    }
  </style>
</head>
<body>
  <div class="bg-orb bg-orb-1"></div>
  <div class="bg-orb bg-orb-2"></div>

  <header>
    <div class="brand" id="homeBtn">
      <div class="logo-badge">GG</div>
      <span class="brand-text">GolpoGhor</span>
    </div>
    <div class="header-right">
      <div class="online-pill">
        <span class="dot"></span>
        <span id="onlineCount">1</span>
        <span data-i18n="online">Online</span>
      </div>
      <button class="icon-btn" id="shareBtn" title="Share">
        <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
      </button>
      <button class="icon-btn" id="langBtn">বাংলা</button>
      <button class="icon-btn" id="themeBtn" title="Toggle Theme">☀️</button>
    </div>
  </header>

  <main id="landingView">
    <div class="card">
      <div class="hero-badge">✨ <span data-i18n="badge">100% Anonymous &amp; Free</span></div>
      <h1 data-i18n="title">Talk to a Stranger</h1>
      <p data-i18n="subtitle">Instant anonymous 1-on-1 text chat. No login, no history. Add interests to match faster with similar people.</p>

      <div class="trust-row">
        <span class="trust-pill" data-i18n="trust1">🔒 No Sign-up</span>
        <span class="trust-pill" data-i18n="trust2">⚡ Instant Match</span>
        <span class="trust-pill" data-i18n="trust3">🛡️ Safe Filter</span>
      </div>

      <div class="tag-box">
        <label data-i18n="tagsLabel">Your Interests (optional, press Enter)</label>
        <div class="tag-input-wrap" id="tagContainer">
          <input type="text" id="tagInput" placeholder="e.g. Dhaka, Anime, Cricket..." />
        </div>
        <div class="quick-tags">
          <button class="quick-tag" data-tag="Dhaka">+ Dhaka</button>
          <button class="quick-tag" data-tag="Cricket">+ Cricket</button>
          <button class="quick-tag" data-tag="Anime">+ Anime</button>
          <button class="quick-tag" data-tag="Study">+ Study</button>
          <button class="quick-tag" data-tag="Music">+ Music</button>
        </div>
      </div>

      <button class="primary-btn" id="startBtn">
        <span data-i18n="startBtn">Start Chatting</span>
        <span>→</span>
      </button>

      <div class="footer-links">
        <span data-i18n="rules">Be respectful. You must be 18+ to use this chat.</span>
        <div>
          <button class="text-link" id="openPrivacyBtn" data-i18n="privacyLink">Terms &amp; Privacy Policy</button>
        </div>
      </div>
    </div>
  </main>

  <section id="chatView">
    <div class="chat-status-bar">
      <div class="status-left">
        <span class="status-dot searching" id="statusDot"></span>
        <span id="statusText">Looking for someone...</span>
      </div>
      <button class="report-btn" id="reportBtn" style="display:none;" data-i18n="report">Report</button>
    </div>

    <div id="messages"></div>
    <div id="typingIndicator"></div>

    <div class="chat-controls">
      <button id="actionBtn">Stop</button>
      <input type="text" id="msgInput" placeholder="Type a message..." autocomplete="off" disabled />
      <button id="sendBtn" disabled>
        <span data-i18n="send">Send</span>
      </button>
    </div>
  </section>

  <!-- 18+ Consent Modal -->
  <div class="modal-backdrop" id="ageModal">
    <div class="modal">
      <h2 data-i18n="ageTitle">Before You Start (18+)</h2>
      <p data-i18n="ageDesc">To keep GolpoGhor safe and enjoyable for everyone, please confirm:</p>
      <ul>
        <li data-i18n="rule1">You are at least 18 years old.</li>
        <li data-i18n="rule2">No harassment, hate speech, or spam links.</li>
        <li data-i18n="rule3">Never share personal info (phone number, password, address).</li>
      </ul>
      <div class="modal-actions">
        <button class="sec-btn" id="cancelAgeBtn" data-i18n="cancel">Cancel</button>
        <button class="primary-btn" style="width:auto; padding:10px 18px; font-size:0.9rem;" id="confirmAgeBtn" data-i18n="agreeBtn">I'm 18+ &amp; Agree</button>
      </div>
    </div>
  </div>

  <!-- Privacy & Terms Modal -->
  <div class="modal-backdrop" id="privacyModal">
    <div class="modal">
      <h2 data-i18n="privacyTitle">Terms &amp; Privacy</h2>
      <p data-i18n="privacyBody1">GolpoGhor does not require registration and does not store your chat history in any permanent database.</p>
      <p data-i18n="privacyBody2">IP addresses and active chats may be temporarily monitored in memory solely for safety, anti-spam, and abuse moderation.</p>
      <div class="modal-actions">
        <button class="primary-btn" style="width:auto; padding:9px 20px; font-size:0.9rem;" id="closePrivacyBtn" data-i18n="close">Close</button>
      </div>
    </div>
  </div>

  <div id="toast">Link copied!</div>

  <script src="/socket.io/socket.io.js"></script>
  <script>
    const socket = io({
      transports: ['websocket', 'polling'],
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000
    });

    const landingView = document.getElementById('landingView');
    const chatView = document.getElementById('chatView');
    const onlineCountEl = document.getElementById('onlineCount');
    const tagInput = document.getElementById('tagInput');
    const tagContainer = document.getElementById('tagContainer');
    const startBtn = document.getElementById('startBtn');
    const messagesEl = document.getElementById('messages');
    const statusText = document.getElementById('statusText');
    const statusDot = document.getElementById('statusDot');
    const typingIndicator = document.getElementById('typingIndicator');
    const actionBtn = document.getElementById('actionBtn');
    const msgInput = document.getElementById('msgInput');
    const sendBtn = document.getElementById('sendBtn');
    const reportBtn = document.getElementById('reportBtn');
    const langBtn = document.getElementById('langBtn');
    const themeBtn = document.getElementById('themeBtn');
    const shareBtn = document.getElementById('shareBtn');
    const homeBtn = document.getElementById('homeBtn');
    const ageModal = document.getElementById('ageModal');
    const cancelAgeBtn = document.getElementById('cancelAgeBtn');
    const confirmAgeBtn = document.getElementById('confirmAgeBtn');
    const privacyModal = document.getElementById('privacyModal');
    const openPrivacyBtn = document.getElementById('openPrivacyBtn');
    const closePrivacyBtn = document.getElementById('closePrivacyBtn');
    const toast = document.getElementById('toast');

    let tags = [];
    let chatState = 'idle';
    let confirmStop = false;
    let typingTimeout = null;
    let isTypingSent = false;
    let lastSentAt = 0;
    let audioCtx = null;
    let lang = 'en';

    const i18n = {
      en: {
        online: 'Online',
        badge: '100% Anonymous & Free',
        title: 'Talk to a Stranger',
        subtitle: 'Instant anonymous 1-on-1 text chat. No login, no history. Add interests to match faster with similar people.',
        trust1: '🔒 No Sign-up',
        trust2: '⚡ Instant Match',
        trust3: '🛡️ Safe Filter',
        tagsLabel: 'Your Interests (optional, press Enter)',
        startBtn: 'Start Chatting',
        rules: 'Be respectful. You must be 18+ to use this chat.',
        privacyLink: 'Terms & Privacy Policy',
        report: 'Report',
        send: 'Send',
        searching: 'Looking for someone to chat with...',
        connectedStatus: 'Connected with a Stranger',
        connected: 'You are now chatting with a random stranger. Say hi!',
        commonPrefix: 'Common interests: ',
        disconnected: 'Stranger has disconnected.',
        youDisconnected: 'You have disconnected.',
        typing: 'Stranger is typing',
        stop: 'Stop',
        really: 'Really?',
        newChat: 'New Chat',
        you: 'You',
        stranger: 'Stranger',
        placeholder: 'Type a message...',
        ageTitle: 'Before You Start (18+)',
        ageDesc: 'To keep GolpoGhor safe and enjoyable for everyone, please confirm:',
        rule1: 'You are at least 18 years old.',
        rule2: 'No harassment, hate speech, or spam links.',
        rule3: 'Never share personal info (phone number, password, address).',
        cancel: 'Cancel',
        agreeBtn: "I'm 18+ & Agree",
        privacyTitle: 'Terms & Privacy',
        privacyBody1: 'GolpoGhor does not require registration and does not store your chat history in any permanent database.',
        privacyBody2: 'IP addresses and active chats may be temporarily monitored in memory solely for safety, anti-spam, and abuse moderation.',
        close: 'Close',
        copied: 'GolpoGhor link copied! Share with friends.'
      },
      bn: {
        online: 'অনলাইন',
        badge: '১০০% অ্যানোনিমাস ও ফ্রি',
        title: 'অপরিচিত কারো সাথে গল্প করুন',
        subtitle: 'কোনো লগইন ছাড়াই ইনস্ট্যান্ট অ্যানোনিমাস চ্যাট। একই পছন্দের মানুষ খুঁজতে ইন্টারেস্ট ট্যাগ যোগ করুন।',
        trust1: '🔒 লগইন লাগে না',
        trust2: '⚡ ফাস্ট ম্যাচিং',
        trust3: '🛡️ সেফটি ফিল্টার',
        tagsLabel: 'আপনার ইন্টারেস্ট (ঐচ্ছিক, Enter চাপুন)',
        startBtn: 'চ্যাট শুরু করুন',
        rules: 'ভদ্রতা বজায় রাখুন। চ্যাটটি ১৮+ ইউজারদের জন্য।',
        privacyLink: 'নিয়মাবলী ও প্রাইভেসি পলিসি',
        report: 'রিপোর্ট',
        send: 'পাঠান',
        searching: 'একজন স্ট্রেঞ্জার খোঁজা হচ্ছে...',
        connectedStatus: 'স্ট্রেঞ্জারের সাথে কানেক্টেড',
        connected: 'একজন স্ট্রেঞ্জারের সাথে কানেক্ট হয়েছেন। হাই বলুন!',
        commonPrefix: 'আপনাদের কমন ইন্টারেস্ট: ',
        disconnected: 'স্ট্রেঞ্জার ডিসকানেক্ট করে দিয়েছেন।',
        youDisconnected: 'আপনি চ্যাট শেষ করেছেন।',
        typing: 'স্ট্রেঞ্জার টাইপ করছেন',
        stop: 'থামুন',
        really: 'নিশ্চিত?',
        newChat: 'নতুন চ্যাট',
        you: 'আপনি',
        stranger: 'স্ট্রেঞ্জার',
        placeholder: 'মেসেজ লিখুন...',
        ageTitle: 'শুরু করার আগে (১৮+)',
        ageDesc: 'গল্পঘরে সবার জন্য নিরাপদ পরিবেশ রাখতে নিচের নিয়মগুলো নিশ্চিত করুন:',
        rule1: 'আপনার বয়স কমপক্ষে ১৮ বছর।',
        rule2: 'কোনো গালাগালি, হয়রানি বা স্প্যাম লিংক শেয়ার করবেন না।',
        rule3: 'নিজের ব্যক্তিগত তথ্য (ফোন নম্বর, ঠিকানা, পাসওয়ার্ড) দেবেন না।',
        cancel: 'বাতিল',
        agreeBtn: 'আমি ১৮+ ও সম্মত',
        privacyTitle: 'নিয়মাবলী ও প্রাইভেসি',
        privacyBody1: 'গল্পঘরে কোনো অ্যাকাউন্ট লাগে না এবং কোনো চ্যাট স্থায়ী ডাটাবেজে সেভ করা হয় না।',
        privacyBody2: 'শুধুমাত্র সেফটি, স্প্যাম ও রিপোর্ট নিয়ন্ত্রণের জন্য সাময়িকভাবে মেমোরিতে IP ও চ্যাট মডারেশন চালু থাকতে পারে।',
        close: 'বন্ধ করুন',
        copied: 'গল্পঘর লিংক কপি হয়েছে! বন্ধুদের শেয়ার করুন।'
      }
    };

    function t(key) { return i18n[lang][key]; }

    function getTimeStr() {
      return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2200);
    }

    function setStatus(state, text) {
      statusDot.className = 'status-dot ' + state;
      statusText.textContent = text;
    }

    function applyLanguage() {
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        el.textContent = t(el.dataset.i18n);
      });
      msgInput.placeholder = t('placeholder');
      langBtn.textContent = lang === 'en' ? 'বাংলা' : 'EN';
      updateActionButton();
    }

    // Reuse single AudioContext so mobile browsers never freeze or lag
    function playBeep(freq = 620) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.value = 0.035;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.07);
      } catch (_) {}
    }

    function syncQuickTagStates() {
      document.querySelectorAll('.quick-tag').forEach((btn) => {
        const active = tags.some((x) => x.toLowerCase() === btn.dataset.tag.toLowerCase());
        btn.classList.toggle('active', active);
      });
    }

    function renderTags() {
      tagContainer.querySelectorAll('.tag-chip').forEach((el) => el.remove());
      tags.forEach((tag) => {
        const chip = document.createElement('span');
        chip.className = 'tag-chip';
        chip.textContent = tag;
        const rm = document.createElement('button');
        rm.textContent = '×';
        rm.onclick = () => {
          tags = tags.filter((x) => x !== tag);
          renderTags();
        };
        chip.appendChild(rm);
        tagContainer.insertBefore(chip, tagInput);
      });
      syncQuickTagStates();
    }

    function addTag(val) {
      const clean = val.trim().slice(0, 20);
      if (!clean) return;
      const existing = tags.find((x) => x.toLowerCase() === clean.toLowerCase());
      if (existing) {
        tags = tags.filter((x) => x !== existing);
        renderTags();
        return;
      }
      if (tags.length >= 5) return;
      tags.push(clean);
      renderTags();
      tagInput.value = '';
    }

    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        const clean = tagInput.value.trim().slice(0, 20);
        if (clean && !tags.some((x) => x.toLowerCase() === clean.toLowerCase()) && tags.length < 5) {
          tags.push(clean);
          renderTags();
        }
        tagInput.value = '';
      }
    });

    document.querySelectorAll('.quick-tag').forEach((btn) => {
      btn.addEventListener('click', () => addTag(btn.dataset.tag));
    });

    function addSystemMessage(text, variant = '') {
      const div = document.createElement('div');
      div.className = variant ? `sys-msg ${variant}` : 'sys-msg';
      div.textContent = text;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function addChatMessage(sender, text, isPending = false) {
      const row = document.createElement('div');
      row.className = `msg-row ${sender}${isPending ? ' pending' : ''}`;

      const meta = document.createElement('div');
      meta.className = 'msg-meta';
      meta.textContent = `${sender === 'you' ? t('you') : t('stranger')} · ${getTimeStr()}`;

      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.textContent = text;

      row.appendChild(meta);
      row.appendChild(bubble);
      messagesEl.appendChild(row);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function setTyping(isTyping) {
      if (!isTyping) {
        typingIndicator.innerHTML = '';
        return;
      }
      typingIndicator.innerHTML = `<span>${t('typing')}</span><span class="typing-dots"><span></span><span></span><span></span></span>`;
    }

    function resetTypingOut() {
      if (isTypingSent) {
        isTypingSent = false;
        socket.emit('typing', false);
      }
      clearTimeout(typingTimeout);
    }

    function updateActionButton() {
      actionBtn.className = '';
      if (chatState === 'disconnected') {
        actionBtn.textContent = t('newChat');
        actionBtn.classList.add('new-chat');
      } else if (confirmStop) {
        actionBtn.textContent = t('really');
        actionBtn.classList.add('confirm');
      } else {
        actionBtn.textContent = t('stop');
      }
    }

    function beginSearchNow() {
      if (tagInput.value.trim()) {
        const clean = tagInput.value.trim().slice(0, 20);
        if (!tags.some((x) => x.toLowerCase() === clean.toLowerCase()) && tags.length < 5) {
          tags.push(clean);
          renderTags();
        }
        tagInput.value = '';
      }
      landingView.style.display = 'none';
      chatView.style.display = 'flex';
      messagesEl.innerHTML = '';
      setTyping(false);
      resetTypingOut();
      chatState = 'searching';
      confirmStop = false;
      msgInput.disabled = true;
      sendBtn.disabled = true;
      reportBtn.style.display = 'none';
      setStatus('searching', t('searching'));
      addSystemMessage(t('searching'));
      updateActionButton();
      socket.emit('find_stranger', { tags });
    }

    function startSearch() {
      if (localStorage.getItem('ts_age_ok') !== '1') {
        ageModal.classList.add('open');
        return;
      }
      beginSearchNow();
    }

    function sendMessage() {
      const text = msgInput.value.trim();
      if (!text || chatState !== 'connected') return;

      const now = Date.now();
      if (now - lastSentAt < 380) return;
      lastSentAt = now;

      // Instant display (WhatsApp-style) — confirmed or removed on server reply
      addChatMessage('you', text, true);
      socket.emit('send_message', { text });
      resetTypingOut();
      msgInput.value = '';
      msgInput.focus();
    }

    function handleActionClick() {
      if (chatState === 'disconnected') {
        beginSearchNow();
        return;
      }
      if (chatState === 'searching') {
        socket.emit('stop_chat');
        chatState = 'disconnected';
        confirmStop = false;
        setStatus('disconnected', t('youDisconnected'));
        addSystemMessage(t('youDisconnected'));
        updateActionButton();
        return;
      }
      if (!confirmStop) {
        confirmStop = true;
        updateActionButton();
      } else {
        socket.emit('stop_chat');
        resetTypingOut();
        chatState = 'disconnected';
        confirmStop = false;
        msgInput.disabled = true;
        sendBtn.disabled = true;
        reportBtn.style.display = 'none';
        setTyping(false);
        setStatus('disconnected', t('youDisconnected'));
        addSystemMessage(t('youDisconnected'));
        updateActionButton();
      }
    }

    startBtn.addEventListener('click', startSearch);
    actionBtn.addEventListener('click', handleActionClick);
    sendBtn.addEventListener('click', sendMessage);

    homeBtn.addEventListener('click', () => {
      if (chatState === 'connected' || chatState === 'searching') {
        socket.emit('stop_chat');
        resetTypingOut();
      }
      chatState = 'idle';
      chatView.style.display = 'none';
      landingView.style.display = 'flex';
    });

    confirmAgeBtn.addEventListener('click', () => {
      localStorage.setItem('ts_age_ok', '1');
      ageModal.classList.remove('open');
      beginSearchNow();
    });

    cancelAgeBtn.addEventListener('click', () => ageModal.classList.remove('open'));
    openPrivacyBtn.addEventListener('click', () => privacyModal.classList.add('open'));
    closePrivacyBtn.addEventListener('click', () => privacyModal.classList.remove('open'));

    [ageModal, privacyModal].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });

    shareBtn.addEventListener('click', async () => {
      const shareUrl = window.location.origin;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'GolpoGhor — Anonymous Chat',
            text: 'Come talk to random strangers anonymously on GolpoGhor!',
            url: shareUrl
          });
          return;
        } catch (_) {}
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast(t('copied'));
      } catch (_) {
        showToast(shareUrl);
      }
    });

    msgInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendMessage();
      }
    });

    // Only emit typing ONCE per burst instead of every single keystroke
    msgInput.addEventListener('input', () => {
      if (chatState !== 'connected') return;
      if (!isTypingSent) {
        isTypingSent = true;
        socket.emit('typing', true);
      }
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => {
        isTypingSent = false;
        socket.emit('typing', false);
      }, 1400);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && chatView.style.display === 'flex') {
        handleActionClick();
      }
    });

    reportBtn.addEventListener('click', () => {
      if (chatState !== 'connected') return;
      socket.emit('report_partner');
      resetTypingOut();
      chatState = 'disconnected';
      confirmStop = false;
      msgInput.disabled = true;
      sendBtn.disabled = true;
      reportBtn.style.display = 'none';
      setTyping(false);
      setStatus('disconnected', 'Reported');
      addSystemMessage('User reported & chat ended.', 'warn');
      updateActionButton();
    });

    langBtn.addEventListener('click', () => {
      lang = lang === 'en' ? 'bn' : 'en';
      applyLanguage();
    });

    themeBtn.addEventListener('click', () => {
      const html = document.documentElement;
      const isDark = html.getAttribute('data-theme') === 'dark';
      html.setAttribute('data-theme', isDark ? 'light' : 'dark');
      themeBtn.textContent = isDark ? '🌙' : '☀️';
    });

    socket.on('online_count', (count) => {
      onlineCountEl.textContent = count;
    });

    socket.on('matched', ({ commonTags }) => {
      chatState = 'connected';
      confirmStop = false;
      messagesEl.innerHTML = '';
      msgInput.disabled = false;
      sendBtn.disabled = false;
      reportBtn.style.display = 'inline-block';
      setStatus('connected', t('connectedStatus'));
      addSystemMessage(t('connected'));
      if (commonTags && commonTags.length > 0) {
        addSystemMessage(t('commonPrefix') + commonTags.join(', '), 'match-tag');
      }
      updateActionButton();
      playBeep(700);
      msgInput.focus();
    });

    socket.on('message_sent', ({ text }) => {
      const pending = messagesEl.querySelector('.msg-row.you.pending');
      if (pending) {
        pending.classList.remove('pending');
      } else {
        addChatMessage('you', text, false);
      }
    });

    socket.on('receive_message', ({ text }) => {
      setTyping(false);
      addChatMessage('stranger', text, false);
      playBeep(520);
    });

    socket.on('warning_msg', (msg) => {
      const pending = messagesEl.querySelector('.msg-row.you.pending');
      if (pending) pending.remove();
      addSystemMessage(msg, 'warn');
    });

    socket.on('partner_typing', (isTyping) => {
      setTyping(isTyping);
    });

    socket.on('partner_disconnected', () => {
      resetTypingOut();
      chatState = 'disconnected';
      confirmStop = false;
      msgInput.disabled = true;
      sendBtn.disabled = true;
      reportBtn.style.display = 'none';
      setTyping(false);
      setStatus('disconnected', t('disconnected'));
      addSystemMessage(t('disconnected'));
      updateActionButton();
    });

    socket.on('system_error', (msg) => {
      messagesEl.querySelectorAll('.msg-row.you.pending').forEach((el) => el.remove());
      resetTypingOut();
      chatState = 'disconnected';
      msgInput.disabled = true;
      sendBtn.disabled = true;
      reportBtn.style.display = 'none';
      setTyping(false);
      setStatus('disconnected', msg);
      addSystemMessage(msg, 'warn');
      updateActionButton();
    });

    socket.on('disconnect', () => {
      if (chatState === 'connected' || chatState === 'searching') {
        chatState = 'disconnected';
        msgInput.disabled = true;
        sendBtn.disabled = true;
        reportBtn.style.display = 'none';
        setTyping(false);
        setStatus('disconnected', 'Connection lost — tap New Chat');
        addSystemMessage('Connection lost. Please tap New Chat to reconnect.', 'warn');
        updateActionButton();
      }
    });

    applyLanguage();
  </script>
</body>
</html>
