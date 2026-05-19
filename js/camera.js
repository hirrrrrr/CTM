/* ================================================================
   CTM — camera.js — Camera stream, capture, timer, preview
   ================================================================ */

const Camera = (() => {
  let _stream        = null;
  let _facing        = 'user';
  let _autoTimer     = null;
  let _countdownInt  = null;
  let _reviewTimer   = null;
  let _pendingDataURL = null;
  let _sessionStarted = false;

  const VIDEO_IDS = ['camera-setup-video', 'camera-foto-video'];

  /* ── Internal helpers ── */
  function _getVideo(id) { return document.getElementById(id); }

  function _applyStream(stream) {
    _stream = stream;
    VIDEO_IDS.forEach(id => {
      const v = _getVideo(id);
      if (v) { v.srcObject = stream; v.play().catch(() => {}); }
    });
  }

  async function _startStream(facing = 'user') {
    _stopStream();
    const constraints = {
      video: {
        facingMode: facing,
        width: { ideal: 1280 },
        height: { ideal: 960 }
      },
      audio: false
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      _facing = facing;
      _applyStream(stream);
      const placeholder = document.getElementById('camera-placeholder');
      if (placeholder) placeholder.style.display = 'none';
      return true;
    } catch (err) {
      console.error('Camera error:', err);
      UI.showToast('❌ Kamera tidak bisa diakses. Cek izin browser.', 'error', 5000);
      return false;
    }
  }

  function _stopStream() {
    if (_stream) {
      _stream.getTracks().forEach(t => t.stop());
      _stream = null;
    }
    VIDEO_IDS.forEach(id => {
      const v = _getVideo(id);
      if (v) { v.srcObject = null; }
    });
  }

  /* ── Capture photo from video ── */
  function _captureFromVideo(videoEl) {
    if (!videoEl || !_stream) return null;
    const canvas = document.getElementById('capture-canvas');
    canvas.width  = videoEl.videoWidth  || 640;
    canvas.height = videoEl.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    // Mirror for front camera
    if (_facing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  }

  /* ── Add photo to preview grid ── */
  function _addToPreviewGrid(photo, index) {
    const grid  = document.getElementById('preview-grid');
    const empty = document.getElementById('preview-empty');
    if (!grid) return;

    if (empty) empty.style.display = 'none';

    const thumb = document.createElement('div');
    thumb.className = 'photo-thumb';
    thumb.id = 'thumb-' + photo.id;
    thumb.innerHTML = `
      <img src="${photo.dataURL}" alt="Foto ${index}" loading="lazy"/>
      <span class="photo-thumb-num">${index}</span>
    `;
    // Insert at beginning (newest first)
    grid.insertBefore(thumb, grid.firstChild);
  }

  /* ── Update selesai button ── */
  function _updateFinishBtn() {
    const pkg = Session.currentPackage();
    if (!pkg) return;
    const photos = Session.getPhotos();
    const btn = document.getElementById('btn-selesai-foto');
    if (btn) btn.disabled = photos.length === 0;
  }

  /* ────────────────────────────────────────────
     PUBLIC API
  ──────────────────────────────────────────── */

  /* Start camera on setup page */
  async function initSetup() {
    UI.showLoading('Menyalakan kamera...');
    const ok = await _startStream(_facing);
    UI.hideLoading();
    if (ok) UI.showToast('📷 Kamera siap!', 'success', 2000);
  }

  /* Switch camera facing */
  async function switchCamera(facing) {
    UI.showLoading('Mengganti kamera...');
    const ok = await _startStream(facing);
    UI.hideLoading();
    if (ok) {
      UI.updateCameraToggle(facing);
      UI.showToast(facing === 'user' ? '🤳 Kamera depan' : '📷 Kamera belakang', 'info', 1500);
    }
  }

  /* Start session — go to foto page */
  async function startSession() {
    const pkg = Session.currentPackage();
    if (!pkg) { UI.showToast('⚠️ Pilih paket dulu!', 'error'); return; }

    _sessionStarted = true;

    // Reset preview grid
    const grid  = document.getElementById('preview-grid');
    const empty = document.getElementById('preview-empty');
    if (grid)  grid.innerHTML = '';
    if (empty) empty.style.display = '';

    UI.updateProgressDots(0, pkg.maxPhotos);
    _updateFinishBtn();

    // Go to page
    App.go('foto');

    // Re-attach stream to foto video after short delay
    setTimeout(() => {
      const v = _getVideo('camera-foto-video');
      if (v && _stream) { v.srcObject = _stream; v.play().catch(() => {}); }
      else if (!_stream) _startStream(_facing);

      // Setup mode
      const mode = Session.getMode();
      const shutterWrap = document.getElementById('shutter-wrap');
      if (shutterWrap) shutterWrap.style.display = mode === 'manual' ? 'flex' : 'none';

      if (mode === 'auto') _startAutoSequence();
    }, 500);
  }

  /* ── Manual capture ── */
  function capturePhoto() {
    const pkg = Session.currentPackage();
    if (!pkg) return;
    const photos = Session.getPhotos();
    if (photos.length >= pkg.maxPhotos) {
      UI.showToast(`📸 Sudah ${pkg.maxPhotos} foto! Tekan Selesai.`, 'info');
      return;
    }

    const video = _getVideo('camera-foto-video');
    const dataURL = _captureFromVideo(video);
    if (!dataURL) { UI.showToast('❌ Gagal mengambil foto', 'error'); return; }

    const photo = Session.addPhoto(dataURL);
    const count = Session.getPhotos().length;
    _addToPreviewGrid(photo, count);
    UI.triggerFlash();
    UI.updateProgressDots(count, pkg.maxPhotos);
    _updateFinishBtn();
    UI.showToast(`📸 Foto ${count}/${pkg.maxPhotos} diambil!`, 'success', 1500);

    if (count >= pkg.maxPhotos) {
      setTimeout(() => {
        UI.showToast('✨ Semua foto selesai! Tekan Selesai.', 'info', 3000);
        const btn = document.getElementById('btn-shutter');
        if (btn) btn.disabled = true;
      }, 800);
    }
  }

  /* ── Auto mode: countdown → capture → review → repeat ── */
  function _startAutoSequence() {
    const pkg = Session.currentPackage();
    if (!pkg) return;
    const photos = Session.getPhotos();
    if (photos.length >= pkg.maxPhotos) {
      finishCapture(); return;
    }
    _runCountdown(5, 'Bersiap...', () => {
      // Take the photo
      const video  = _getVideo('camera-foto-video');
      const dataURL = _captureFromVideo(video);
      if (!dataURL) { _startAutoSequence(); return; }
      _pendingDataURL = dataURL;
      UI.triggerFlash();
      _showReview(dataURL);
    });
  }

  function _runCountdown(seconds, text, onDone) {
    const overlay  = document.getElementById('countdown-overlay');
    const numEl    = document.getElementById('countdown-number');
    const textEl   = document.getElementById('countdown-text');
    const circle   = document.getElementById('countdown-circle');
    const circumf  = 314; // 2 * pi * 50

    if (overlay) overlay.classList.remove('hidden');
    if (textEl)  textEl.textContent = text;

    let remaining = seconds;

    function tick() {
      if (numEl) numEl.textContent = remaining;
      if (circle) {
        const offset = circumf * (1 - remaining / seconds);
        circle.style.strokeDashoffset = offset;
      }
      if (remaining <= 0) {
        clearInterval(_countdownInt);
        if (overlay) overlay.classList.add('hidden');
        onDone();
        return;
      }
      remaining--;
    }
    tick();
    _countdownInt = setInterval(tick, 1000);
  }

  function _showReview(dataURL) {
    const overlay  = document.getElementById('review-overlay');
    const img      = document.getElementById('review-img');
    if (overlay) overlay.classList.remove('hidden');
    if (img)     img.src = dataURL;
  }

  function retakePhoto() {
    _pendingDataURL = null;
    const overlay = document.getElementById('review-overlay');
    if (overlay) overlay.classList.add('hidden');
    _startAutoSequence();
  }

  function acceptPhoto() {
    if (!_pendingDataURL) return;
    const overlay = document.getElementById('review-overlay');
    if (overlay) overlay.classList.add('hidden');

    const pkg = Session.currentPackage();
    const photo = Session.addPhoto(_pendingDataURL);
    _pendingDataURL = null;
    const count = Session.getPhotos().length;
    _addToPreviewGrid(photo, count);
    UI.updateProgressDots(count, pkg.maxPhotos);
    _updateFinishBtn();
    UI.showToast(`📸 Foto ${count}/${pkg.maxPhotos} disimpan!`, 'success', 1500);

    if (count >= pkg.maxPhotos) {
      UI.showToast('✨ Semua foto selesai! Menyiapkan edit...', 'info', 2500);
      setTimeout(finishCapture, 1500);
    } else {
      setTimeout(_startAutoSequence, 500);
    }
  }

  function finishCapture() {
    if (_countdownInt) clearInterval(_countdownInt);
    if (_autoTimer)    clearTimeout(_autoTimer);

    const countdown = document.getElementById('countdown-overlay');
    const review    = document.getElementById('review-overlay');
    if (countdown) countdown.classList.add('hidden');
    if (review)    review.classList.add('hidden');

    const photos = Session.getPhotos();
    if (photos.length === 0) {
      UI.showToast('⚠️ Ambil minimal 1 foto dulu!', 'error');
      return;
    }
    App.go('edit');
  }

  function stopAndBack() {
    if (_countdownInt) clearInterval(_countdownInt);
    if (_autoTimer)    clearTimeout(_autoTimer);
    const countdown = document.getElementById('countdown-overlay');
    const review    = document.getElementById('review-overlay');
    if (countdown) countdown.classList.add('hidden');
    if (review)    review.classList.add('hidden');
    App.go('kamera');
  }

  function stopAll() {
    if (_countdownInt) clearInterval(_countdownInt);
    if (_autoTimer)    clearTimeout(_autoTimer);
    if (_reviewTimer)  clearTimeout(_reviewTimer);
    _stopStream();
  }

  return {
    initSetup, switchCamera, startSession,
    capturePhoto, retakePhoto, acceptPhoto,
    finishCapture, stopAndBack, stopAll
  };
})();
