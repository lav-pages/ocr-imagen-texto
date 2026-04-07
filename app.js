const HISTORY_KEY = 'ocr-text-history';

const els = {
  fileInput: document.getElementById('image-input'),
  fileWrapper: document.getElementById('file-wrapper'),
  fileName: document.getElementById('file-name'),
  fileSizeText: document.getElementById('file-size-text'),
  previewArea: document.getElementById('preview-area'),
  extractBtn: document.getElementById('extract-btn'),
  clearBtn: document.getElementById('clear-btn'),
  languageSelect: document.getElementById('language-select'),
  resultText: document.getElementById('result-text'),
  copyBtn: document.getElementById('copy-btn'),
  downloadBtn: document.getElementById('download-btn'),
  statusMsg: document.getElementById('status-msg'),
  progressBar: document.getElementById('progress-bar'),
  progressLabel: document.getElementById('progress-label'),
  progressValue: document.getElementById('progress-value'),
  historyList: document.getElementById('history-list'),
};

const state = {
  imageFile: null,
  imageUrl: null,
  worker: null,
  loadedLanguage: null,
  processing: false,
  language: 'spa',
  result: '',
  history: [],
};

const statusDictionary = {
  'initializing tesseract': 'Inicializando motor OCR',
  'loading tesseract core': 'Cargando núcleo',
  'loading language traineddata': 'Cargando idioma',
  'initializing api': 'Inicializando API',
  'recognizing text': 'Reconociendo texto',
  'loading image': 'Preparando imagen',
};

function formatSize(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function showStatus(message, type = 'info') {
  if (!els.statusMsg) return;
  els.statusMsg.textContent = message;
  els.statusMsg.className = `status-msg ${type}`;
}

function setProgress(value = 0, label = 'Esperando imagen') {
  const safeValue = Math.min(Math.max(value, 0), 1);
  els.progressValue.textContent = `${Math.round(safeValue * 100)}%`;
  els.progressBar.style.width = `${safeValue * 100}%`;
  els.progressLabel.textContent = label;
}

function applyLanguageSelection(value, { fromControl = false } = {}) {
  if (!value) return;
  state.language = value;
  const label = value === 'eng' ? 'Inglés' : 'Español';
  showStatus(`Idioma OCR configurado a ${label}.`, 'info');
  if (!fromControl && els.languageSelect) {
    els.languageSelect.value = value;
  }
}

function enableExtractButton() {
  els.extractBtn.disabled = !state.imageFile || state.processing;
}

function handleFileSelection(file) {
  if (!file) return;
  state.imageFile = file;
  state.imageUrl && URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = URL.createObjectURL(file);
  els.fileName.textContent = file.name;
  els.fileSizeText.textContent = formatSize(file.size);
  renderPreview();
  enableExtractButton();
  showStatus('Imagen lista. Puedes iniciar el OCR.', 'info');
}

function renderPreview() {
  if (!state.imageUrl) return;
  els.previewArea.innerHTML = `<img src="${state.imageUrl}" alt="Vista previa" loading="lazy" />`;
}

function resetPreview() {
  state.imageUrl && URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = null;
  els.previewArea.innerHTML = `
    <div class="preview-placeholder">
      <span class="placeholder-icon">📷</span>
      <p>Tu imagen aparecerá aquí</p>
    </div>
  `;
}

async function handleGenerate() {
  if (!state.imageFile) {
    showStatus('Selecciona una imagen primero.', 'error');
    return;
  }
  state.processing = true;
  enableExtractButton();
  showStatus('Preparando OCR...', 'info');
  setProgress(0, 'Preparando');

  try {
    const worker = await ensureWorker(state.language);
    const { data } = await worker.recognize(state.imageFile, state.language);
    const text = data.text?.trim() ?? '';
    renderResult(text);
    if (text) {
      showStatus('Texto listo. Puedes copiar o descargar.', 'success');
      saveHistoryEntry(text);
    } else {
      showStatus('No se detectó texto claro. Intenta otra imagen.', 'warning');
    }
    setProgress(1, 'Finalizado');
  } catch (error) {
    console.error(error);
    showStatus('Error durante el OCR. Intenta de nuevo.', 'error');
  } finally {
    state.processing = false;
    enableExtractButton();
  }
}

async function ensureWorker(lang) {
  if (!state.worker) {
    state.worker = Tesseract.createWorker({ logger: handleProgress });
    await state.worker.load();
  }
  if (state.loadedLanguage !== lang) {
    await state.worker.loadLanguage(lang);
    await state.worker.initialize(lang);
    state.loadedLanguage = lang;
  }
  return state.worker;
}

function handleProgress(update) {
  const label = statusDictionary[update.status] || update.status || 'Procesando';
  setProgress(update.progress ?? 0, label);
}

function renderResult(text) {
  state.result = text;
  els.resultText.value = text;
  updateResultActions();
}

function updateResultActions() {
  const ready = Boolean(state.result);
  els.copyBtn.disabled = !ready;
  els.downloadBtn.disabled = !ready;
}

function handleCopy() {
  if (!state.result) return;
  navigator.clipboard.writeText(state.result).then(() => {
    showStatus('Texto copiado al portapapeles.', 'success');
  });
}

function handleDownload() {
  if (!state.result) return;
  const blob = new Blob([state.result], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ocr-${new Date().toISOString().slice(0, 19)}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function clearResult() {
  state.result = '';
  els.resultText.value = '';
  updateResultActions();
}

function saveHistoryEntry(text) {
  if (!text) return;
  const entry = {
    id: `hist-${Date.now()}`,
    text,
    lang: state.language,
    timestamp: new Date().toISOString(),
  };
  state.history = state.history.filter((item) => item.text !== text);
  state.history.unshift(entry);
  if (state.history.length > 5) {
    state.history = state.history.slice(0, 5);
  }
  persistHistory();
  renderHistory();
}

function persistHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
  } catch (error) {
    console.warn('No se pudo guardar historial de OCR.', error);
  }
}

function loadHistory() {
  try {
    const stored = localStorage.getItem(HISTORY_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        state.history = parsed.slice(0, 5);
      }
    }
  } catch (error) {
    console.warn('No se pudo cargar historial de OCR.', error);
  }
}

