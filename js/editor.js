/* ================================================================
   CTM — editor.js — Photo editing: frames, stickers, canvas
   ================================================================ */

const Editor = (() => {

  /* ── Frame definitions ── */
  const FRAMES = [
    // Free frames
    { id: 'none',      label: 'Tanpa Frame', premium: false, draw: drawFrameNone },
    { id: 'pink-soft', label: 'Pink Soft',   premium: false, draw: drawFramePinkSoft },
    { id: 'polaroid',  label: 'Polaroid',    premium: false, draw: drawFramePolaroid },
    // Premium frames
    { id: 'floral',    label: 'Floral',      premium: true,  draw: drawFrameFloral },
    { id: 'vintage',   label: 'Vintage',     premium: true,  draw: drawFrameVintage },
    { id: 'gradient',  label: 'Gradient',    premium: true,  draw: drawFrameGradient },
    { id: 'kawaii',    label: 'Kawaii',      premium: true,  draw: drawFrameKawaii },
    { id: 'mint',      label: 'Mint Fresh',  premium: true,  draw: drawFrameMint },
  ];

  /* ── Sticker definitions ── */
  const STICKERS = [
    // kawaii
    { id: 's1',  emoji: '🌸', cat: 'kawaii' },
    { id: 's2',  emoji: '🌷', cat: 'kawaii' },
    { id: 's3',  emoji: '💗', cat: 'kawaii' },
    { id: 's4',  emoji: '✨', cat: 'kawaii' },
    { id: 's5',  emoji: '🎀', cat: 'kawaii' },
    { id: 's6',  emoji: '💅', cat: 'kawaii' },
    { id: 's7',  emoji: '🦋', cat: 'kawaii' },
    { id: 's8',  emoji: '🌈', cat: 'kawaii' },
    { id: 's9',  emoji: '💖', cat: 'kawaii' },
    { id: 's10', emoji: '⭐', cat: 'kawaii' },
    // nature
    { id: 's11', emoji: '🌻', cat: 'nature' },
    { id: 's12', emoji: '🍀', cat: 'nature' },
    { id: 's13', emoji: '🌿', cat: 'nature' },
    { id: 's14', emoji: '🌙', cat: 'nature' },
    { id: 's15', emoji: '☁️', cat: 'nature' },
    { id: 's16', emoji: '🌊', cat: 'nature' },
    { id: 's17', emoji: '🍓', cat: 'nature' },
    { id: 's18', emoji: '🍑', cat: 'nature' },
    // text
    { id: 's19', emoji: '💕', cat: 'text' },
    { id: 's20', emoji: '😊', cat: 'text' },
    { id: 's21', emoji: '🥰', cat: 'text' },
    { id: 's22', emoji: '😍', cat: 'text' },
    { id: 's23', emoji: '🤩', cat: 'text' },
    { id: 's24', emoji: '💫', cat: 'text' },
  ];

  let _state = {
    activeTab: 'frames',
    selectedFrame: 'none',
    layout: 1,              // 1, 2, or 3
    assignedPhotos: [],     // photo ids assigned to slots
    stickers: [],           // placed stickers [{id, emoji, x, y, size}]
    currentCategory: 'all',
    canvasW: 600,
    canvasH: 800,
  };

  let _canvas, _ctx, _stickerLayer;
  let _dragSticker = null;
  let _dragOffset  = { x: 0, y: 0 };

  /* ────────────────────────────────────────────
     INIT
  ──────────────────────────────────────────── */
  function init() {
    _canvas      = document.getElementById('edit-canvas');
    _ctx         = _canvas ? _canvas.getContext('2d') : null;
    _stickerLayer = document.getElementById('sticker-layer');

    _state.selectedFrame  = 'none';
    _state.layout         = 1;
    _state.stickers       = [];
    _state.assignedPhotos = [];

    _buildPhotoList();
    _buildFrameGrid();
    _buildStickerGrid('all');
    _autoAssignPhotos();
    _renderCanvas();
  }

  /* ── Build left sidebar photo list ── */
  function _buildPhotoList() {
    const list = document.getElementById('edit-photo-list');
    if (!list) return;
    list.innerHTML = '';
    Session.getPhotos().forEach((photo, i) => {
      const div = document.createElement('div');
      div.className = 'edit-photo-thumb';
      div.id = 'edit-thumb-' + photo.id;
      div.innerHTML = `<img src="${photo.dataURL}" alt="Foto ${i+1}" loading="lazy"/>`;
      div.addEventListener('click', () => _assignPhotoToSlot(photo.id));
      list.appendChild(div);
    });
  }

  /* ── Auto-assign first N photos to slots ── */
  function _autoAssignPhotos() {
    const photos = Session.getPhotos();
    _state.assignedPhotos = photos.slice(0, _state.layout).map(p => p.id);
    _updatePhotoThumbMarkers();
  }

  function _assignPhotoToSlot(photoId) {
    const max = _state.layout;
    const idx = _state.assignedPhotos.indexOf(photoId);
    if (idx >= 0) {
      _state.assignedPhotos.splice(idx, 1);
    } else {
      if (_state.assignedPhotos.length >= max) _state.assignedPhotos.shift();
      _state.assignedPhotos.push(photoId);
    }
    _updatePhotoThumbMarkers();
    _renderCanvas();
  }

  function _updatePhotoThumbMarkers() {
    document.querySelectorAll('.edit-photo-thumb').forEach(el => el.classList.remove('in-frame'));
    _state.assignedPhotos.forEach(id => {
      const el = document.getElementById('edit-thumb-' + id);
      if (el) el.classList.add('in-frame');
    });
  }

  /* ── Build frame grid ── */
  function _buildFrameGrid() {
    const grid = document.getElementById('frames-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const pkg = Session.currentPackage();
    const hasAll = pkg?.allFrames;

    FRAMES.forEach(frame => {
      const locked = frame.premium && !hasAll;
      const div = document.createElement('div');
      div.className = 'frame-thumb' + (locked ? ' frame-locked' : '') + (frame.id === _state.selectedFrame ? ' active' : '');
      div.id = 'frame-' + frame.id;
      div.innerHTML = `
        <canvas class="frame-thumb-canvas" width="80" height="80"></canvas>
        <span class="frame-label">${frame.label}</span>
        ${locked ? '<span class="frame-locked-badge">PRO</span>' : ''}
      `;
      if (!locked) {
        div.addEventListener('click', () => selectFrame(frame.id));
      } else {
        div.addEventListener('click', () => UI.showToast('🔒 Upgrade paket untuk frame ini', 'info'));
      }
      grid.appendChild(div);
      // Draw preview in mini canvas
      _drawFramePreview(div.querySelector('canvas'), frame);
    });
  }

  function _drawFramePreview(miniCanvas, frame) {
    const mc = miniCanvas.getContext('2d');
    mc.clearRect(0, 0, 80, 80);
    mc.fillStyle = '#FFF0F7';
    mc.roundRect(0, 0, 80, 80, 8);
    mc.fill();
    // Draw a tiny representation
    frame.draw(mc, 80, 80, null, true);
  }

  /* ── Build sticker grid ── */
  function _buildStickerGrid(category) {
    const grid = document.getElementById('stickers-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const filtered = category === 'all' ? STICKERS : STICKERS.filter(s => s.cat === category);
    filtered.forEach(sticker => {
      const div = document.createElement('div');
      div.className = 'sticker-item';
      div.textContent = sticker.emoji;
      div.title = sticker.emoji;
      div.addEventListener('click', () => addStickerToCanvas(sticker));
      grid.appendChild(div);
    });
  }

  /* ────────────────────────────────────────────
     CANVAS RENDERING
  ──────────────────────────────────────────── */
  function _renderCanvas() {
    if (!_canvas || !_ctx) return;
    const layout = _state.layout;
    const W = _state.canvasW;
    const H = _state.canvasH;
    _canvas.width  = W;
    _canvas.height = H;

    // Resize canvas container for aspect ratio
    const wrap = document.getElementById('edit-canvas-container');
    if (wrap) {
      const maxH = wrap.parentElement?.offsetHeight - 80 || 600;
      const maxW = wrap.parentElement?.offsetWidth  - 40 || 400;
      const scale = Math.min(maxW / W, maxH / H, 1);
      _canvas.style.width  = (W * scale) + 'px';
      _canvas.style.height = (H * scale) + 'px';
    }

    _ctx.clearRect(0, 0, W, H);

    // Draw background
    _ctx.fillStyle = '#fff';
    _ctx.fillRect(0, 0, W, H);

    // Photo slots
    const slots = _getSlotRects(layout, W, H);
    const photos = Session.getPhotos();
    const photoMap = {};
    photos.forEach(p => photoMap[p.id] = p);

    slots.forEach((slot, i) => {
      const photoId = _state.assignedPhotos[i];
      const photo   = photoId ? photoMap[photoId] : null;

      if (photo) {
        _drawPhotoInSlot(_ctx, photo.dataURL, slot);
      } else {
        // Placeholder
        _ctx.fillStyle = '#FFE4F0';
        _ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
        _ctx.fillStyle = '#B89FCC';
        _ctx.font = `${Math.min(slot.w, slot.h) * 0.3}px sans-serif`;
        _ctx.textAlign = 'center';
        _ctx.textBaseline = 'middle';
        _ctx.fillText('📷', slot.x + slot.w / 2, slot.y + slot.h / 2);
      }
    });

    // Draw frame overlay
    const frame = FRAMES.find(f => f.id === _state.selectedFrame);
    if (frame) frame.draw(_ctx, W, H, slots, false);

    // Watermark for free package
    const pkg = Session.currentPackage();
    if (pkg && !pkg.allFrames) {
      _ctx.save();
      _ctx.globalAlpha = 0.35;
      _ctx.fillStyle = '#B77FE8';
      _ctx.font = `bold ${W * 0.045}px Nunito, sans-serif`;
      _ctx.textAlign = 'right';
      _ctx.textBaseline = 'bottom';
      _ctx.fillText('CTM © Capture Your Moment', W - 16, H - 12);
      _ctx.restore();
    }
  }

  function _getSlotRects(layout, W, H) {
    const pad = 20;
    if (layout === 1) {
      return [{ x: pad, y: pad, w: W - pad*2, h: H - pad*2 }];
    } else if (layout === 2) {
      const h = (H - pad*3) / 2;
      return [
        { x: pad, y: pad,       w: W - pad*2, h },
        { x: pad, y: pad*2 + h, w: W - pad*2, h }
      ];
    } else {
      const h = (H - pad*4) / 3;
      return [
        { x: pad, y: pad,         w: W - pad*2, h },
        { x: pad, y: pad*2 + h,   w: W - pad*2, h },
        { x: pad, y: pad*3 + h*2, w: W - pad*2, h }
      ];
    }
  }

  function _drawPhotoInSlot(ctx, dataURL, slot) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        _roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 12);
        ctx.clip();
        // Cover fit
        const scale = Math.max(slot.w / img.width, slot.h / img.height);
        const sw = img.width * scale, sh = img.height * scale;
        const sx = slot.x + (slot.w - sw) / 2;
        const sy = slot.y + (slot.h - sh) / 2;
        ctx.drawImage(img, sx, sy, sw, sh);
        ctx.restore();
        resolve();
      };
      img.src = dataURL;
    });
  }

  async function _renderCanvasAsync() {
    if (!_canvas || !_ctx) return;
    const layout = _state.layout;
    const W = _state.canvasW;
    const H = _state.canvasH;
    _canvas.width  = W;
    _canvas.height = H;

    _ctx.clearRect(0, 0, W, H);
    _ctx.fillStyle = '#fff';
    _ctx.fillRect(0, 0, W, H);

    const slots    = _getSlotRects(layout, W, H);
    const photos   = Session.getPhotos();
    const photoMap = {};
    photos.forEach(p => photoMap[p.id] = p);

    for (let i = 0; i < slots.length; i++) {
      const slot    = slots[i];
      const photoId = _state.assignedPhotos[i];
      const photo   = photoId ? photoMap[photoId] : null;
      if (photo) await _drawPhotoInSlot(_ctx, photo.dataURL, slot);
      else {
        _ctx.fillStyle = '#FFE4F0';
        _ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
      }
    }

    const frame = FRAMES.find(f => f.id === _state.selectedFrame);
    if (frame) frame.draw(_ctx, W, H, slots, false);

    const pkg = Session.currentPackage();
    if (pkg && !pkg.allFrames) {
      _ctx.save();
      _ctx.globalAlpha = 0.35;
      _ctx.fillStyle = '#B77FE8';
      _ctx.font = `bold ${W * 0.045}px Nunito, sans-serif`;
      _ctx.textAlign = 'right';
      _ctx.textBaseline = 'bottom';
      _ctx.fillText('CTM © Capture Your Moment', W - 16, H - 12);
      _ctx.restore();
    }
  }

  function _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ────────────────────────────────────────────
     FRAME DRAWERS
  ──────────────────────────────────────────── */
  function drawFrameNone(ctx, W, H, slots, preview) { /* no frame */ }

  function drawFramePinkSoft(ctx, W, H, slots, preview) {
    const bw = preview ? 6 : 18;
    const r  = preview ? 8 : 20;
    ctx.save();
    ctx.strokeStyle = '#FFB3D9';
    ctx.lineWidth   = bw;
    _roundRect(ctx, bw/2, bw/2, W - bw, H - bw, r);
    ctx.stroke();
    // Inner thin border
    ctx.strokeStyle = '#FF85B3';
    ctx.lineWidth   = preview ? 2 : 5;
    _roundRect(ctx, bw + 4, bw + 4, W - (bw+4)*2, H - (bw+4)*2, r - 4);
    ctx.stroke();
    // Corner hearts
    if (!preview) {
      ctx.font = '28px sans-serif';
      ctx.fillText('♡', 8, 30);
      ctx.fillText('♡', W - 38, 30);
      ctx.fillText('♡', 8, H - 10);
      ctx.fillText('♡', W - 38, H - 10);
    }
    ctx.restore();
  }

  function drawFramePolaroid(ctx, W, H, slots, preview) {
    const pad = preview ? 4 : 16;
    ctx.save();
    // White border
    ctx.fillStyle   = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur  = preview ? 4 : 16;
    ctx.fillRect(0, 0, W, H);
    // Bottom white strip
    const stripH = preview ? 16 : 60;
    ctx.fillStyle   = '#fff9f5';
    ctx.shadowBlur  = 0;
    ctx.fillRect(0, H - stripH, W, stripH);
    // Text
    if (!preview) {
      ctx.fillStyle   = '#B89FCC';
      ctx.font        = 'bold 18px Nunito, sans-serif';
      ctx.textAlign   = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦ CTM ✦', W / 2, H - stripH / 2);
    }
    ctx.restore();
  }

  function drawFrameFloral(ctx, W, H, slots, preview) {
    drawFramePinkSoft(ctx, W, H, slots, preview);
    if (!preview) {
      const flowers = ['🌸','🌷','🌺','🌻'];
      const positions = [[0,0],[W-36,0],[0,H-36],[W-36,H-36]];
      ctx.font = '30px sans-serif';
      positions.forEach(([x,y],i) => ctx.fillText(flowers[i], x, y + 30));
    }
  }

  function drawFrameVintage(ctx, W, H, slots, preview) {
    ctx.save();
    const bw = preview ? 5 : 14;
    // Sepia border
    ctx.strokeStyle = '#C8A87A';
    ctx.lineWidth   = bw;
    ctx.strokeRect(bw/2, bw/2, W - bw, H - bw);
    // Double line
    ctx.strokeStyle = '#E8D0A8';
    ctx.lineWidth   = preview ? 2 : 4;
    const gap = preview ? 7 : 22;
    ctx.strokeRect(gap, gap, W - gap*2, H - gap*2);
    if (!preview) {
      // Corner ornaments
      ctx.fillStyle = '#C8A87A';
      ctx.font = '22px sans-serif';
      const corners = [[10,24],[W-32,24],[10,H-8],[W-32,H-8]];
      corners.forEach(([x,y]) => ctx.fillText('✦', x, y));
    }
    ctx.restore();
  }

  function drawFrameGradient(ctx, W, H, slots, preview) {
    ctx.save();
    const bw = preview ? 6 : 20;
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FF85B3');
    grad.addColorStop(0.5, '#B77FE8');
    grad.addColorStop(1, '#7DDFC0');
    ctx.strokeStyle = grad;
    ctx.lineWidth   = bw;
    _roundRect(ctx, bw/2, bw/2, W - bw, H - bw, preview ? 8 : 24);
    ctx.stroke();
    ctx.restore();
  }

  function drawFrameKawaii(ctx, W, H, slots, preview) {
    drawFrameGradient(ctx, W, H, slots, preview);
    if (!preview) {
      const decos = ['🌟','💫','⭐','✨'];
      const bw = 26;
      ctx.font = '22px sans-serif';
      for (let i = 0; i < 4; i++) {
        ctx.fillText(decos[i % decos.length], 8, 28 + i * (H / 4));
        ctx.fillText(decos[(i+2) % decos.length], W - 36, 28 + i * (H / 4));
      }
    }
  }

  function drawFrameMint(ctx, W, H, slots, preview) {
    ctx.save();
    const bw = preview ? 6 : 20;
    ctx.strokeStyle = '#7DDFC0';
    ctx.lineWidth   = bw;
    _roundRect(ctx, bw/2, bw/2, W - bw, H - bw, preview ? 8 : 24);
    ctx.stroke();
    ctx.strokeStyle = '#B8F0E0';
    ctx.lineWidth   = preview ? 2 : 6;
    const gap = preview ? 8 : 28;
    _roundRect(ctx, gap, gap, W - gap*2, H - gap*2, preview ? 6 : 18);
    ctx.stroke();
    ctx.restore();
  }

  /* ────────────────────────────────────────────
     PUBLIC API
  ──────────────────────────────────────────── */
  function selectFrame(frameId) {
    _state.selectedFrame = frameId;
    document.querySelectorAll('.frame-thumb').forEach(el => el.classList.remove('active'));
    const el = document.getElementById('frame-' + frameId);
    if (el) el.classList.add('active');
    _renderCanvas();
    UI.showToast('🖼️ Frame diterapkan!', 'success', 1500);
  }

  function setLayout(n) {
    _state.layout = n;
    document.querySelectorAll('.layout-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`[data-layout="${n}"]`)?.classList.add('active');
    _autoAssignPhotos();
    _renderCanvas();
  }

  function switchTab(tab) {
    _state.activeTab = tab;
    const tabBtns = document.querySelectorAll('.tool-tab');
    tabBtns.forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + tab)?.classList.add('active');
    document.getElementById('panel-frames')?.classList.toggle('hidden', tab !== 'frames');
    document.getElementById('panel-stickers')?.classList.toggle('hidden', tab !== 'stickers');
  }

  function filterStickers(category) {
    _state.currentCategory = category;
    document.querySelectorAll('.sticker-cat-btn').forEach(b => b.classList.remove('active'));
    event?.target?.classList.add('active');
    _buildStickerGrid(category);
  }

  function addStickerToCanvas(sticker) {
    if (!_stickerLayer) return;
    const stickerEl = document.createElement('div');
    stickerEl.className = 'sticker-on-canvas';
    stickerEl.textContent = sticker.emoji;
    stickerEl.dataset.stickerId = sticker.id;

    // Default position: center of canvas
    const rect = _canvas?.getBoundingClientRect() || { width: 300, height: 400 };
    const x = rect.width  / 2 - 20 + (Math.random() - 0.5) * 60;
    const y = rect.height / 2 - 20 + (Math.random() - 0.5) * 60;
    stickerEl.style.left   = x + 'px';
    stickerEl.style.top    = y + 'px';
    stickerEl.style.fontSize = '2.5rem';

    // Delete button
    const delBtn = document.createElement('div');
    delBtn.className = 'sticker-delete-btn';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', e => { e.stopPropagation(); stickerEl.remove(); });
    stickerEl.appendChild(delBtn);

    // Drag support
    _makeDraggable(stickerEl);

    _stickerLayer.appendChild(stickerEl);
    _state.stickers.push({ el: stickerEl, emoji: sticker.emoji });
    UI.showToast(`${sticker.emoji} Stiker ditambahkan!`, 'info', 1000);
  }

  function _makeDraggable(el) {
    let startX, startY, startLeft, startTop, isDragging = false;

    function onDown(e) {
      e.preventDefault();
      isDragging = true;
      const pt = e.touches ? e.touches[0] : e;
      const rect = el.getBoundingClientRect();
      startX    = pt.clientX;
      startY    = pt.clientY;
      startLeft = parseInt(el.style.left) || 0;
      startTop  = parseInt(el.style.top)  || 0;
      el.style.zIndex = 99;
      el.style.cursor = 'grabbing';
    }

    function onMove(e) {
      if (!isDragging) return;
      e.preventDefault();
      const pt = e.touches ? e.touches[0] : e;
      el.style.left = (startLeft + pt.clientX - startX) + 'px';
      el.style.top  = (startTop  + pt.clientY - startY) + 'px';
    }

    function onUp() {
      isDragging = false;
      el.style.cursor = 'move';
      el.style.zIndex = 10;
    }

    el.addEventListener('mousedown',  onDown);
    el.addEventListener('touchstart', onDown, { passive: false });
    document.addEventListener('mousemove',  onMove);
    document.addEventListener('touchmove',  onMove, { passive: false });
    document.addEventListener('mouseup',    onUp);
    document.addEventListener('touchend',   onUp);
  }

  function undoLastSticker() {
    const children = _stickerLayer?.children;
    if (children && children.length > 0) {
      children[children.length - 1].remove();
      _state.stickers.pop();
    }
  }

  function clearStickers() {
    if (_stickerLayer) _stickerLayer.innerHTML = '';
    _state.stickers = [];
  }

  /* Compose final image (canvas + stickers overlay) */
  async function composeFinal() {
    await _renderCanvasAsync();
    if (!_canvas) return null;

    // Draw stickers onto canvas
    const layer = _stickerLayer;
    if (layer && layer.children.length > 0) {
      const layerRect   = layer.getBoundingClientRect();
      const canvasRect  = _canvas.getBoundingClientRect();
      const scaleX = _canvas.width  / canvasRect.width;
      const scaleY = _canvas.height / canvasRect.height;

      Array.from(layer.children).forEach(stickerEl => {
        const sr = stickerEl.getBoundingClientRect();
        const cx = (sr.left - canvasRect.left) * scaleX;
        const cy = (sr.top  - canvasRect.top)  * scaleY;
        const fontSize = parseFloat(getComputedStyle(stickerEl).fontSize) * scaleX;
        _ctx.font = `${fontSize}px sans-serif`;
        _ctx.textBaseline = 'top';
        _ctx.fillText(stickerEl.textContent.trim().slice(0, 2), cx, cy);
      });
    }

    return _canvas.toDataURL('image/jpeg', 0.92);
  }

  function finishEdit() {
    composeFinal().then(dataURL => {
      if (!dataURL) { UI.showToast('⚠️ Gagal menyimpan edit', 'error'); return; }
      // Save edited version
      const photos = Session.getPhotos();
      photos.forEach(p => {
        if (_state.assignedPhotos.includes(p.id)) {
          Session.addEdited(p.id, dataURL, _state.selectedFrame);
        }
      });
      Review.buildReviewGrid();
      App.go('review');
    });
  }

  return {
    init, selectFrame, setLayout, switchTab,
    filterStickers, addStickerToCanvas,
    undoLastSticker, clearStickers, finishEdit, composeFinal
  };
})();
