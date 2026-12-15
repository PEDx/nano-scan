import NanoScan, {
  READABLE_BARCODE_FORMATS,
  MATRIX_BARCODE_FORMATS,
  LINEAR_BARCODE_FORMATS,
  formatToLabel,
} from './nano-scan.js';

// DOM references
const formatSelect = document.getElementById('format-select');
const resultFormat = document.getElementById('result-format');
const cameraIdle = document.getElementById('camera-idle');
const camera = document.getElementById('camera-container');
const scanBtn = document.getElementById('scan-btn');
const stopBtn = document.getElementById('stop-btn');
const torchBtn = document.getElementById('torch-btn');
const loadingOverlay = document.getElementById('loading-overlay');
const zoomControl = document.getElementById('zoom-control');
const zoomSlider = document.getElementById('zoom-slider');
const zoomMin = document.getElementById('zoom-min');
const zoomBadge = document.getElementById('zoom-badge');
const resultBox = document.getElementById('result-box');
const statusDot = document.getElementById('status-dot');
const resultText = document.getElementById('result-text');
const resultActions = document.getElementById('result-actions');
const copyBtn = document.getElementById('copy-btn');
const openBtn = document.getElementById('open-btn');
const historyContainer = document.getElementById('history-container');

// State
const MAX_HISTORY = 5;
const SCAN_COOLDOWN = 2000;
let history = [];
let lastScanTime = 0;
let lastScan = null;
let currentResult = '';

// Use only readable formats. Some 1D formats are add-ons rather than standalone codes.
const formatGroups = { '2D codes': [], '1D barcodes': [], Other: [] };
for (const format of READABLE_BARCODE_FORMATS) {
  if (MATRIX_BARCODE_FORMATS.includes(format)) formatGroups['2D codes'].push(format);
  else if (LINEAR_BARCODE_FORMATS.includes(format)) formatGroups['1D barcodes'].push(format);
  else formatGroups.Other.push(format);
}
for (const [label, formats] of Object.entries(formatGroups)) {
  if (!formats.length) continue;
  const group = document.createElement('optgroup');
  group.label = label;
  for (const format of formats.sort()) {
    group.append(new Option(formatToLabel(format) || format, format));
  }
  formatSelect.append(group);
}

function selectedFormats() {
  return formatSelect.value ? [formatSelect.value] : [];
}

// Helpers
function isUrl(text) {
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function setStatus(text, type = 'idle', format = '') {
  resultFormat.textContent = formatToLabel(format) || format;
  if (type !== 'success') hideResultActions();
  resultText.textContent = text;
  statusDot.className = 'status-dot';
  resultBox.className = 'result-box';
  if (type === 'success') {
    statusDot.classList.add('success');
    resultBox.classList.add('success');
    resultBox.classList.add('flash');
    setTimeout(() => resultBox.classList.remove('flash'), 600);
  } else if (type === 'error') {
    statusDot.classList.add('error');
    resultBox.classList.add('error');
  }
}

function showResult({ text: result, format }) {
  setStatus(result, 'success', format);
  currentResult = result;
  resultActions.classList.remove('hidden');
  copyBtn.textContent = 'Copy';
  if (isUrl(result)) {
    openBtn.style.display = 'inline-flex';
    openBtn.onclick = () => window.open(result, '_blank', 'noopener,noreferrer');
  } else {
    openBtn.style.display = 'none';
  }
}

function hideResultActions() {
  resultActions.classList.add('hidden');
  openBtn.style.display = 'none';
}

function renderHistory() {
  if (history.length === 0) {
    historyContainer.innerHTML = '<div class="history-empty">No scan history yet</div>';
    return;
  }
  const list = document.createElement('ul');
  list.className = 'history-list';
  history.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'history-item';
    li.title = item.text;

    const content = document.createElement('div');
    content.className = 'history-content';
    const format = document.createElement('span');
    format.className = 'format-label';
    format.textContent = formatToLabel(item.format) || item.format;
    const text = document.createElement('span');
    text.className = 'history-text';
    text.textContent = item.text;
    content.append(format, text);
    li.append(content);

    if (isUrl(item.text)) {
      const link = document.createElement('a');
      link.className = 'history-link';
      link.href = item.text;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Open';
      link.onclick = (e) => e.stopPropagation();
      li.appendChild(link);
    }

    const copyButton = document.createElement('button');
    copyButton.className = 'history-copy';
    copyButton.textContent = 'Copy';
    copyButton.onclick = (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(item.text).then(() => {
        copyButton.textContent = 'Copied';
        setTimeout(() => (copyButton.textContent = 'Copy'), 1500);
      });
    };
    li.appendChild(copyButton);

    li.onclick = () => showResult(item);

    list.appendChild(li);
  });
  historyContainer.innerHTML = '';
  historyContainer.appendChild(list);
}