function renderHistory() {
  if (!els.historyList) return;
  els.historyList.innerHTML = '';
  if (!state.history.length) {
    const fallback = document.createElement('p');
    fallback.className = 'hint-text';
    fallback.textContent = 'Aún no hay historial.';
    els.historyList.appendChild(fallback);
    return;
  }

  state.history.forEach((entry) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'history-card';
    card.dataset.id = entry.id;

    const snippet = document.createElement('div');
    snippet.className = 'history-snippet';
    snippet.textContent = entry.text.replace(/\s+/g, ' ').slice(0, 120);

    const meta = document.createElement('div');
    meta.className = 'history-meta';
    const langLabel = document.createElement('span');
    langLabel.textContent = entry.lang === 'eng' ? 'Inglés' : 'Español';
    const timeLabel = document.createElement('span');
    timeLabel.textContent = formatHistoryDate(entry.timestamp);

    meta.append(langLabel, timeLabel);
    card.append(snippet, meta);
    els.historyList.appendChild(card);
  });
}

function formatHistoryDate(iso) {
  try {
    const date = new Date(iso);
    return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Guardado';
  }
}

function handleHistoryClick(event) {
  const card = event.target.closest('.history-card');
  if (!card) return;
  const entry = state.history.find((item) => item.id === card.dataset.id);
  if (!entry) return;
  applyLanguageSelection(entry.lang);
  renderResult(entry.text);
  showStatus('Texto restaurado del historial.', 'info');
}

function handleClear() {
  state.imageFile = null;
  state.imageUrl && URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = null;
  els.fileInput.value = '';
  els.fileName.textContent = 'Sin archivo seleccionado';
  els.fileSizeText.textContent = '';
  resetPreview();
  clearResult();
  setProgress(0, 'Esperando imagen');
  showStatus('Campos limpiados. Sube otra imagen.', 'info');
  enableExtractButton();
}

function handleDrop(event) {
  event.preventDefault();
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    handleFileSelection(file);
  }
  els.fileWrapper.classList.remove('drag-over');
}

function handleDragOver(event) {
  event.preventDefault();
  els.fileWrapper.classList.add('drag-over');
}

function handleDragLeave() {
  els.fileWrapper.classList.remove('drag-over');
}

function init() {
  setProgress(0, 'Esperando imagen');
  loadHistory();
  renderHistory();
  updateResultActions();
  showStatus('Carga una imagen para comenzar.', 'info');

  els.fileInput.addEventListener('change', (event) => handleFileSelection(event.target.files?.[0]));
  els.extractBtn.addEventListener('click', handleGenerate);
  els.clearBtn.addEventListener('click', handleClear);
  els.copyBtn.addEventListener('click', handleCopy);
  els.downloadBtn.addEventListener('click', handleDownload);
  els.historyList.addEventListener('click', handleHistoryClick);
  els.fileWrapper.addEventListener('dragover', handleDragOver);
  els.fileWrapper.addEventListener('dragleave', handleDragLeave);
  els.fileWrapper.addEventListener('drop', handleDrop);
  els.languageSelect?.addEventListener('change', (event) => {
    applyLanguageSelection(event.target.value, { fromControl: true });
  });
}

document.addEventListener('DOMContentLoaded', init);
