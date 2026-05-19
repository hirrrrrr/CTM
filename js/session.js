/* ================================================================
   CTM — session.js — Session & Package Management
   ================================================================ */

const PACKAGES = {
  gratis: {
    id: 'gratis', name: 'Free', price: 0,
    maxPhotos: 5, maxSelect: 3, downloadAll: false,
    allFrames: false, label: 'Gratis'
  },
  basic: {
    id: 'basic', name: 'Basic', price: 2000,
    maxPhotos: 5, maxSelect: 3, downloadAll: true,
    allFrames: true, label: 'Rp 2.000'
  },
  standard: {
    id: 'standard', name: 'Standard', price: 5000,
    maxPhotos: 10, maxSelect: 5, downloadAll: true,
    allFrames: true, label: 'Rp 5.000'
  },
  premium: {
    id: 'premium', name: 'Premium', price: 8000,
    maxPhotos: 20, maxSelect: 15, downloadAll: true,
    allFrames: true, label: 'Rp 8.000'
  }
};

const Session = (() => {
  const KEY = 'ctm_session';

  let _state = {
    package: null,
    mode: 'manual', // 'manual' | 'auto'
    photos: [],     // [{ id, dataURL, timestamp }]
    editedPhotos: [],// [{ id, sourceId, dataURL, frameId }]
    selectedIds: [], // selected for download
    status: 'idle'  // idle | active | editing | reviewing | downloading
  };

  function save() {
    try {
      // Only save lightweight data (no full dataURLs to keep storage small)
      const toSave = {
        package: _state.package,
        mode: _state.mode,
        photoCount: _state.photos.length,
        status: _state.status
      };
      sessionStorage.setItem(KEY, JSON.stringify(toSave));
    } catch(e) { /* sessionStorage full or unavailable */ }
  }

  function getState() { return _state; }

  function selectPackage(pkgId) {
    const pkg = PACKAGES[pkgId];
    if (!pkg) return;

    _state.package = pkg;
    _state.photos = [];
    _state.editedPhotos = [];
    _state.selectedIds = [];
    _state.status = 'active';
    save();

    // Highlight selected card
    document.querySelectorAll('.paket-card').forEach(c => c.classList.remove('paket-card--selected'));
    const card = document.getElementById('card-' + pkgId);
    if (card) {
      card.classList.add('paket-card--selected');
      card.style.borderColor = 'var(--pink-400)';
    }

    UI.showToast(`✨ Paket ${pkg.name} dipilih!`, 'success');

    // Update kamera page info
    const infoEl = document.getElementById('kamera-paket-info');
    if (infoEl) infoEl.textContent = `Paket: ${pkg.name} — ${pkg.label}`;

    const totalEl = document.getElementById('pkg-total-photos');
    const selectEl = document.getElementById('pkg-select-photos');
    const framesEl = document.getElementById('pkg-frames');
    if (totalEl) totalEl.textContent = pkg.maxPhotos + ' foto';
    if (selectEl) selectEl.textContent = pkg.maxSelect + ' foto';
    if (framesEl) framesEl.textContent = pkg.allFrames ? 'Semua frame ✓' : 'Terbatas';

    setTimeout(() => App.go('kamera'), 350);
  }

  function addPhoto(dataURL) {
    const id = 'photo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const photo = { id, dataURL, timestamp: Date.now() };
    _state.photos.unshift(photo); // newest first
    save();
    return photo;
  }

  function removePhoto(id) {
    _state.photos = _state.photos.filter(p => p.id !== id);
    save();
  }

  function addEdited(sourceId, dataURL, frameId) {
    const id = 'edited_' + Date.now();
    const existing = _state.editedPhotos.findIndex(e => e.sourceId === sourceId);
    const entry = { id, sourceId, dataURL, frameId };
    if (existing >= 0) _state.editedPhotos[existing] = entry;
    else _state.editedPhotos.push(entry);
    save();
    return entry;
  }

  function toggleSelect(id) {
    const pkg = _state.package;
    const idx = _state.selectedIds.indexOf(id);
    if (idx >= 0) {
      _state.selectedIds.splice(idx, 1);
    } else {
      if (_state.selectedIds.length >= pkg.maxSelect) {
        UI.showToast(`⚠️ Maksimal ${pkg.maxSelect} foto untuk paket ini`, 'error');
        return false;
      }
      _state.selectedIds.push(id);
    }
    save();
    return true;
  }

  function resetSession() {
    _state = {
      package: null, mode: 'manual',
      photos: [], editedPhotos: [], selectedIds: [], status: 'idle'
    };
    try { sessionStorage.removeItem(KEY); } catch(e) {}
    App.go('home');
  }

  function getPackages() { return PACKAGES; }
  function getPackage(id) { return PACKAGES[id]; }
  function currentPackage() { return _state.package; }
  function getPhotos() { return _state.photos; }
  function getEdited() { return _state.editedPhotos; }
  function getSelected() { return _state.selectedIds; }
  function getMode() { return _state.mode; }
  function setMode(m) { _state.mode = m; save(); }

  return {
    selectPackage, addPhoto, removePhoto, addEdited,
    toggleSelect, resetSession, getState, getPackages,
    getPackage, currentPackage, getPhotos, getEdited,
    getSelected, getMode, setMode
  };
})();
