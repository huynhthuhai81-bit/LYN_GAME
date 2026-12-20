import { ICONS } from './core/icons.js';
import { initParticleEngine } from './core/particleEngine.js';
import {
  getAllGames,
  getAllCustomCovers,
  getAllThemeBanners,
  saveThemeBannerState,
  saveGame,
  deleteGame,
  duplicateGame,
  exportBackupJSON,
  validateBackupPayload,
  importBackupPayload
} from './core/gameStore.js';
import {
  resolveCoverUrl,
  pickRandomUnusedCoverRef,
  renderCoverPicker
} from './core/coverLibrary.js';
import { registerGameModule, getGameModule, listGameModules } from './core/gameRegistry.js';
import { flipGuessWordModule, createStarterMediaItems } from './games/flipGuessWord.js';
import { sampleShellModule } from './games/sampleShell.js';

registerGameModule(flipGuessWordModule);
registerGameModule(sampleShellModule);

const launcherMain = document.getElementById('launcherMain');
const brandHome = document.getElementById('brandHome');
const btnMotionToggle = document.getElementById('btnMotionToggle');
const btnBackupModal = document.getElementById('btnBackupModal');

brandHome.innerHTML = ICONS.brandWordmark;
btnBackupModal.innerHTML = `${ICONS.backup} <span>Sao lưu</span>`;

const tplIcons = {
  light: ICONS.themeSun,
  frozen: ICONS.themeSword,
  sand: ICONS.themeGourd
};

const THEME_HERO_ART = {
  light: 'assets/light/bg-modern-light.svg',
  frozen: 'assets/crimson/bg-crimson-eclipse.jpg',
  sand: 'assets/sand/bg-desert-sand.svg'
};

let customBannersCache = {};

function getBannerState(themeId) {
  const defaultUrl = THEME_HERO_ART[themeId] || THEME_HERO_ART.frozen;
  const raw = customBannersCache[themeId];
  let slides;
  let activeIndex = 0;

  if (raw && Array.isArray(raw.slides) && raw.slides.length > 0) {
    slides = raw.slides.slice(0, 3);
    activeIndex = raw.activeIndex || 0;
  } else if (raw && Array.isArray(raw.legacyCustomImages)) {
    slides = [
      { url: defaultUrl, focusX: 50, focusY: 46 },
      ...raw.legacyCustomImages.map(u => ({ url: u, focusX: 50, focusY: 50 }))
    ].slice(0, 3);
    activeIndex = raw.activeIndex || 0;
  } else {
    slides = [{ url: defaultUrl, focusX: 50, focusY: 46 }];
    activeIndex = 0;
  }

  activeIndex = Math.max(0, Math.min(activeIndex, slides.length - 1));
  return { slides, activeIndex, defaultUrl };
}

function updateHeroBannerUI(themeId) {
  const { slides, activeIndex, defaultUrl } = getBannerState(themeId);
  const currentSlide = slides[activeIndex];
  const heroImg = document.getElementById('heroArtImg');
  const prevBtn = document.getElementById('btnHeroPrev');
  const nextBtn = document.getElementById('btnHeroNext');
  const dotsWrap = document.getElementById('heroDotsWrap');
  const delBtn = document.getElementById('btnDelHeroSlide');
  const resetBtn = document.getElementById('btnResetHeroDefault');
  const addLabel = document.getElementById('heroAddLabel');
  const countTag = document.getElementById('heroSlideCount');

  if (heroImg) {
    heroImg.src = currentSlide.url;
    heroImg.style.objectPosition = `${currentSlide.focusX}% ${currentSlide.focusY}%`;
  }
  if (prevBtn) prevBtn.classList.toggle('hidden', slides.length <= 1);
  if (nextBtn) nextBtn.classList.toggle('hidden', slides.length <= 1);
  if (delBtn) delBtn.classList.toggle('hidden', slides.length <= 1);
  if (resetBtn) resetBtn.classList.toggle('hidden', slides.length > 1 || currentSlide.url === defaultUrl);
  if (addLabel) {
    addLabel.classList.toggle('hidden', slides.length >= 3);
    const span = addLabel.querySelector('span');
    if (span) span.textContent = `Thêm (${slides.length}/3)`;
  }
  if (countTag) {
    countTag.textContent = `${activeIndex + 1}/${slides.length}`;
    countTag.classList.toggle('hidden', slides.length <= 1);
  }
  if (dotsWrap) {
    dotsWrap.classList.toggle('hidden', slides.length <= 1);
    dotsWrap.innerHTML = slides.map((_, i) =>
      `<button type="button" class="hero-dot ${i === activeIndex ? 'active' : ''}" data-slide-idx="${i}" aria-label="Chọn ảnh banner ${i + 1}"></button>`
    ).join('');
    dotsWrap.querySelectorAll('[data-slide-idx]').forEach(dot => {
      dot.onclick = async () => {
        const idx = Number(dot.dataset.slideIdx);
        customBannersCache[themeId] = await saveThemeBannerState(themeId, { slides, activeIndex: idx });
        updateHeroBannerUI(themeId);
      };
    });
  }
}