function recordResult(text, format) {
  const result = { text, format };
  showResult(result);
  history = history.filter((r) => r.text !== text || r.format !== format);
  history.unshift(result);
  if (history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
  renderHistory();
}

function updateZoomDisplay(zoom) {
  zoomBadge.textContent = `Zoom ${zoom.toFixed(1)}x`;
}

// NanoScan instance
const nanoScan = new NanoScan({
  container: camera,
  resolution: { width: 1080, height: 1080 },
  fps: 30,
  zoom: 2,
  // Keep horizontal barcodes aligned with the reader's scan lines.
  trick: false,
  zxingOptions: { formats: selectedFormats(), tryHarder: true, maxNumberOfSymbols: 1 },
  onScan: (text, format) => {
    const now = Date.now();
    if (lastScan?.text === text && lastScan.format === format && now - lastScanTime < SCAN_COOLDOWN) return;
    lastScanTime = now;
    lastScan = { text, format };
    recordResult(text, format);
  },
  onError: (error) => {
    console.error(error);
    if (!stopBtn.disabled) setStatus(error.message, 'error');
  },
});

function scanningMessage() {
  return formatSelect.value ? `Scanning for ${formatSelect.selectedOptions[0].text}…` : 'Point the camera at a code.';
}

formatSelect.addEventListener('change', () => {
  nanoScan.options.zxingOptions.formats = selectedFormats();
  lastScan = null;
  if (!stopBtn.disabled) setStatus(scanningMessage());
});

function setScanningUI(isScanning) {
  scanBtn.disabled = isScanning;
  stopBtn.disabled = !isScanning;
  torchBtn.disabled = !isScanning;
  cameraIdle.hidden = isScanning;
  zoomControl.classList.toggle('hidden', !isScanning);
  loadingOverlay.classList.add('hidden');
}

// Start scan
scanBtn.addEventListener('click', async () => {
  try {
    setStatus('Starting camera...', 'idle');
    scanBtn.disabled = true;
    loadingOverlay.classList.remove('hidden');

    await nanoScan.startScan();

    setScanningUI(true);
    if (zoomControl.getBoundingClientRect().bottom > window.innerHeight) {
      document.getElementById('scanner').scrollIntoView({ block: 'start' });
    }

    // Configure zoom slider from actual zoomRange
    const range = nanoScan.zoomRange || { min: 1, max: 10 };
    zoomSlider.min = range.min;
    zoomSlider.max = range.max;
    zoomSlider.step = Math.max((range.max - range.min) / 100, 0.1);
    const initialZoom = Math.min(Math.max(nanoScan.zoom || 1, range.min), range.max);
    zoomSlider.value = initialZoom;
    zoomMin.textContent = `${range.min}x`;
    updateZoomDisplay(initialZoom);

    // Badge shows native vs digital zoom
    zoomBadge.classList.toggle('native', !!nanoScan.supportNativeZoom);
    zoomBadge.title = nanoScan.supportNativeZoom ? 'Native camera zoom' : 'Digital canvas zoom';

    setStatus(scanningMessage());

    // Reset torch UI
    torchBtn.textContent = 'Torch';
    torchBtn.classList.remove('active');
    torchBtn.dataset.torch = 'off';
  } catch (error) {
    setScanningUI(false);
    const messages = {
      NotAllowedError: 'Camera access was blocked. Check camera permissions in your browser and system settings.',
      NotFoundError: 'No camera found. Connect a camera and try again.',
      NotReadableError: 'Could not open the camera. Close other apps using it and try again.',
    };
    setStatus(messages[error.name] || error.message, 'error');
    resultBox.scrollIntoView({ block: 'nearest' });
  }
});

// Stop scan
stopBtn.addEventListener('click', () => {
  nanoScan.stopScan();
  setScanningUI(false);
  setStatus('Scanner stopped', 'idle');
  lastScan = null;
  torchBtn.textContent = 'Torch';
  torchBtn.classList.remove('active');
  torchBtn.dataset.torch = 'off';
});

// Torch toggle
torchBtn.addEventListener('click', () => {
  const isOn = torchBtn.dataset.torch === 'on';
  try {
    nanoScan.toggleTorch(!isOn);
    if (isOn) {
      torchBtn.dataset.torch = 'off';
      torchBtn.textContent = 'Torch';
      torchBtn.classList.remove('active');
    } else {
      torchBtn.dataset.torch = 'on';
      torchBtn.textContent = 'Torch On';
      torchBtn.classList.add('active');
    }
  } catch (e) {
    setStatus('Torch not supported', 'error');
  }
});

// Zoom slider
zoomSlider.addEventListener('input', (e) => {
  const z = parseFloat(e.target.value);
  nanoScan.zoomTo(z);
  updateZoomDisplay(z);
});

// Copy current result
copyBtn.addEventListener('click', () => {
  if (!currentResult) return;
  navigator.clipboard.writeText(currentResult).then(() => {
    copyBtn.textContent = 'Copied';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1500);
  });
});
