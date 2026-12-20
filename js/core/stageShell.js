import { ICONS } from './icons.js';

export function mountStageShell(container, { title, controls = {}, onExit, onReset, onTogglePause }) {
  const {
    fullscreen = true,
    pause = true,
    reset = true,
    sound = true
  } = controls;

  let isPaused = false;
  let isMuted = false;

  container.innerHTML = `
    <section class="stage-shell" id="activeStageShell">
      <div class="stage-header">
        <div style="display:flex;align-items:center;gap:12px;">
          <button class="icon-action-btn" id="stageBackBtn" type="button">${ICONS.arrowLeft} <span>Trang chủ</span></button>
          <h2 style="font-family:var(--font-display);font-size:1.25rem;letter-spacing:0.6px;">${title}</h2>
        </div>
        <div class="stage-controls">
          ${pause ? `<button class="icon-action-btn" id="stagePauseBtn" type="button">${ICONS.pause} <span>Tạm dừng</span></button>` : ''}
          ${reset ? `<button class="icon-action-btn" id="stageResetBtn" type="button">${ICONS.reset} <span>Đặt lại</span></button>` : ''}
          ${sound ? `<button class="icon-action-btn" id="stageSoundBtn" type="button" aria-label="Bật hoặc tắt âm thanh">${ICONS.volumeOn}</button>` : ''}
          ${fullscreen ? `<button class="icon-action-btn" id="stageFsBtn" type="button" aria-label="Toàn màn hình">${ICONS.fullscreen} <span>Toàn màn hình</span></button>` : ''}
        </div>
      </div>
      <div id="stageMountBody"></div>
    </section>
  `;

  const shellEl = container.querySelector('#activeStageShell');
  const bodyEl = container.querySelector('#stageMountBody');

  container.querySelector('#stageBackBtn').onclick = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onExit();
  };

  const pauseBtn = container.querySelector('#stagePauseBtn');
  if (pauseBtn) {
    pauseBtn.onclick = () => {
      isPaused = !isPaused;
      pauseBtn.innerHTML = isPaused ? `${ICONS.play} <span>Tiếp tục</span>` : `${ICONS.pause} <span>Tạm dừng</span>`;
      if (onTogglePause) onTogglePause(isPaused);
    };
  }

  const resetBtn = container.querySelector('#stageResetBtn');
  if (resetBtn && onReset) {
    resetBtn.onclick = () => onReset();
  }

  const soundBtn = container.querySelector('#stageSoundBtn');
  if (soundBtn) {
    soundBtn.onclick = () => {
      isMuted = !isMuted;
      soundBtn.innerHTML = isMuted ? ICONS.volumeOff : ICONS.volumeOn;
    };
  }

  const fsBtn = container.querySelector('#stageFsBtn');
  if (fsBtn) {
    fsBtn.onclick = () => {
      if (!document.fullscreenElement) {
        shellEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }

  return { bodyEl };
}