function applyTheme(themeId) {
  const valid = THEME_HERO_ART[themeId] ? themeId : 'frozen';
  document.documentElement.setAttribute('data-theme', valid);
  localStorage.setItem('lyn_theme', valid);
  document.querySelectorAll('.tpl-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.themeId === valid);
  });
  updateHeroBannerUI(valid);
  window.dispatchEvent(new CustomEvent('lyn-theme-change', { detail: valid }));
}

window.__lynApplyTheme = applyTheme;
window.__lynGetTheme = () => document.documentElement.getAttribute('data-theme') || 'frozen';

document.querySelectorAll('.tpl-btn').forEach(btn => {
  const id = btn.dataset.themeId;
  btn.innerHTML = tplIcons[id];
  btn.onclick = () => applyTheme(id);
});

applyTheme(localStorage.getItem('lyn_theme') || 'frozen');

const particleEngine = initParticleEngine();
function refreshMotionBtn() {
  const reduced = particleEngine.isReduced();
  btnMotionToggle.innerHTML = reduced ? ICONS.sparklesOff : ICONS.sparkles;
  btnMotionToggle.title = reduced ? 'Bật hiệu ứng nền' : 'Giảm / Tắt hiệu ứng nền';
}
refreshMotionBtn();
btnMotionToggle.onclick = () => {
  particleEngine.setReduced(!particleEngine.isReduced());
  refreshMotionBtn();
};

let activeCleanup = null;
let searchQuery = '';
let favOnly = false;
let sortMode = 'order';
let openMenuId = null;

function runCleanup() {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
}

