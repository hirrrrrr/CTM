/* ================================================================
   CTM — ui.js — UI helpers, toast, animations, mode toggle
   ================================================================ */

const UI = (() => {

  /* ── Toast Notifications ── */
  let _toastTimer = null;

  function showToast(msg, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${msg}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 350);
    }, duration);
  }

  /* ── Loading overlay ── */
  function showLoading(text = 'Memuat...') {
    const overlay = document.getElementById('loading-overlay');
    const textEl = overlay?.querySelector('.loading-text');
    if (textEl) textEl.textContent = text;
    overlay?.classList.remove('hidden');
  }

  function hideLoading() {
    document.getElementById('loading-overlay')?.classList.add('hidden');
  }

  /* ── Mode toggle (manual / auto) ── */
  function setMode(mode) {
    Session.setMode(mode);
    const btnManual = document.getElementById('mode-btn-manual');
    const btnAuto   = document.getElementById('mode-btn-auto');
    if (btnManual) btnManual.classList.toggle('active', mode === 'manual');
    if (btnAuto)   btnAuto.classList.toggle('active', mode === 'auto');

    // Show/hide shutter button based on mode
    const shutterWrap = document.getElementById('shutter-wrap');
    if (shutterWrap) {
      shutterWrap.style.display = mode === 'manual' ? 'flex' : 'none';
    }

    showToast(mode === 'manual' ? '✋ Mode manual aktif' : '⏱️ Mode timer aktif', 'info', 2000);
  }

  /* ── Confetti animation ── */
  function runConfetti(canvasId = 'confetti-canvas', duration = 4000) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width  = canvas.offsetWidth  || window.innerWidth;
    canvas.height = canvas.offsetHeight || window.innerHeight;

    const colors = ['#FF85B3','#B77FE8','#FFD6B4','#B8F0E0','#FFE88A','#C8B4FA','#FFB3D9'];
    const pieces = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      r: Math.random() * 7 + 3,
      d: Math.random() * 3 + 1,
      color: colors[Math.floor(Math.random() * colors.length)],
      tilt: Math.random() * 10 - 5,
      shape: Math.random() > 0.5 ? 'circle' : 'rect',
      rotation: Math.random() * Math.PI * 2
    }));

    let start = null;
    function draw(ts) {
      if (!start) start = ts;
      const elapsed = ts - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      pieces.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - (elapsed / duration));
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        }
        ctx.restore();

        p.y += p.d * 2;
        p.x += Math.sin(elapsed * 0.002 + p.tilt) * 1.5;
        p.rotation += 0.04;

        if (p.y > canvas.height) {
          p.y = -10;
          p.x = Math.random() * canvas.width;
        }
      });

      if (elapsed < duration) requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(draw);
  }

  /* ── Progress dots ── */
  function updateProgressDots(current, total) {
    const container = document.getElementById('progress-dots');
    const label = document.getElementById('foto-count-label');
    if (!container) return;

    container.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('div');
      dot.className = 'progress-dot' + (i < current ? ' done' : i === current ? ' current' : '');
      container.appendChild(dot);
    }
    if (label) label.textContent = `Foto ${current} / ${total}`;
  }

  /* ── Animate element ── */
  function animateIn(el, animClass = 'fadeInUp') {
    if (!el) return;
    el.style.animation = 'none';
    el.offsetHeight; // reflow
    el.style.animation = `${animClass} 0.5s var(--transition-slow) both`;
  }

  /* ── Flash ── */
  function triggerFlash() {
    const flash = document.getElementById('flash-effect');
    if (!flash) return;
    flash.classList.remove('hidden');
    setTimeout(() => flash.classList.add('hidden'), 500);
  }

  /* ── Reset countdown (page 7) ── */
  let _resetInterval = null;
  function startResetCountdown(seconds = 10) {
    if (_resetInterval) clearInterval(_resetInterval);
    let remaining = seconds;
    const numEl    = document.getElementById('reset-countdown');
    const fillEl   = document.getElementById('reset-progress-fill');

    function tick() {
      if (numEl)  numEl.textContent = remaining;
      if (fillEl) fillEl.style.width = ((seconds - remaining) / seconds * 100) + '%';
      if (remaining <= 0) {
        clearInterval(_resetInterval);
        Session.resetSession();
      }
      remaining--;
    }
    tick();
    _resetInterval = setInterval(tick, 1000);
  }

  function stopResetCountdown() {
    if (_resetInterval) { clearInterval(_resetInterval); _resetInterval = null; }
  }

  /* ── Camera face toggle UI ── */
  function updateCameraToggle(facing) {
    const front = document.getElementById('btn-cam-front');
    const back  = document.getElementById('btn-cam-back');
    if (front) front.classList.toggle('active', facing === 'user');
    if (back)  back.classList.toggle('active', facing === 'environment');
  }

  return {
    showToast, showLoading, hideLoading, setMode,
    runConfetti, updateProgressDots, animateIn,
    triggerFlash, startResetCountdown, stopResetCountdown,
    updateCameraToggle
  };
})();
