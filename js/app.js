/* ================================================================
   CTM — app.js — Router, page transitions, Review, Download
   ================================================================ */

/* ────────────────────────────────────────────
   APP ROUTER
──────────────────────────────────────────── */
const App = (() => {
  const PAGE_IDS = {
    home:     'page-home',
    paket:    'page-paket',
    kamera:   'page-kamera',
    foto:     'page-foto',
    edit:     'page-edit',
    review:   'page-review',
    download: 'page-download',
  };

  let _currentPage = 'home';
  const _history   = ['home'];

  function go(pageName) {
    if (!PAGE_IDS[pageName]) return;
    if (pageName === _currentPage) return;

    const fromEl = document.getElementById(PAGE_IDS[_currentPage]);
    const toEl   = document.getElementById(PAGE_IDS[pageName]);
    if (!fromEl || !toEl) return;

    // Lifecycle hooks
    _onLeave(_currentPage);

    // Animate out current
    fromEl.classList.remove('active');
    fromEl.classList.add('exit-left');

    // Animate in next
    toEl.classList.add('active');

    // Cleanup exit class
    setTimeout(() => {
      fromEl.classList.remove('exit-left');
    }, 500);

    _currentPage = pageName;
    _history.push(pageName);

    // Lifecycle hooks
    _onEnter(pageName);
  }

  function _onLeave(page) {
    if (page === 'foto') {
      // Stop any running countdowns when leaving foto page
    }
    if (page === 'download') {
      UI.stopResetCountdown();
    }
  }

  function _onEnter(page) {
    if (page === 'kamera') {
      setTimeout(() => Camera.initSetup(), 300);
    }
    if (page === 'edit') {
      setTimeout(() => Editor.init(), 300);
    }
    if (page === 'review') {
      // Review.buildReviewGrid() is called from editor.finishEdit
    }
    if (page === 'download') {
      setTimeout(() => {
        UI.runConfetti('confetti-canvas', 5000);
        UI.startResetCountdown(12);
        Review.buildDownloadSummary();
      }, 400);
    }
  }

  function current() { return _currentPage; }

  return { go, current };
})();