async function renderLibrary() {
  runCleanup();
  const [allGames, customCovers, themeBanners] = await Promise.all([
    getAllGames(),
    getAllCustomCovers(),
    getAllThemeBanners()
  ]);
  customBannersCache = themeBanners;

  // Bind existing "LẬT HÌNH ĐOÁN TỪ" card to the new flipGuessWord module without changing its cover or title
  for (const g of allGames) {
    if (g.moduleType === 'sampleShell' && g.title && g.title.toLowerCase().includes('lật hình đoán từ')) {
      g.moduleType = 'flipGuessWord';
      if (!Array.isArray(g.mediaItems) || g.mediaItems.length === 0) {
        g.mediaItems = createStarterMediaItems();
      }
      await saveGame(g);
    }
  }

  let filtered = allGames.filter(g => {
    const matchText = g.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchFav = !favOnly || g.favorite;
    return matchText && matchFav;
  });

  if (sortMode === 'name') {
    filtered.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  } else if (sortMode === 'favorite') {
    filtered.sort((a, b) => Number(b.favorite) - Number(a.favorite));
  } else {
    filtered.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  const activeTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
  const { slides, activeIndex, defaultUrl } = getBannerState(activeTheme);
  const currentSlide = slides[activeIndex];

  launcherMain.innerHTML = `
    <section class="hero-art-strip">
      <img id="heroArtImg" src="${currentSlide.url}" alt="" style="object-position:${currentSlide.focusX}% ${currentSlide.focusY}%;" />
      <div class="hero-art-fade"></div>

      <button class="hero-nav-btn hero-nav-prev ${slides.length <= 1 ? 'hidden' : ''}" id="btnHeroPrev" type="button" title="Ảnh trước" aria-label="Ảnh banner trước">‹</button>
      <button class="hero-nav-btn hero-nav-next ${slides.length <= 1 ? 'hidden' : ''}" id="btnHeroNext" type="button" title="Ảnh tiếp theo" aria-label="Ảnh banner tiếp theo">›</button>

      <div class="hero-dots ${slides.length <= 1 ? 'hidden' : ''}" id="heroDotsWrap"></div>

      <div class="hero-banner-tools">
        <span class="hero-tool-btn ${slides.length <= 1 ? 'hidden' : ''}" id="heroSlideCount" style="cursor:default;">${activeIndex + 1}/${slides.length}</span>
        <button class="hero-tool-btn" id="btnHeroFocal" type="button" title="Chọn điểm chính (vùng ưu tiên hiển thị khi đổi kích thước khung)">
          ${ICONS.sparkles} <span>Điểm chính</span>
        </button>
        <label class="hero-tool-btn" title="Đổi ảnh đang hiển thị (áp dụng cho cả ảnh đầu tiên)">
          ${ICONS.edit} <span>Đổi ảnh</span>
          <input id="heroBannerReplaceInput" type="file" accept="image/*" style="display:none;" />
        </label>
        <label class="hero-tool-btn ${slides.length >= 3 ? 'hidden' : ''}" id="heroAddLabel" title="Thêm ảnh banner (tối đa 3 ảnh)">
          ${ICONS.plus} <span>Thêm (${slides.length}/3)</span>
          <input id="heroBannerAddInput" type="file" accept="image/*" style="display:none;" />
        </label>
        <button class="hero-tool-btn ${slides.length <= 1 ? 'hidden' : ''}" id="btnDelHeroSlide" type="button" title="Xóa ảnh đang hiển thị">
          ${ICONS.trash} <span>Xóa</span>
        </button>
        <button class="hero-tool-btn ${slides.length > 1 || currentSlide.url === defaultUrl ? 'hidden' : ''}" id="btnResetHeroDefault" type="button" title="Khôi phục ảnh mặc định ban đầu">
          ${ICONS.reset} <span>Mặc định</span>
        </button>
      </div>
    </section>

    <div class="library-toolbar">
      <div class="library-heading">
        <h2>Bộ sưu tập trò chơi</h2>
        <span class="library-count">${filtered.length} trò chơi</span>
      </div>

      <div class="toolbar-controls">
        <div class="search-box">
          ${ICONS.search}
          <input id="libSearch" class="search-input" type="search" placeholder="Tìm kiếm trò chơi..." value="${searchQuery.replace(/"/g, '&quot;')}" />
        </div>
        <button id="libFavFilter" class="filter-pill ${favOnly ? 'active' : ''}" type="button">
          ${favOnly ? ICONS.heartFill : ICONS.heart} <span>Yêu thích</span>
        </button>
        <select id="libSort" class="sort-select" aria-label="Sắp xếp trò chơi">
          <option value="order" ${sortMode === 'order' ? 'selected' : ''}>Thứ tự tùy chỉnh</option>
          <option value="favorite" ${sortMode === 'favorite' ? 'selected' : ''}>Ưu tiên yêu thích</option>
          <option value="name" ${sortMode === 'name' ? 'selected' : ''}>Tên A – Z</option>
        </select>
      </div>
    </div>

    ${filtered.length === 0 ? `
      <div class="stage-shell" style="text-align:center;padding:42px 20px;color:var(--text-muted);">
        <p style="font-size:1rem;margin-bottom:8px;">Không tìm thấy trò chơi phù hợp.</p>
        <p style="font-size:0.86rem;">Bạn có thể xóa bộ lọc tìm kiếm hoặc bấm khung bên dưới để tạo phiên bản trò chơi mới.</p>
      </div>
    ` : `
      <div class="game-grid">
        ${filtered.map(g => {
          const mod = getGameModule(g.moduleType);
          const coverUrl = resolveCoverUrl(g.coverRef || g.coverImage, customCovers);
          return `
            <article class="game-card">
              <div class="card-cover-wrap">
                <img class="card-cover-img" src="${coverUrl}" alt="${g.title}" />
                <div class="card-cover-gradient"></div>
                <span class="card-badge-type">${mod?.label || 'Module'}</span>
              </div>
              <div class="card-body">
                <h3 class="card-title">${g.title}</h3>
                <button class="card-play-btn" data-play="${g.id}" type="button">${ICONS.play} <span>Chơi ngay</span></button>
                <div class="card-footer-actions">
                  <button class="card-icon-btn ${g.favorite ? 'fav-active' : ''}" data-fav="${g.id}" type="button" title="Đánh dấu yêu thích" aria-label="Yêu thích">
                    ${g.favorite ? ICONS.heartFill : ICONS.heart}
                  </button>
                  <button class="card-icon-btn" data-edit="${g.id}" type="button" title="Chỉnh sửa nội dung" aria-label="Chỉnh sửa">
                    ${ICONS.edit}
                  </button>
                  <div class="menu-anchor">
                    <button class="card-icon-btn" data-menu="${g.id}" type="button" title="Tùy chọn mở rộng" aria-label="Mở rộng">
                      ${ICONS.more}
                    </button>
                    ${openMenuId === g.id ? `
                      <div class="card-dropdown">
                        <button class="dropdown-item" data-dup="${g.id}" type="button">${ICONS.copy} <span>Nhân bản</span></button>
                        <button class="dropdown-item" data-up="${g.id}" type="button">${ICONS.arrowUp} <span>Di chuyển lên</span></button>
                        <button class="dropdown-item" data-down="${g.id}" type="button">${ICONS.arrowDown} <span>Di chuyển xuống</span></button>
                        <button class="dropdown-item danger" data-del="${g.id}" type="button">${ICONS.trash} <span>Xóa trò chơi</span></button>
                      </div>
                    ` : ''}
                  </div>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `}

    <button class="add-game-slot" id="btnAddNewGame" type="button">
      ${ICONS.plus}
      <span>Không gian dành cho những trò chơi tiếp theo</span>
    </button>
  `;

  // Bind Hero Banner Multi-Image (Max 3, All Editable + Focal Point) Controls
  async function stepBanner(delta) {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
    const { slides, activeIndex } = getBannerState(currentTheme);
    if (slides.length <= 1) return;
    const nextIdx = (activeIndex + delta + slides.length) % slides.length;
    customBannersCache[currentTheme] = await saveThemeBannerState(currentTheme, {
      slides,
      activeIndex: nextIdx
    });
    updateHeroBannerUI(currentTheme);
  }

  document.getElementById('btnHeroPrev').onclick = () => stepBanner(-1);
  document.getElementById('btnHeroNext').onclick = () => stepBanner(1);

  document.getElementById('heroBannerReplaceInput').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
      const { slides, activeIndex } = getBannerState(currentTheme);
      const nextSlides = slides.map(s => ({ ...s }));
      nextSlides[activeIndex] = { url: reader.result, focusX: 50, focusY: 46 };
      customBannersCache[currentTheme] = await saveThemeBannerState(currentTheme, {
        slides: nextSlides,
        activeIndex
      });
      updateHeroBannerUI(currentTheme);
    };
    reader.readAsDataURL(file);
  };

  document.getElementById('heroBannerAddInput').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
      const { slides } = getBannerState(currentTheme);
      if (slides.length >= 3) {
        alert('Mỗi giao diện hỗ trợ tối đa 3 ảnh banner. Bạn có thể bấm "Đổi ảnh" hoặc "Xóa" bớt 1 ảnh.');
        return;
      }
      const nextSlides = [...slides.map(s => ({ ...s })), { url: reader.result, focusX: 50, focusY: 46 }];
      customBannersCache[currentTheme] = await saveThemeBannerState(currentTheme, {
        slides: nextSlides,
        activeIndex: nextSlides.length - 1
      });
      updateHeroBannerUI(currentTheme);
    };
    reader.readAsDataURL(file);
  };

  document.getElementById('btnDelHeroSlide').onclick = async () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
    const { slides, activeIndex } = getBannerState(currentTheme);
    if (slides.length <= 1) return;
    const nextSlides = slides.filter((_, i) => i !== activeIndex);
    const nextIdx = Math.max(0, Math.min(activeIndex, nextSlides.length - 1));
    customBannersCache[currentTheme] = await saveThemeBannerState(currentTheme, {
      slides: nextSlides,
      activeIndex: nextIdx
    });
    updateHeroBannerUI(currentTheme);
  };

  document.getElementById('btnResetHeroDefault').onclick = async () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
    const { defaultUrl } = getBannerState(currentTheme);
    customBannersCache[currentTheme] = await saveThemeBannerState(currentTheme, {
      slides: [{ url: defaultUrl, focusX: 50, focusY: 46 }],
      activeIndex: 0
    });
    updateHeroBannerUI(currentTheme);
  };

  document.getElementById('btnHeroFocal').onclick = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'frozen';
    const { slides, activeIndex } = getBannerState(currentTheme);
    const slide = slides[activeIndex];
    let fx = slide.focusX;
    let fy = slide.focusY;

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="stage-shell modal-dialog" style="max-width:640px;">
        <div class="stage-header" style="margin-bottom:14px;padding-bottom:12px;">
          <h3 style="font-family:var(--font-heading);font-size:1.35rem;">Chọn điểm chính của ảnh banner</h3>
          <button class="icon-action-btn" id="fpCloseBtn" type="button">Đóng</button>
        </div>
        <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:12px;">
          Bấm hoặc kéo chọn vào vị trí quan trọng nhất (ví dụ: khuôn mặt nhân vật). Khi kích thước khung thay đổi, hệ thống sẽ luôn ưu tiên hiển thị vùng này.
        </p>
        <div class="focal-stage" id="fpStage">
          <div class="focal-stage-inner" id="fpInner">
            <img src="${slide.url}" alt="Chọn điểm chính" />
            <div class="focal-pin" id="fpPin" style="left:${fx}%;top:${fy}%;"></div>
          </div>
        </div>
        <div style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);margin-bottom:6px;">
            <span>Xem trước khung banner</span>
            <span id="fpCoords">Tọa độ: ${fx}% · ${fy}%</span>
          </div>
          <div class="focal-preview-strip">
            <img id="fpPreviewImg" src="${slide.url}" alt="" style="object-position:${fx}% ${fy}%;" />
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
          <button class="icon-action-btn" id="fpCenterBtn" type="button">Về giữa (50%)</button>
          <button class="card-play-btn" id="fpSaveBtn" type="button" style="width:auto;padding:0 22px;height:36px;">${ICONS.check} <span>Lưu điểm chính</span></button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const inner = modal.querySelector('#fpInner');
    const pin = modal.querySelector('#fpPin');
    const previewImg = modal.querySelector('#fpPreviewImg');
    const coordsEl = modal.querySelector('#fpCoords');

    function updatePoint(clientX, clientY) {
      const rect = inner.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      fx = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
      fy = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
      pin.style.left = `${fx}%`;
      pin.style.top = `${fy}%`;
      previewImg.style.objectPosition = `${fx}% ${fy}%`;
      coordsEl.textContent = `Tọa độ: ${fx}% · ${fy}%`;
    }

    let dragging = false;
    inner.addEventListener('pointerdown', (e) => {
      dragging = true;
      inner.setPointerCapture?.(e.pointerId);
      updatePoint(e.clientX, e.clientY);
    });
    inner.addEventListener('pointermove', (e) => {
      if (dragging) updatePoint(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', () => { dragging = false; }, { once: false });

    modal.querySelector('#fpCloseBtn').onclick = () => modal.remove();
    modal.querySelector('#fpCenterBtn').onclick = () => {
      fx = 50; fy = 50;
      pin.style.left = '50%';
      pin.style.top = '50%';
      previewImg.style.objectPosition = '50% 50%';
      coordsEl.textContent = 'Tọa độ: 50% · 50%';
    };
    modal.querySelector('#fpSaveBtn').onclick = async () => {
      const nextSlides = slides.map(s => ({ ...s }));
      nextSlides[activeIndex] = { ...nextSlides[activeIndex], focusX: fx, focusY: fy };
      customBannersCache[currentTheme] = await saveThemeBannerState(currentTheme, {
        slides: nextSlides,
        activeIndex
      });
      updateHeroBannerUI(currentTheme);
      modal.remove();
    };
  };

  updateHeroBannerUI(activeTheme);

  // Bind Toolbar
  const searchInp = document.getElementById('libSearch');
  searchInp.oninput = (e) => {
    searchQuery = e.target.value;
    renderLibrary();
  };
  document.getElementById('libFavFilter').onclick = () => {
    favOnly = !favOnly;
    renderLibrary();
  };
  document.getElementById('libSort').onchange = (e) => {
    sortMode = e.target.value;
    renderLibrary();
  };

  // Bind Card Actions
  launcherMain.querySelectorAll('[data-play]').forEach(btn => {
    btn.onclick = () => {
      const game = allGames.find(g => g.id === btn.dataset.play);
      const mod = getGameModule(game?.moduleType);
      if (game && mod) {
        openMenuId = null;
        activeCleanup = mod.renderPlay(launcherMain, game, renderLibrary);
      }
    };
  });

  launcherMain.querySelectorAll('[data-edit]').forEach(btn => {
    btn.onclick = () => {
      const game = allGames.find(g => g.id === btn.dataset.edit);
      const mod = getGameModule(game?.moduleType);
      if (game && mod) {
        openMenuId = null;
        mod.renderEditor(
          launcherMain,
          game,
          async (updated) => {
            await saveGame(updated);
            renderLibrary();
          },
          renderLibrary
        );
      }
    };
  });

  launcherMain.querySelectorAll('[data-fav]').forEach(btn => {
    btn.onclick = async () => {
      const game = allGames.find(g => g.id === btn.dataset.fav);
      if (game) {
        game.favorite = !game.favorite;
        await saveGame(game);
        renderLibrary();
      }
    };
  });

  launcherMain.querySelectorAll('[data-menu]').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      openMenuId = openMenuId === btn.dataset.menu ? null : btn.dataset.menu;
      renderLibrary();
    };
  });

  launcherMain.querySelectorAll('[data-dup]').forEach(btn => {
    btn.onclick = async () => {
      openMenuId = null;
      await duplicateGame(btn.dataset.dup);
      renderLibrary();
    };
  });

  launcherMain.querySelectorAll('[data-del]').forEach(btn => {
    btn.onclick = async () => {
      openMenuId = null;
      if (confirm('Bạn có chắc muốn xóa trò chơi này?')) {
        await deleteGame(btn.dataset.del);
        renderLibrary();
      }
    };
  });

  launcherMain.querySelectorAll('[data-up], [data-down]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.up || btn.dataset.down;
      const dir = btn.dataset.up ? -1 : 1;
      const sorted = [...allGames].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const idx = sorted.findIndex(g => g.id === id);
      const targetIdx = idx + dir;
      if (targetIdx >= 0 && targetIdx < sorted.length) {
        const tmp = sorted[idx];
        sorted[idx] = sorted[targetIdx];
        sorted[targetIdx] = tmp;
        for (let i = 0; i < sorted.length; i++) {
          sorted[i].order = i;
          await saveGame(sorted[i]);
        }
      }
      openMenuId = null;
      renderLibrary();
    };
  });

  document.getElementById('btnAddNewGame').onclick = () => openCreateModal(allGames);
}

// Create New Game Modal with Cover Library Picker
function openCreateModal(allGames) {
  const mods = listGameModules();
  if (mods.length === 0) return;

  let chosenModule = mods[0];
  let chosenCoverRef = pickRandomUnusedCoverRef(allGames);

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="stage-shell modal-dialog">
      <div class="stage-header" style="margin-bottom:16px;padding-bottom:12px;">
        <h3 style="font-family:var(--font-heading);font-size:1.4rem;">Tạo trò chơi mới</h3>
        <button class="icon-action-btn" id="crCancelBtn" type="button">Đóng</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:12px;">
          <div>
            <label for="crTitle" style="display:block;font-size:0.84rem;color:var(--text-muted);margin-bottom:5px;">Tên trò chơi</label>
            <input id="crTitle" type="text" class="editor-input" style="width:100%;" value="Trò chơi mới ${allGames.length + 1}" />
          </div>
          <div>
            <label for="crModule" style="display:block;font-size:0.84rem;color:var(--text-muted);margin-bottom:5px;">Loại module</label>
            <select id="crModule" class="editor-input" style="width:100%;">
              ${mods.map(m => `<option value="${m.type}">${m.label}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="crCoverMount"></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;padding-top:6px;">
          <button class="icon-action-btn" id="crCloseBtn2" type="button">Hủy</button>
          <button class="card-play-btn" id="crConfirmBtn" type="button" style="width:auto;padding:0 22px;height:38px;">${ICONS.check} <span>Tạo trò chơi</span></button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  renderCoverPicker(modal.querySelector('#crCoverMount'), {
    currentRef: chosenCoverRef,
    defaultRef: chosenModule.defaultCoverRef,
    existingGames: allGames,
    onSelect: (ref) => { chosenCoverRef = ref; }
  });

  const close = () => modal.remove();
  modal.querySelector('#crCancelBtn').onclick = close;
  modal.querySelector('#crCloseBtn2').onclick = close;
  modal.querySelector('#crModule').onchange = (e) => {
    chosenModule = getGameModule(e.target.value) || mods[0];
  };
  modal.querySelector('#crConfirmBtn').onclick = async () => {
    const title = modal.querySelector('#crTitle').value.trim() || `Trò chơi mới ${allGames.length + 1}`;
    const created = chosenModule.createDefaultInstance(allGames.length, chosenCoverRef, title);
    await saveGame(created);
    close();
    renderLibrary();
  };
}

// Backup & Restore Modal
btnBackupModal.onclick = () => {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="stage-shell modal-dialog" style="max-width:460px;">
      <h3 style="font-family:var(--font-heading);font-size:1.35rem;margin-bottom:8px;">Sao lưu &amp; Khôi phục dữ liệu</h3>
      <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:18px;">
        Dữ liệu trò chơi và thư viện ảnh cá nhân được lưu trong IndexedDB. Xuất file JSON để sao lưu hoặc chuyển sang máy tính khác.
      </p>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <button class="card-play-btn" id="doExportBtn" type="button">${ICONS.backup} <span>Tải xuống file sao lưu (.json)</span></button>
        <div style="padding:12px;border-radius:10px;border:1px solid var(--border-subtle);background:rgba(255,255,255,0.03);">
          <label style="display:block;font-size:0.84rem;color:var(--text-secondary);margin-bottom:8px;">Khôi phục từ file JSON:</label>
          <input id="doImportFile" type="file" accept=".json,application/json" style="width:100%;font-size:0.82rem;color:var(--text-secondary);" />
        </div>
        <button class="icon-action-btn" id="closeBackupBtn" type="button" style="justify-content:center;">Đóng</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector('#closeBackupBtn').onclick = () => modal.remove();
  modal.querySelector('#doExportBtn').onclick = async () => {
    const json = await exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lyn-game-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  modal.querySelector('#doImportFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const check = validateBackupPayload(text);
    if (!check.valid) {
      alert(check.error);
      return;
    }
    const coverCount = Array.isArray(check.payload.customCovers) ? check.payload.customCovers.length : 0;
    const ok = confirm(
      `Tìm thấy ${check.payload.games.length} trò chơi và ${coverCount} ảnh cá nhân hợp lệ.\n- Bấm OK để GỘP THÊM (giữ nguyên dữ liệu hiện có, tự đổi ID nếu trùng).\n- Bấm Cancel để hủy thao tác nhập.`
    );
    if (!ok) return;
    await importBackupPayload(check.payload, 'merge');
    modal.remove();
    renderLibrary();
  };
};

window.addEventListener('click', () => {
  if (openMenuId) {
    openMenuId = null;
    renderLibrary();
  }
});

brandHome.onclick = renderLibrary;
renderLibrary();
