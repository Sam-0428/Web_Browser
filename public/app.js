const urlInput     = document.getElementById('urlInput');
const goBtn        = document.getElementById('goBtn');
const backBtn      = document.getElementById('backBtn');
const fwdBtn       = document.getElementById('fwdBtn');
const reloadBtn    = document.getElementById('reloadBtn');
const homeScreen   = document.getElementById('homeScreen');
const loadingOverlay = document.getElementById('loadingOverlay');
const errorScreen  = document.getElementById('errorScreen');
const errorMessage = document.getElementById('errorMessage');
const retryBtn     = document.getElementById('retryBtn');
const contentFrame = document.getElementById('contentFrame');
const viewport     = document.getElementById('viewport');
const tabTitle     = document.getElementById('tabTitle');
const tabInfo      = document.getElementById('tabInfo');
const statusText   = document.getElementById('statusText');
const lockIcon     = document.getElementById('lockIcon');
const sbProtocol   = document.getElementById('sbProtocol');
const sbUrl        = document.getElementById('sbUrl');
const sbCode       = document.getElementById('sbCode');
const sbTime       = document.getElementById('sbTime');

let history = [];
let historyIndex = -1;
let lastUrl = '';

function showHome() {
  homeScreen.style.display = 'flex';
  loadingOverlay.classList.remove('active');
  errorScreen.classList.remove('active');
  contentFrame.classList.remove('active');
  viewport.classList.remove('loading', 'done');
}

function showLoading() {
  homeScreen.style.display = 'none';
  loadingOverlay.classList.add('active');
  errorScreen.classList.remove('active');
  contentFrame.classList.remove('active');
  viewport.classList.add('loading');
  viewport.classList.remove('done');
  setStatus('LOADING', true);
}

function showError(msg) {
  homeScreen.style.display = 'none';
  loadingOverlay.classList.remove('active');
  errorScreen.classList.add('active');
  contentFrame.classList.remove('active');
  errorMessage.textContent = msg;
  viewport.classList.remove('loading');
  viewport.classList.add('done');
  setStatus('ERROR', false);
}

function showContent(html, finalUrl, statusCode) {
  homeScreen.style.display = 'none';
  loadingOverlay.classList.remove('active');
  errorScreen.classList.remove('active');
  contentFrame.classList.add('active');
  viewport.classList.remove('loading');
  viewport.classList.add('done');

  const doc = contentFrame.contentDocument || contentFrame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  const titleText = doc.title || finalUrl;
  tabTitle.textContent = titleText.length > 25 ? titleText.slice(0, 25) + '…' : titleText;

  const isHttps = finalUrl.startsWith('https://');
  lockIcon.classList.toggle('secure', isHttps);

  try {
    const u = new URL(finalUrl);
    sbProtocol.textContent = isHttps ? '🔒 HTTPS' : '⚠ HTTP';
    sbUrl.textContent = u.hostname + u.pathname;
    sbCode.textContent = `${statusCode} OK`;
  } catch {}

  setStatus('READY', false);
}

function setStatus(text, loading) {
  statusText.textContent = text;
  const dot = document.querySelector('.status-dot');
  if (loading) {
    dot.style.background = 'var(--warning)';
    dot.style.boxShadow = '0 0 6px var(--warning)';
  } else if (text === 'ERROR') {
    dot.style.background = 'var(--error)';
    dot.style.boxShadow = '0 0 6px var(--error)';
  } else {
    dot.style.background = 'var(--success)';
    dot.style.boxShadow = '0 0 6px var(--success)';
  }
}

function updateNavButtons() {
  backBtn.disabled = historyIndex <= 0;
  fwdBtn.disabled  = historyIndex >= history.length - 1;
}

async function loadUrl(rawUrl) {
  const url = (rawUrl || urlInput.value).trim();
  if (!url) return;

  urlInput.value = url;
  showLoading();

  const startTime = Date.now();

  try {
    const res = await fetch('/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    const data = await res.json();
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    sbTime.textContent = `${elapsed}s`;
    tabInfo.textContent = elapsed + 's';

    if (data.success) {
      if (lastUrl !== data.finalUrl) {
        history = history.slice(0, historyIndex + 1);
        history.push(data.finalUrl);
        historyIndex = history.length - 1;
        updateNavButtons();
      }
      lastUrl = data.finalUrl;
      urlInput.value = data.finalUrl;
      showContent(data.content, data.finalUrl, data.statusCode);
    } else {
      showError(data.error || 'Unknown error occurred.');
    }
  } catch (err) {
    sbTime.textContent = '—';
    showError('Network error: Could not reach the server. Make sure it is running.');
  }
}

function goBack() {
  if (historyIndex > 0) {
    historyIndex--;
    updateNavButtons();
    loadUrl(history[historyIndex]);
  }
}

function goForward() {
  if (historyIndex < history.length - 1) {
    historyIndex++;
    updateNavButtons();
    loadUrl(history[historyIndex]);
  }
}

function reload() {
  if (lastUrl) loadUrl(lastUrl);
}

goBtn.addEventListener('click', () => loadUrl());
backBtn.addEventListener('click', goBack);
fwdBtn.addEventListener('click', goForward);
reloadBtn.addEventListener('click', reload);
retryBtn.addEventListener('click', () => loadUrl(lastUrl || urlInput.value));
urlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') loadUrl(); });
urlInput.addEventListener('focus', () => urlInput.select());

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'l') { e.preventDefault(); urlInput.focus(); }
  if ((e.metaKey || e.ctrlKey) && e.key === 'r') { e.preventDefault(); reload(); }
  if ((e.metaKey || e.ctrlKey) && e.key === '[') { e.preventDefault(); goBack(); }
  if ((e.metaKey || e.ctrlKey) && e.key === ']') { e.preventDefault(); goForward(); }
});

updateNavButtons();
showHome();