/* ────────────────────────────────────────────
   REVIEW MODULE
──────────────────────────────────────────── */
const Review = (() => {

  function buildReviewGrid() {
    const grid = document.getElementById('review-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const pkg     = Session.currentPackage();
    const photos  = Session.getPhotos();
    const edited  = Session.getEdited();
    const editMap = {};
    edited.forEach(e => editMap[e.sourceId] = e);

    // Show edited if available, else original
    const displayPhotos = photos.map(p => editMap[p.id] ? { ...p, displayURL: editMap[p.id].dataURL } : { ...p, displayURL: p.dataURL });

    // Update subtitle
    const sub = document.getElementById('review-subtitle');
    if (sub) sub.textContent = pkg?.downloadAll ? 'Semua foto tersedia untuk download' : `Pilih ${pkg?.maxSelect} foto favoritmu`;

    // Update selection max
    const maxEl = document.getElementById('review-select-max');
    if (maxEl) maxEl.textContent = pkg?.maxSelect || 3;

    displayPhotos.forEach((photo, i) => {
      const card = document.createElement('div');
      card.className = 'review-card';
      card.id = 'review-card-' + photo.id;
      card.innerHTML = `<img src="${photo.displayURL}" alt="Foto ${i+1}" loading="lazy"/>`;
      card.addEventListener('click', () => _toggleSelect(photo.id, card));
      grid.appendChild(card);
    });

    _updateSelectCount();
  }

  function _toggleSelect(photoId, cardEl) {
    const ok = Session.toggleSelect(photoId);
    if (ok) {
      cardEl.classList.toggle('selected', Session.getSelected().includes(photoId));
      _updateSelectCount();
    }
  }

  function _updateSelectCount() {
    const countEl = document.getElementById('review-select-count');
    if (countEl) countEl.textContent = Session.getSelected().length;
  }

  function confirmDownload() {
    const pkg      = Session.currentPackage();
    const selected = Session.getSelected();

    if (!pkg?.downloadAll && selected.length === 0) {
      UI.showToast('⚠️ Pilih minimal 1 foto!', 'error');
      return;
    }

    App.go('download');
  }

  function downloadAll() {
    const pkg     = Session.currentPackage();
    const photos  = Session.getPhotos();
    const edited  = Session.getEdited();
    const editMap = {};
    edited.forEach(e => editMap[e.sourceId] = e);

    let toDownload = [];
    if (pkg?.downloadAll) {
      toDownload = photos.map(p => editMap[p.id] ? editMap[p.id].dataURL : p.dataURL);
    } else {
      const sel = Session.getSelected();
      toDownload = sel.map(id => {
        const e = edited.find(e => e.sourceId === id);
        const p = photos.find(p => p.id === id);
        return e ? e.dataURL : (p ? p.dataURL : null);
      }).filter(Boolean);
    }

    if (toDownload.length === 0) {
      UI.showToast('⚠️ Tidak ada foto untuk didownload', 'error');
      return;
    }

    UI.showToast(`⬇️ Mendownload ${toDownload.length} foto...`, 'info', 3000);

    toDownload.forEach((dataURL, i) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href     = dataURL;
        a.download = `CTM_foto_${i + 1}_${Date.now()}.jpg`;
        a.click();
      }, i * 400); // stagger downloads
    });

    setTimeout(() => {
      UI.showToast('✅ Download selesai!', 'success');
    }, toDownload.length * 400 + 500);
  }

  function buildDownloadSummary() {
    const summary = document.getElementById('download-summary');
    if (!summary) return;
    const pkg    = Session.currentPackage();
    const count  = Session.getPhotos().length;
    const edited = Session.getEdited().length;
    const sel    = Session.getSelected().length;

    summary.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;text-align:left;">
        <div>📦 Paket: <strong>${pkg?.name || '-'} (${pkg?.label || '-'})</strong></div>
        <div>📸 Total foto diambil: <strong>${count}</strong></div>
        <div>🎨 Foto diedit: <strong>${edited}</strong></div>
        <div>⬇️ Siap download: <strong>${pkg?.downloadAll ? count : sel} foto</strong></div>
      </div>
    `;

    // Show/hide download all button
    const dlBtn = document.getElementById('btn-download-all');
    if (dlBtn) {
      dlBtn.textContent = pkg?.downloadAll
        ? `⬇️ Download Semua (${count} foto)`
        : `⬇️ Download Terpilih (${sel} foto)`;
    }
  }

  return { buildReviewGrid, confirmDownload, downloadAll, buildDownloadSummary };
})();

/* ────────────────────────────────────────────
   INIT ON DOM READY
──────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Make sure home page is visible
  const home = document.getElementById('page-home');
  if (home) {
    home.classList.add('active');
    home.style.transform = 'translateX(0)';
  }

  // Init mode toggle default
  const shutterWrap = document.getElementById('shutter-wrap');
  if (shutterWrap) shutterWrap.style.display = 'flex';

  // Animate home content
  setTimeout(() => {
    document.querySelectorAll('.home-content > *').forEach((el, i) => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(20px)';
      el.style.transition = `opacity 0.5s ease ${i * 0.08}s, transform 0.5s ease ${i * 0.08}s`;
      setTimeout(() => {
        el.style.opacity = '1';
        el.style.transform = 'translateY(0)';
      }, 50);
    });
  }, 100);

  console.log('%c🌸 CTM — Capture Your Moment 🌸', 'color:#FF85B3;font-size:1.2rem;font-weight:bold;');
  console.log('%cWebsite Photobooth Digital — v1.0', 'color:#B77FE8;font-size:0.9rem;');
});
