'use strict';

let versions = [];
let portalInfo = null;
let currentFilter = 'all';
let searchText = '';

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadPortal() {
  try {
    const infoRes = await fetch('/api/portal-info');
    if (infoRes.ok) portalInfo = await infoRes.json();
  } catch (_) {}

  try {
    const verRes = await fetch('versions.json?t=' + Date.now());
    if (verRes.ok) {
      const parsed = await verRes.json();
      if (Array.isArray(parsed)) versions = parsed;
    }
  } catch (_) {}

  renderHero();
  renderCatalog();
}

function resolveDownloadUrl(remoteUrl, localFileName, fallbackPath, latest = true) {
  if (portalInfo && latest && localFileName) {
    return `downloads/${encodeURIComponent(localFileName)}`;
  }
  if (remoteUrl && /^https:\/\//i.test(String(remoteUrl))) {
    return remoteUrl;
  }
  if (localFileName) {
    return `downloads/${encodeURIComponent(localFileName)}`;
  }
  return fallbackPath;
}

function renderHero() {
  const latest = versions.find(v => v.isLatest) || versions[0];
  if (!latest) return;

  const titleEl = document.getElementById('latest-title');
  const descEl = document.getElementById('latest-desc');
  const typeEl = document.getElementById('latest-type');
  const dateEl = document.getElementById('latest-date');
  const apkSizeEl = document.getElementById('latest-apk-size');
  const winSizeEl = document.getElementById('latest-win-size');
  const notesEl = document.getElementById('latest-notes');
  const apkBtn = document.getElementById('download-apk-btn');
  const winBtn = document.getElementById('download-win-btn');
  const hashesEl = document.getElementById('latest-hashes');

  if (titleEl) {
    titleEl.textContent = `GRemote v${latest.version}${latest.buildNumber ? ` (Build ${latest.buildNumber})` : ''}`;
  }
  if (descEl) descEl.textContent = latest.title || 'Bản phát hành mới nhất của GRemote';
  if (typeEl) typeEl.textContent = latest.typeName || latest.type || 'Release';
  if (dateEl) dateEl.textContent = latest.releaseDate || '-';
  if (apkSizeEl) apkSizeEl.textContent = `Android · ${latest.fileSize || 'APK'}`;

  const installer = latest.desktop?.installer;
  const desktop = installer || latest.desktop || {};
  if (winSizeEl) winSizeEl.textContent = `Windows · ${desktop.fileSize || (installer ? 'EXE' : 'ZIP')}`;

  if (notesEl) {
    const notes = Array.isArray(latest.releaseNotes) ? latest.releaseNotes : [latest.releaseNotes].filter(Boolean);
    notesEl.innerHTML = notes.map(n => `<li>${escapeHtml(n)}</li>`).join('');
  }

  if (apkBtn) {
    const apkFile = latest.apkFileName || 'GRemote-Android-arm64.apk';
    apkBtn.href = resolveDownloadUrl(latest.downloadUrl, apkFile, 'download-latest-apk');
    apkBtn.setAttribute('download', apkFile);
  }

  if (winBtn) {
    const winFile = desktop.fileName || 'GRemote-Windows-x64.zip';
    const winUrl = resolveDownloadUrl(desktop.downloadUrl, winFile, 'download-latest-win');
    winBtn.textContent = installer ? 'Tải bộ cài Windows (EXE x64)' : 'Tải cho Windows (ZIP x64)';
    winBtn.href = winUrl;
    winBtn.setAttribute('download', winFile);
    winBtn.classList.toggle('hidden', !desktop.downloadUrl && !desktop.fileName);
  }

  if (hashesEl) {
    const parts = [];
    if (latest.sha256) parts.push(`<strong>APK SHA-256:</strong> <code>${escapeHtml(latest.sha256)}</code>`);
    if (desktop.sha256) parts.push(`<strong>Windows SHA-256:</strong> <code>${escapeHtml(desktop.sha256)}</code>`);
    if (parts.length > 0) {
      hashesEl.innerHTML = parts.join('<br>');
      hashesEl.classList.remove('hidden');
    } else {
      hashesEl.classList.add('hidden');
    }
  }
}

function renderCatalog() {
  const grid = document.getElementById('versions-grid');
  if (!grid) return;

  const q = searchText.trim().toLowerCase();
  const filtered = versions.filter(v => {
    const t = String(v.type || '').toLowerCase();
    if (currentFilter !== 'all' && !t.includes(currentFilter)) return false;
    if (!q) return true;
    const notes = Array.isArray(v.releaseNotes) ? v.releaseNotes.join(' ') : String(v.releaseNotes || '');
    return `${v.version} ${v.buildNumber || ''} ${v.title || ''} ${notes}`.toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty">Không tìm thấy phiên bản nào phù hợp.</div>';
    return;
  }

  grid.innerHTML = filtered.map(v => {
    const notes = Array.isArray(v.releaseNotes) ? v.releaseNotes : [v.releaseNotes].filter(Boolean);
    const apkFile = v.apkFileName || `GRemote-Android-arm64.apk`;
    const apkHref = resolveDownloadUrl(v.downloadUrl, apkFile, 'download-latest-apk', v.isLatest);
    const d = v.desktop?.installer || v.desktop || {};
    const winFile = d.fileName || `GRemote-Windows-x64.zip`;
    const winHref = d.downloadUrl || d.fileName ? resolveDownloadUrl(d.downloadUrl, winFile, 'download-latest-win', v.isLatest) : '';

    return `
      <article class="ver-card ${v.isLatest ? 'is-latest' : ''}">
        <div class="ver-top">
          <div class="ver-badges">
            <span class="ver-tag">v${escapeHtml(v.version)}</span>
            ${v.buildNumber ? `<span class="pill">Build ${escapeHtml(v.buildNumber)}</span>` : ''}
            <span class="pill">${escapeHtml(v.typeName || v.type || 'Release')}</span>
          </div>
          <span class="muted small">${escapeHtml(v.releaseDate || '')}${v.fileSize ? ` • APK ${escapeHtml(v.fileSize)}` : ''}</span>
        </div>
        <h3>${escapeHtml(v.title || `GRemote v${v.version}`)}</h3>
        <ul class="notes-list">${notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
        <div class="card-foot">
          <a href="${escapeHtml(apkHref)}" download="${escapeHtml(apkFile)}" class="btn btn-sm btn-primary">Tải Android (APK)</a>
          ${winHref ? `<a href="${escapeHtml(winHref)}" download="${escapeHtml(winFile)}" class="btn btn-sm btn-secondary">Tải Windows (${v.desktop.installer ? 'EXE' : 'ZIP'})</a>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter || 'all';
      renderCatalog();
    });
  });

  const search = document.getElementById('search-input');
  if (search) {
    search.addEventListener('input', e => {
      searchText = e.target.value || '';
      renderCatalog();
    });
  }

  const copyBtn = document.getElementById('copy-portal-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const url = new URL('index.html', window.location.href).href.replace(/index\.html$/, '');
      try {
        await navigator.clipboard.writeText(url);
        showToast('Đã sao chép link trang cập nhật');
      } catch (_) {
        showToast('Link: ' + url);
      }
    });
  }

  loadPortal();
});
