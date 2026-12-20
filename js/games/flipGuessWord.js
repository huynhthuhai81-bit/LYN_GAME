import { ICONS } from '../core/icons.js';
import { soundEngine } from '../core/soundManager.js';
import {
  getAllGames,
  ensureFgwMigrated,
  getFgwMediaLibrary,
  getFgwCardBacks,
  saveFgwCardBack,
  getFgwActivities,
  saveFgwActivity,
  deleteFgwActivity,
  duplicateFgwActivity,
  saveMediaBlob,
  getMediaBlob
} from '../core/gameStore.js';
import { renderCoverPicker } from '../core/coverLibrary.js';
import { renderCardBackMarkup, renderTemplateSwitcherMini } from './flipCardArt.js';
import { computeBalancedBoardLayout, runFlipShuffleAnimation } from './fgwLayoutEngine.js';
import { openMediaLibraryView, normalizeVi } from './fgwMediaManager.js';
import { openCardBackLibraryView } from './fgwCardBackManager.js';

export function createStarterMediaItems() {
  return [
    { id: 'fgw-s1', mediaType: 'image', url: 'assets/covers/cover-01-chest.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Rương bí ẩn', fileName: 'ruong-bi-an.jpg' },
    { id: 'fgw-s2', mediaType: 'image', url: 'assets/covers/cover-02-wheel.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Vòng quay định mệnh', fileName: 'vong-quay-dinh-menh.jpg' },
    { id: 'fgw-s3', mediaType: 'image', url: 'assets/covers/cover-03-puzzle.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Mảnh ghép bí ẩn', fileName: 'manh-ghep-bi-an.jpg' },
    { id: 'fgw-s4', mediaType: 'image', url: 'assets/covers/cover-04-grimoire.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Cổ thư ma thuật', fileName: 'co-thu-ma-thuat.jpg' },
    { id: 'fgw-s5', mediaType: 'image', url: 'assets/covers/cover-05-arena.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Đấu trường kiếm', fileName: 'dau-truong-kiem.jpg' },
    { id: 'fgw-s6', mediaType: 'image', url: 'assets/covers/cover-06-hourglass.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Đồng hồ thời gian', fileName: 'dong-ho-thoi-gian.jpg' },
    { id: 'fgw-s7', mediaType: 'image', url: 'assets/covers/cover-07-cards.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Lá bài định mệnh', fileName: 'la-bai-dinh-menh.jpg' },
    { id: 'fgw-s8', mediaType: 'image', url: 'assets/covers/cover-08-portal.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Cánh cổng bí mật', fileName: 'canh-cong-bi-mat.jpg' },
    { id: 'fgw-s9', mediaType: 'image', url: 'assets/covers/cover-09-lotus.jpg', width: 1344, height: 756, orientation: 'landscape', answer: 'Hoa sen pha lê', fileName: 'hoa-sen-pha-le.jpg' }
  ];
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function bindThemeSwitchers(root) {
  const icons = { light: ICONS.themeSun, frozen: ICONS.themeSword, sand: ICONS.themeGourd };
  root.querySelectorAll('[data-fgw-theme]').forEach(btn => {
    const id = btn.dataset.fgwTheme;
    btn.innerHTML = icons[id];
    btn.onclick = () => {
      window.__lynApplyTheme?.(id);
      document.querySelectorAll('[data-fgw-theme]').forEach(b => {
        b.classList.toggle('active', b.dataset.fgwTheme === id);
      });
    };
  });
}

export const flipGuessWordModule = {
  type: 'flipGuessWord',
  label: 'Lật hình đoán từ',
  defaultCoverRef: { kind: 'builtin', id: 'cover-07-cards' },

  createDefaultInstance(order = 0, coverRef = null, title = 'LẬT HÌNH ĐOÁN TỪ') {
    return {
      id: `game-${Date.now()}`,
      moduleType: 'flipGuessWord',
      title,
      coverRef: coverRef || { kind: 'builtin', id: 'cover-07-cards' },
      favorite: false,
      order,
      config: { defaultCount: 7, countdownSeconds: 15, cardBackId: 'crimson' }
    };
  },

  /* =========================================================
     MAIN ENTRY: ACTIVITY HUB (4 AREAS) -> SETUP -> BOARD -> OVERLAY
     ========================================================= */
  renderPlay(container, game, onExit) {
    // Centralized Lifecycle Registry — zero leaks on exit
    const objectUrls = new Map();
    let activeTimerId = null;
    let activeOverlayEl = null;
    let activeResizeObs = null;

    async function resolveBlobUrl(blobId) {
      if (!blobId) return '';
      if (objectUrls.has(blobId)) return objectUrls.get(blobId);
      const blob = await getMediaBlob(blobId);
      if (blob) {
        const u = URL.createObjectURL(blob);
        objectUrls.set(blobId, u);
        return u;
      }
      return '';
    }

    async function resolveMediaUrl(item) {
      if (!item) return '';
      if (item.url) return item.url;
      return resolveBlobUrl(item.blobId);
    }

    function stopOverlay() {
      if (activeTimerId) {
        clearInterval(activeTimerId);
        activeTimerId = null;
      }
      if (activeOverlayEl) {
        activeOverlayEl.querySelectorAll('video').forEach(v => {
          v.pause();
          v.currentTime = 0;
        });
        activeOverlayEl.remove();
        activeOverlayEl = null;
      }
      const bv = container.querySelector('#fgwBoardViewport');
      if (bv) bv.classList.remove('is-blurred');
    }

    function stopResizeObserver() {
      if (activeResizeObs) {
        activeResizeObs.disconnect();
        activeResizeObs = null;
      }
    }

    function cleanupAll() {
      document.body.classList.remove('fgw-board-active');
      stopOverlay();
      stopResizeObserver();
      for (const u of objectUrls.values()) URL.revokeObjectURL(u);
      objectUrls.clear();
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    /* =======================================================
       SCREEN 1: ACTIVITY HUB (4 AREAS)
       ======================================================= */
    let hubSearch = '';
    let hubMenuId = null;

    async function renderHub() {
      document.body.classList.remove('fgw-board-active');
      stopOverlay();
      stopResizeObserver();
      await ensureFgwMigrated(game.mediaItems || createStarterMediaItems());

      const [activities, mediaLib, cardBacks] = await Promise.all([
        getFgwActivities(),
        getFgwMediaLibrary(),
        getFgwCardBacks()
      ]);

      const backMap = new Map(cardBacks.map(b => [b.id, b]));
      const backUrls = {};
      await Promise.all(cardBacks.map(async b => { backUrls[b.id] = await resolveBlobUrl(b.blobId); }));

      const normQ = normalizeVi(hubSearch);
      const filteredActs = activities.filter(a => !normQ || normalizeVi(a.name).includes(normQ));
      const activeTheme = window.__lynGetTheme?.() || 'frozen';

      container.innerHTML = `
        <section class="fgw-stage" id="fgwHubRoot">
          <div class="fgw-topbar">
            <div class="fgw-title-group">
              <button class="icon-action-btn" id="hubExitBtn" type="button">${ICONS.arrowLeft} <span>Trang chủ</span></button>
              <h2 class="fgw-title">${game.title}</h2>
            </div>
            <div class="fgw-actions">
              <div class="search-box" style="max-width:240px;">
                ${ICONS.search}
                <input id="hubSearchInput" class="search-input" type="search" placeholder="Tìm tên hoạt động..." value="${hubSearch.replace(/"/g, '&quot;')}" />
              </div>
              ${renderTemplateSwitcherMini(activeTheme)}
              <button class="icon-action-btn" id="hubMuteBtn" type="button" title="Bật/Tắt âm thanh">
                ${soundEngine.isMuted() ? ICONS.volumeOff : ICONS.volumeOn}
              </button>
            </div>
          </div>

          <!-- Compact Utility Strip: New Activity + Media Library + Card Back Library -->
          <div class="fgw-hub-actions-strip">
            <button class="fgw-hub-box fgw-hub-box-primary" id="hubNewActBtn" type="button">
              <div>
                <div class="fgw-hub-box-title">Tạo hoạt động mới</div>
                <div class="fgw-hub-box-sub">Thiết lập lượt chơi mới hoặc lưu tái sử dụng</div>
              </div>
              ${ICONS.plus}
            </button>

            <button class="fgw-hub-box" id="hubMediaLibBtn" type="button">
              <div>
                <div class="fgw-hub-box-title">Kho hình / video</div>
                <div class="fgw-hub-box-sub">${mediaLib.length} nội dung dùng chung</div>
              </div>
              ${ICONS.edit}
            </button>

            <button class="fgw-hub-box" id="hubCardBackLibBtn" type="button">
              <div>
                <div class="fgw-hub-box-title">Kho lá bài</div>
                <div class="fgw-hub-box-sub">${cardBacks.length} mẫu mặt sau</div>
              </div>
              ${ICONS.sparkles}
            </button>
          </div>

          <!-- Main Area: Saved Activities -->
          <div class="library-heading" style="margin-bottom:14px;">
            <h3 style="font-family:var(--font-heading);font-size:1.35rem;font-weight:700;">Hoạt động đã lưu</h3>
            <span class="library-count">${filteredActs.length} hoạt động</span>
          </div>

          ${filteredActs.length === 0 ? `
            <div class="fgw-empty-box">
              ${activities.length === 0
                ? 'Chưa có hoạt động nào được lưu. Bấm <strong>Tạo hoạt động mới</strong> ở trên để thiết lập và chơi ngay hoặc lưu lại sử dụng cho các lớp sau.'
                : `Không tìm thấy hoạt động nào khớp với "${hubSearch}".`}
            </div>
          ` : `
            <div class="fgw-activities-grid">
              ${filteredActs.map(act => {
                const cb = backMap.get(act.cardBackId) || cardBacks[0];
                return `
                  <article class="fgw-act-card">
                    <div class="fgw-act-cover">
                      ${renderCardBackMarkup(cb, backUrls[cb?.id])}
                      <div class="fgw-act-meta-badges">
                        <span class="fgw-lib-tag">${act.mediaIds?.length || act.count} câu</span>
                        <span class="fgw-lib-tag">${act.countdownSeconds}s</span>
                      </div>
                    </div>
                    <div class="fgw-act-body">
                      <div class="fgw-act-name">${act.name}</div>
                      <button class="card-play-btn" data-act-play="${act.id}" type="button">${ICONS.play} <span>Chơi ngay</span></button>
                      <div class="card-footer-actions">
                        <button class="icon-action-btn" data-act-edit="${act.id}" type="button" style="height:30px;padding:0 10px;font-size:0.8rem;">
                          ${ICONS.edit} <span>Chỉnh sửa</span>
                        </button>
                        <div class="menu-anchor">
                          <button class="card-icon-btn" data-act-menu="${act.id}" type="button" aria-label="Tùy chọn">${ICONS.more}</button>
                          ${hubMenuId === act.id ? `
                            <div class="card-dropdown">
                              <button class="dropdown-item" data-act-rename="${act.id}" type="button">${ICONS.edit} <span>Đổi tên</span></button>
                              <button class="dropdown-item" data-act-dup="${act.id}" type="button">${ICONS.copy} <span>Nhân bản</span></button>
                              <button class="dropdown-item danger" data-act-del="${act.id}" type="button">${ICONS.trash} <span>Xóa hoạt động</span></button>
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
        </section>
      `;

      bindThemeSwitchers(container);
      container.querySelector('#hubExitBtn').onclick = () => { cleanupAll(); onExit(); };
      container.querySelector('#hubMuteBtn').onclick = () => {
        soundEngine.setMuted(!soundEngine.isMuted());
        container.querySelector('#hubMuteBtn').innerHTML = soundEngine.isMuted() ? ICONS.volumeOff : ICONS.volumeOn;
      };
      container.querySelector('#hubSearchInput').oninput = (e) => { hubSearch = e.target.value; renderHub(); };
      container.querySelector('#hubNewActBtn').onclick = () => renderSetup(null);
      container.querySelector('#hubMediaLibBtn').onclick = () => openMediaLibraryView(container, { asOverlay: false, onClose: renderHub });
      container.querySelector('#hubCardBackLibBtn').onclick = () => openCardBackLibraryView(container, { asOverlay: false, onClose: renderHub });

      container.querySelectorAll('[data-act-play]').forEach(btn => {
        btn.onclick = () => {
          const act = activities.find(a => a.id === btn.dataset.actPlay);
          if (act) launchBoardFromActivity(act);
        };
      });

      container.querySelectorAll('[data-act-edit]').forEach(btn => {
        btn.onclick = () => {
          const act = activities.find(a => a.id === btn.dataset.actEdit);
          if (act) renderSetup(act);
        };
      });

      container.querySelectorAll('[data-act-menu]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          hubMenuId = hubMenuId === btn.dataset.actMenu ? null : btn.dataset.actMenu;
          renderHub();
        };
      });

      container.querySelectorAll('[data-act-rename]').forEach(btn => {
        btn.onclick = async () => {
          const act = activities.find(a => a.id === btn.dataset.actRename);
          if (!act) return;
          const nextName = prompt('Nhập tên mới cho hoạt động:', act.name);
          if (nextName && nextName.trim()) {
            act.name = nextName.trim();
            await saveFgwActivity(act);
          }
          hubMenuId = null;
          renderHub();
        };
      });

      container.querySelectorAll('[data-act-dup]').forEach(btn => {
        btn.onclick = async () => {
          hubMenuId = null;
          await duplicateFgwActivity(btn.dataset.actDup);
          renderHub();
        };
      });

      container.querySelectorAll('[data-act-del]').forEach(btn => {
        btn.onclick = async () => {
          const act = activities.find(a => a.id === btn.dataset.actDel);
          hubMenuId = null;
          if (act && confirm(`Xóa hoạt động "${act.name}"?\n(Hình/video và mẫu lá bài trong kho vẫn được giữ nguyên.)`)) {
            await deleteFgwActivity(act.id);
            renderHub();
          }
        };
      });
    }

    /* =======================================================
       SCREEN 2: ACTIVITY SETUP (Default 0/N, 5s–30s, Scoped Random)
       ======================================================= */
    async function renderSetup(editingActivity = null) {
      document.body.classList.remove('fgw-board-active');
      stopOverlay();
      stopResizeObserver();

      const isEdit = Boolean(editingActivity);
      const draftKey = isEdit ? `lyn_fgw_draft_${editingActivity.id}` : 'lyn_fgw_draft_new';
      let savedDraft = null;
      try {
        const rawDraft = localStorage.getItem(draftKey);
        if (rawDraft) savedDraft = JSON.parse(rawDraft);
      } catch {}

      let actName = savedDraft?.name ?? editingActivity?.name ?? '';
      let targetCount = savedDraft?.count ?? editingActivity?.count ?? (Number(localStorage.getItem('lyn_fgw_last_count')) || 7);
      let countdownSec = savedDraft?.countdownSeconds ?? editingActivity?.countdownSeconds ?? (Number(localStorage.getItem('lyn_fgw_last_sec')) || 15);
      let cardBackId = savedDraft?.cardBackId ?? editingActivity?.cardBackId ?? (localStorage.getItem('lyn_fgw_last_back') || 'crimson');
      // New activity defaults to 0/N unless silently recovering an unfinished draft after accidental reload
      let selectedIds = new Set(
        savedDraft?.mediaIds ? savedDraft.mediaIds : (isEdit ? (editingActivity.mediaIds || []) : [])
      );
      let searchQ = '';
      let mediaFilter = 'all';
      let isDirty = Boolean(savedDraft);
      let setupNotice = '';

      function persistSilentDraft() {
        try {
          localStorage.setItem(draftKey, JSON.stringify({
            name: actName,
            count: targetCount,
            countdownSeconds: countdownSec,
            cardBackId,
            mediaIds: Array.from(selectedIds),
            savedAt: Date.now()
          }));
        } catch {}
      }

      function clearSilentDraft() {
        localStorage.removeItem(draftKey);
      }

      async function drawSetup() {
        const [mediaLib, cardBacks] = await Promise.all([getFgwMediaLibrary(), getFgwCardBacks()]);
        // Remove any deleted IDs from selection silently only if item no longer exists in DB
        const validIdSet = new Set(mediaLib.map(m => m.id));
        for (const id of Array.from(selectedIds)) {
          if (!validIdSet.has(id)) selectedIds.delete(id);
        }

        const currentBack = cardBacks.find(b => b.id === cardBackId) || cardBacks[0];
        if (currentBack) cardBackId = currentBack.id;
        const backBlobUrl = await resolveBlobUrl(currentBack?.blobId);

        const normQ = normalizeVi(searchQ);
        const filtered = mediaLib.filter(it => {
          if (mediaFilter !== 'all' && it.mediaType !== mediaFilter) return false;
          if (!normQ) return true;
          return normalizeVi(it.answer).includes(normQ) || normalizeVi(it.fileName || '').includes(normQ);
        });

        const thumbUrls = {};
        await Promise.all(filtered.map(async it => { thumbUrls[it.id] = await resolveMediaUrl(it); }));

        const selectedItems = mediaLib.filter(m => selectedIds.has(m.id));
        const hasMissingAns = selectedItems.some(m => !String(m.answer || '').trim());
        const overSelected = selectedIds.size > targetCount;
        const validConfig = targetCount > 0 && countdownSec > 0 && currentBack && selectedIds.size === targetCount && !hasMissingAns;
        const activeTheme = window.__lynGetTheme?.() || 'frozen';

        container.innerHTML = `
          <section class="fgw-stage">
            <div class="fgw-topbar">
              <div class="fgw-title-group">
                <button class="icon-action-btn" id="stBackBtn" type="button">${ICONS.arrowLeft} <span>Quay lại</span></button>
                <h2 class="fgw-title">${isEdit ? `Chỉnh sửa: ${actName}` : 'Tạo hoạt động mới'}</h2>
              </div>
              <div class="fgw-actions">
                ${renderTemplateSwitcherMini(activeTheme)}
                <button class="icon-action-btn" id="stSaveActBtn" type="button" ${validConfig ? '' : 'disabled'} style="${validConfig ? '' : 'opacity:0.45;cursor:not-allowed;'}">
                  ${ICONS.check} <span>Lưu hoạt động</span>
                </button>
                <button class="card-play-btn" id="stGoBoardBtn" type="button" ${validConfig ? '' : 'disabled'} style="width:auto;padding:0 20px;height:36px;${validConfig ? '' : 'opacity:0.45;cursor:not-allowed;'}">
                  ${ICONS.play} <span>Vào bàn chơi (${selectedIds.size}/${targetCount})</span>
                </button>
              </div>
            </div>

            ${setupNotice ? `<div class="fgw-notice">${setupNotice}</div>` : ''}
            ${overSelected ? `<div class="fgw-warn">Bạn đang chọn ${selectedIds.size} mục, nhiều hơn số câu (${targetCount}). Vui lòng bỏ bớt ${selectedIds.size - targetCount} mục.</div>` : ''}
            ${hasMissingAns ? `<div class="fgw-warn">Một số nội dung bạn đã chọn chưa có đáp án. Hãy mở Kho hình/video để nhập đáp án trước khi chơi.</div>` : ''}

            <div class="fgw-setup-bar">
              ${isEdit ? `
                <div class="fgw-field">
                  <label for="stActName">Tên hoạt động</label>
                  <input id="stActName" type="text" class="editor-input" style="width:100%;" value="${actName.replace(/"/g, '&quot;')}" />
                </div>
              ` : ''}

              <div class="fgw-field">
                <label for="stCount">Số lượng câu cần đoán</label>
                <input id="stCount" type="number" min="1" max="${Math.max(1, mediaLib.length)}" value="${targetCount}" class="editor-input" style="width:100%;" />
              </div>

              <div class="fgw-field">
                <label for="stSec">Thời gian đếm ngược mặc định (giây)</label>
                <input id="stSec" type="number" min="1" max="300" value="${countdownSec}" class="editor-input" style="width:100%;" />
                <div class="fgw-quick-pills">
                  ${[5, 10, 15, 20, 30].map(s => `<button type="button" class="fgw-pill-btn ${countdownSec === s ? 'active' : ''}" data-st-sec="${s}">${s}s</button>`).join('')}
                </div>
              </div>

              <div class="fgw-field">
                <label>Mặt sau lá bài: <strong>${currentBack?.name || ''}</strong></label>
                <div style="display:flex;align-items:center;gap:10px;">
                  <div style="width:42px;height:56px;border-radius:6px;overflow:hidden;border:1px solid var(--game-border-strong);flex-shrink:0;">
                    ${renderCardBackMarkup(currentBack, backBlobUrl)}
                  </div>
                  <div style="display:flex;flex-direction:column;gap:6px;flex:1;">
                    <button class="fgw-pill-btn" id="stPickBackBtn" type="button" style="height:28px;">Chọn từ Kho lá bài</button>
                    <label class="fgw-pill-btn" style="height:28px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;">
                      Tải hình trực tiếp
                      <input id="stUploadBackInput" type="file" accept="image/*" style="display:none;" />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div class="fgw-picker-toolbar">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1 1 280px;">
                <div class="search-box" style="max-width:270px;">
                  ${ICONS.search}
                  <input id="stSearch" class="search-input" type="search" placeholder="Tìm theo tên hoặc từ khóa đáp án..." value="${searchQ.replace(/"/g, '&quot;')}" />
                </div>
                <select id="stFilter" class="sort-select">
                  <option value="all" ${mediaFilter === 'all' ? 'selected' : ''}>Tất cả (${mediaLib.length})</option>
                  <option value="image" ${mediaFilter === 'image' ? 'selected' : ''}>Ảnh</option>
                  <option value="video" ${mediaFilter === 'video' ? 'selected' : ''}>Video</option>
                </select>
                <button class="icon-action-btn" id="stOpenMediaLib" type="button" style="height:36px;">Kho hình/video</button>
              </div>

              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="fgw-progress-pill">Đã chọn: ${selectedIds.size} / ${targetCount}</span>
                <button class="icon-action-btn" id="stRandBtn" type="button">${ICONS.shuffle} <span>Chọn ngẫu nhiên</span></button>
                <button class="icon-action-btn" id="stFillBtn" type="button">Bổ sung ngẫu nhiên</button>
                <button class="icon-action-btn" id="stClearBtn" type="button">Bỏ chọn</button>
              </div>
            </div>

            ${filtered.length === 0 ? `
              <div class="fgw-empty-box">Không tìm thấy nội dung phù hợp. Bạn có thể bấm <strong>Kho hình/video</strong> để tải thêm ảnh/video mà không mất thiết lập hiện tại.</div>
            ` : `
              <div class="fgw-library-grid">
                ${filtered.map(it => {
                  const isSel = selectedIds.has(it.id);
                  const src = thumbUrls[it.id] || '';
                  const ori = it.orientation === 'portrait' ? 'Dọc' : it.orientation === 'square' ? 'Vuông' : 'Ngang';
                  return `
                    <button type="button" class="fgw-lib-card ${isSel ? 'selected' : ''}" data-st-toggle="${it.id}">
                      <div class="fgw-lib-thumb">
                        ${it.mediaType === 'video'
                          ? `<video src="${src}" muted playsinline preload="metadata"></video>`
                          : `<img src="${src}" alt="${it.answer}" loading="lazy" />`}
                        <span class="fgw-lib-tag">${it.mediaType === 'video' ? 'Video' : 'Ảnh'} · ${ori}</span>
                        <span class="fgw-lib-check">${isSel ? '✓' : ''}</span>
                      </div>
                      <div class="fgw-lib-meta" title="${it.answer}">${it.answer || '(Chưa có đáp án)'}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            `}
          </section>
        `;

        bindThemeSwitchers(container);

        container.querySelector('#stBackBtn').onclick = () => {
          clearSilentDraft();
          renderHub();
        };

        const nameInp = container.querySelector('#stActName');
        if (nameInp) nameInp.oninput = (e) => { actName = e.target.value; isDirty = true; persistSilentDraft(); };

        container.querySelector('#stCount').onchange = (e) => {
          const val = Math.max(1, parseInt(e.target.value, 10) || 1);
          targetCount = val;
          localStorage.setItem('lyn_fgw_last_count', String(targetCount));
          isDirty = true;
          persistSilentDraft();
          setupNotice = '';
          drawSetup();
        };

        container.querySelector('#stSec').onchange = (e) => {
          const val = Math.max(1, Math.min(300, parseInt(e.target.value, 10) || 15));
          countdownSec = val;
          localStorage.setItem('lyn_fgw_last_sec', String(countdownSec));
          isDirty = true;
          persistSilentDraft();
          drawSetup();
        };

        container.querySelectorAll('[data-st-sec]').forEach(btn => {
          btn.onclick = () => {
            countdownSec = Number(btn.dataset.stSec);
            localStorage.setItem('lyn_fgw_last_sec', String(countdownSec));
            isDirty = true;
            persistSilentDraft();
            drawSetup();
          };
        });

        // Way 1: Pick from Card Back Library (preserves 100% setup state)
        container.querySelector('#stPickBackBtn').onclick = () => {
          openCardBackLibraryView(container, {
            asOverlay: true,
            selectMode: true,
            selectedId: cardBackId,
            onSelect: (pickedId) => {
              cardBackId = pickedId;
              localStorage.setItem('lyn_fgw_last_back', cardBackId);
              isDirty = true;
              persistSilentDraft();
              drawSetup();
            }
          });
        };

        // Way 2: Direct Upload Card Back (saves to Card Back Library + applies immediately)
        container.querySelector('#stUploadBackInput').onchange = async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const defaultTitle = file.name.replace(/\.[^/.]+$/, '').trim() || 'Mẫu lá bài mới';
          const customName = prompt('Đặt tên cho mẫu mặt sau lá bài mới:', defaultTitle);
          if (customName === null) return;
          const blobId = await saveMediaBlob(file, file.name);
          const saved = await saveFgwCardBack({
            id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: customName.trim() || defaultTitle,
            isBuiltin: false,
            blobId,
            focusX: 50,
            focusY: 50,
            createdAt: Date.now()
          });
          cardBackId = saved.id;
          localStorage.setItem('lyn_fgw_last_back', cardBackId);
          isDirty = true;
          setupNotice = `Đã lưu mẫu "${saved.name}" vào Kho lá bài và áp dụng cho hoạt động này.`;
          drawSetup();
        };

        // Open Shared Media Library as Overlay without losing setup state!
        container.querySelector('#stOpenMediaLib').onclick = () => {
          openMediaLibraryView(container, {
            asOverlay: true,
            onClose: () => drawSetup()
          });
        };

        container.querySelector('#stSearch').oninput = (e) => { searchQ = e.target.value; drawSetup(); };
        container.querySelector('#stFilter').onchange = (e) => { mediaFilter = e.target.value; drawSetup(); };

        container.querySelector('#stClearBtn').onclick = () => {
          selectedIds.clear();
          isDirty = true;
          persistSilentDraft();
          setupNotice = '';
          drawSetup();
        };

        // Scoped Random Selection (Strictly within current search/filter!)
        container.querySelector('#stRandBtn').onclick = () => {
          const eligible = filtered.filter(m => String(m.answer || '').trim());
          if (eligible.length < targetCount) {
            setupNotice = `Phạm vi tìm kiếm/lọc hiện tại chỉ có ${eligible.length} mục hợp lệ (cần ${targetCount}). Hãy nới bộ lọc hoặc chọn thủ công thêm.`;
            drawSetup();
            return;
          }
          selectedIds = new Set(shuffleArray(eligible).slice(0, targetCount).map(m => m.id));
          isDirty = true;
          persistSilentDraft();
          setupNotice = '';
          drawSetup();
        };

        container.querySelector('#stFillBtn').onclick = () => {
          const missing = targetCount - selectedIds.size;
          if (missing <= 0) return;
          const eligible = filtered.filter(m => !selectedIds.has(m.id) && String(m.answer || '').trim());
          if (eligible.length < missing) {
            setupNotice = `Phạm vi hiện tại chỉ còn ${eligible.length} mục chưa chọn (cần thêm ${missing}). Hãy xóa bớt bộ lọc để bổ sung đủ.`;
            drawSetup();
            return;
          }
          shuffleArray(eligible).slice(0, missing).forEach(m => selectedIds.add(m.id));
          isDirty = true;
          persistSilentDraft();
          setupNotice = '';
          drawSetup();
        };

        container.querySelectorAll('[data-st-toggle]').forEach(btn => {
          btn.onclick = () => {
            const id = btn.dataset.stToggle;
            if (selectedIds.has(id)) selectedIds.delete(id);
            else {
              if (selectedIds.size >= targetCount) return;
              selectedIds.add(id);
            }
            isDirty = true;
            persistSilentDraft();
            setupNotice = '';
            drawSetup();
          };
        });

        // Save Activity Modal (New / Update / Save As New)
        container.querySelector('#stSaveActBtn').onclick = () => {
          if (!validConfig) return;
          const sm = document.createElement('div');
          sm.className = 'fgw-overlay';
          sm.innerHTML = `
            <div class="fgw-modal" style="max-width:460px;">
              <h3 style="font-family:var(--font-heading);font-size:1.35rem;">${isEdit ? 'Lưu thay đổi hoạt động' : 'Lưu hoạt động mới'}</h3>
              <label style="font-size:0.84rem;color:var(--game-text-muted);">Tên hoạt động</label>
              <input id="smName" type="text" class="editor-input" style="width:100%;" value="${(actName || 'Hoạt động mới').replace(/"/g, '&quot;')}" placeholder="VD: Khởi động – Kỹ năng giao tiếp" />
              <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:8px;">
                <button class="icon-action-btn" id="smCancel" type="button">Hủy</button>
                ${isEdit ? `<button class="icon-action-btn" id="smSaveAsNew" type="button">Lưu thành hoạt động mới</button>` : ''}
                <button class="card-play-btn" id="smConfirm" type="button" style="width:auto;padding:0 18px;height:36px;">${isEdit ? 'Lưu cập nhật' : 'Lưu hoạt động'}</button>
              </div>
            </div>
          `;
          document.body.appendChild(sm);

          async function commitSave(asNew) {
            const finalName = sm.querySelector('#smName').value.trim() || 'Hoạt động chưa đặt tên';
            const payload = {
              id: (!asNew && isEdit) ? editingActivity.id : `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: finalName,
              count: targetCount,
              mediaIds: Array.from(selectedIds),
              countdownSeconds: countdownSec,
              cardBackId,
              createdAt: (!asNew && isEdit) ? editingActivity.createdAt : Date.now()
            };
            const saved = await saveFgwActivity(payload);
            clearSilentDraft();
            editingActivity = saved;
            actName = saved.name;
            isDirty = false;
            sm.remove();
            setupNotice = `Đã lưu hoạt động "${saved.name}". Bạn có thể bấm "Vào bàn chơi" ngay hoặc quay lại danh sách.`;
            drawSetup();
          }

          sm.querySelector('#smCancel').onclick = () => sm.remove();
          sm.querySelector('#smConfirm').onclick = () => commitSave(false);
          const asNewBtn = sm.querySelector('#smSaveAsNew');
          if (asNewBtn) asNewBtn.onclick = () => commitSave(true);
        };

        // Enter Play Board directly (saving is optional)
        container.querySelector('#stGoBoardBtn').onclick = () => {
          if (!validConfig) return;
          clearSilentDraft();
          launchBoardFromActivity({
            id: editingActivity?.id || null,
            name: actName || 'Lượt chơi nhanh',
            count: targetCount,
            mediaIds: Array.from(selectedIds),
            countdownSeconds: countdownSec,
            cardBackId
          });
        };
      }

      drawSetup();
    }

    /* =======================================================
       SCREEN 3: BALANCED PLAY BOARD + FLIP SHUFFLE + 80/20 OVERLAY
       ======================================================= */
    async function launchBoardFromActivity(activity) {
      stopOverlay();
      stopResizeObserver();
      document.body.classList.add('fgw-board-active');

      const [mediaLib, cardBacks] = await Promise.all([getFgwMediaLibrary(), getFgwCardBacks()]);
      const mediaMap = new Map(mediaLib.map(m => [m.id, m]));
      const chosenItems = (activity.mediaIds || []).map(id => mediaMap.get(id)).filter(Boolean);
      if (chosenItems.length === 0) {
        alert('Hoạt động này không còn nội dung hợp lệ trong kho. Hãy mở Chỉnh sửa để chọn lại nội dung.');
        renderHub();
        return;
      }

      const cardBackObj = cardBacks.find(b => b.id === activity.cardBackId) || cardBacks[0];
      const cardBackUrl = await resolveBlobUrl(cardBackObj?.blobId);

      // Fresh run every time: auto-shuffle secretly, pre-start locked!
      let boardCards = shuffleArray(chosenItems).map((item, idx) => ({
        slotNum: idx + 1,
        item,
        completed: false
      }));
      let isStarted = false;
      let isShuffling = false;
      let currentPage = 0;
      let victoryPlayed = false;

      function renderBoardShell() {
        const doneCount = boardCards.filter(c => c.completed).length;
        const total = boardCards.length;
        const allDone = total > 0 && doneCount === total;
        const activeTheme = window.__lynGetTheme?.() || 'frozen';

        if (allDone && !victoryPlayed) {
          victoryPlayed = true;
          soundEngine.victory();
        }

        container.innerHTML = `
          <section class="fgw-stage" id="fgwBoardStage">
            <div class="fgw-topbar">
              <div class="fgw-title-group">
                <button class="icon-action-btn" id="bdBackHubBtn" type="button">${ICONS.arrowLeft} <span>Hoạt động</span></button>
                <h2 class="fgw-title">${activity.name}</h2>
                <span class="fgw-progress-pill">${isStarted ? `Hoàn thành: ${doneCount} / ${total}` : 'Sẵn sàng · Chưa bắt đầu'}</span>
              </div>

              <div class="fgw-actions">
                ${!isStarted ? `
                  <button class="icon-action-btn" id="bdShuffleBtn" type="button" ${isShuffling ? 'disabled' : ''}>${ICONS.shuffle} <span>Xáo bài</span></button>
                  <button class="card-play-btn" id="bdStartBtn" type="button" ${isShuffling ? 'disabled' : ''} style="width:auto;padding:0 20px;height:36px;">${ICONS.play} <span>Bắt đầu</span></button>
                ` : `
                  <button class="icon-action-btn" id="bdReplayBtn" type="button">${ICONS.reset} <span>Chơi lại</span></button>
                `}
                ${renderTemplateSwitcherMini(activeTheme)}
                <button class="icon-action-btn" id="bdMuteBtn" type="button" title="Bật/Tắt âm thanh">
                  ${soundEngine.isMuted() ? ICONS.volumeOff : ICONS.volumeOn}
                </button>
                <button class="icon-action-btn" id="bdFsBtn" type="button" title="Toàn màn hình">
                  ${ICONS.fullscreen}
                </button>
              </div>
            </div>

            <div class="fgw-board-viewport" id="fgwBoardViewport">
              <div class="fgw-rows-stack" id="fgwRowsStack"></div>
              <div id="fgwPagerWrap"></div>
              ${allDone ? `
                <div class="fgw-victory-bar">
                  <div style="font-family:var(--font-heading);font-size:1.35rem;font-weight:700;">
                    Hoàn thành toàn bộ ${total} lá bài!
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button class="card-play-btn" id="vicReplay" type="button" style="width:auto;padding:0 16px;height:34px;">${ICONS.reset} <span>Chơi lại</span></button>
                    ${activity.id ? `<button class="icon-action-btn" id="vicEdit" type="button">Chỉnh sửa hoạt động</button>` : ''}
                    <button class="icon-action-btn" id="vicHub" type="button">Chọn hoạt động khác</button>
                    <button class="icon-action-btn" id="vicNew" type="button">Tạo hoạt động mới</button>
                  </div>
                </div>
              ` : ''}
            </div>
          </section>
        `;

        bindThemeSwitchers(container);
        const stageEl = container.querySelector('#fgwBoardStage');
        const viewportEl = container.querySelector('#fgwBoardViewport');

        container.querySelector('#bdBackHubBtn').onclick = () => {
          if (isStarted && !allDone && doneCount > 0 && !confirm('Lượt chơi chưa hoàn thành. Bạn chắc chắn muốn quay về quản lý hoạt động?')) return;
          renderHub();
        };

        container.querySelector('#bdMuteBtn').onclick = () => {
          soundEngine.setMuted(!soundEngine.isMuted());
          container.querySelector('#bdMuteBtn').innerHTML = soundEngine.isMuted() ? ICONS.volumeOff : ICONS.volumeOn;
        };

        container.querySelector('#bdFsBtn').onclick = () => {
          if (!document.fullscreenElement) stageEl.requestFullscreen?.().catch(() => {});
          else document.exitFullscreen?.().catch(() => {});
        };

        const doReplay = () => {
          if (isStarted && !allDone && doneCount > 0 && !confirm('Đặt lại lượt chơi hiện tại và xáo trộn lại lá bài?')) return;
          soundEngine.shuffle();
          boardCards = shuffleArray(boardCards.map(c => c.item)).map((item, idx) => ({
            slotNum: idx + 1,
            item,
            completed: false
          }));
          isStarted = false;
          currentPage = 0;
          victoryPlayed = false;
          renderBoardShell();
        };

        const replayBtn = container.querySelector('#bdReplayBtn');
        if (replayBtn) replayBtn.onclick = doReplay;
        const vicReplay = container.querySelector('#vicReplay');
        if (vicReplay) vicReplay.onclick = doReplay;
        const vicEdit = container.querySelector('#vicEdit');
        if (vicEdit) vicEdit.onclick = () => renderSetup(activity);
        const vicHub = container.querySelector('#vicHub');
        if (vicHub) vicHub.onclick = () => renderHub();
        const vicNew = container.querySelector('#vicNew');
        if (vicNew) vicNew.onclick = () => renderSetup(null);

        const startBtn = container.querySelector('#bdStartBtn');
        if (startBtn) {
          startBtn.onclick = () => {
            if (isShuffling) return;
            soundEngine.flip();
            isStarted = true;
            renderBoardShell();
          };
        }

        function drawBalancedCards() {
          const stackEl = container.querySelector('#fgwRowsStack');
          const pagerEl = container.querySelector('#fgwPagerWrap');
          if (!stackEl || !viewportEl) return;

          const rect = viewportEl.getBoundingClientRect();
          if (rect.width < 50 || rect.height < 50) return;

          const availW = Math.max(240, Math.floor(rect.width - 12));
          const availH = Math.max(180, Math.floor(rect.height - (allDone ? 76 : 12)));
          const layout = computeBalancedBoardLayout(boardCards.length, availW, availH);

          if (currentPage >= layout.totalPages) currentPage = layout.totalPages - 1;
          const startIdx = currentPage * layout.perPage;
          const pageCards = boardCards.slice(startIdx, startIdx + layout.perPage);

          // Recompute row distribution for exact number of cards on this page
          const pageLayout = layout.totalPages > 1
            ? computeBalancedBoardLayout(pageCards.length, availW, availH - 44)
            : layout;

          stackEl.style.setProperty('--board-gap', `${pageLayout.gap}px`);
          stackEl.style.setProperty('--card-w', `${pageLayout.cardW}px`);
          stackEl.style.setProperty('--card-h', `${pageLayout.cardH}px`);
          stackEl.style.setProperty('--card-ans-size', `${pageLayout.fontPx}px`);

          const backMarkup = renderCardBackMarkup(cardBackObj, cardBackUrl);
          let cursor = 0;
          stackEl.innerHTML = pageLayout.rowCounts.map(countInRow => {
            const slice = pageCards.slice(cursor, cursor + countInRow);
            cursor += countInRow;
            return `
              <div class="fgw-row">
                ${slice.map(card => `
                  <button type="button" class="fgw-card ${card.completed ? 'is-completed' : ''} ${!isStarted ? 'is-locked-prestart' : ''}" data-slot-num="${card.slotNum}" data-item-key="${card.item.id}" aria-label="Lá bài số ${card.slotNum}">
                    <div class="fgw-card-inner">
                      <div class="fgw-face fgw-face-back">
                        <span class="fgw-card-num">${card.slotNum}</span>
                        ${backMarkup}
                      </div>
                      <div class="fgw-face fgw-face-front">
                        <span class="fgw-card-num">${card.slotNum}</span>
                        <div class="fgw-completed-text">${card.completed ? (card.item.answer || '') : ''}</div>
                      </div>
                    </div>
                  </button>
                `).join('')}
              </div>
            `;
          }).join('');

          if (layout.totalPages > 1) {
            pagerEl.innerHTML = `
              <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
                <button class="icon-action-btn" id="pgPrev" type="button" ${currentPage === 0 ? 'disabled' : ''}>‹ Trang trước</button>
                <span class="fgw-progress-pill">Trang ${currentPage + 1} / ${layout.totalPages}</span>
                <button class="icon-action-btn" id="pgNext" type="button" ${currentPage >= layout.totalPages - 1 ? 'disabled' : ''}>Trang sau ›</button>
              </div>
            `;
            pagerEl.querySelector('#pgPrev').onclick = () => { if (currentPage > 0) { currentPage--; drawBalancedCards(); } };
            pagerEl.querySelector('#pgNext').onclick = () => { if (currentPage < layout.totalPages - 1) { currentPage++; drawBalancedCards(); } };
          } else {
            pagerEl.innerHTML = '';
          }

          stackEl.querySelectorAll('.fgw-card').forEach(btn => {
            btn.onclick = () => {
              // Strictly block opening before clicking "Bắt đầu"!
              if (!isStarted || isShuffling) return;
              const slotNum = Number(btn.dataset.slotNum);
              openRevealOverlay(slotNum - 1);
            };
          });
        }

        const shuffleBtn = container.querySelector('#bdShuffleBtn');
        if (shuffleBtn) {
          shuffleBtn.onclick = async () => {
            if (isShuffling || isStarted) return;
            isShuffling = true;
            shuffleBtn.disabled = true;
            if (startBtn) startBtn.disabled = true;

            const stackEl = container.querySelector('#fgwRowsStack');
            await runFlipShuffleAnimation(
              stackEl,
              boardCards,
              () => {
                const items = shuffleArray(boardCards.map(c => c.item));
                boardCards = items.map((item, idx) => ({ slotNum: idx + 1, item, completed: false }));
                drawBalancedCards();
              },
              () => soundEngine.shuffle()
            );

            isShuffling = false;
            shuffleBtn.disabled = false;
            if (startBtn) startBtn.disabled = false;
          };
        }

        stopResizeObserver();
        activeResizeObs = new ResizeObserver(() => {
          if (!isShuffling) drawBalancedCards();
        });
        activeResizeObs.observe(viewportEl);
        requestAnimationFrame(() => drawBalancedCards());
      }

      /* ---------- REVEAL OVERLAY (80% Media / 20% Controls + Bottom Answer Band) ---------- */
      async function openRevealOverlay(cardIdx) {
        stopOverlay();
        const card = boardCards[cardIdx];
        if (!card) return;
        soundEngine.flip();

        const viewportEl = container.querySelector('#fgwBoardViewport');
        if (viewportEl) viewportEl.classList.add('is-blurred');

        const mediaUrl = await resolveMediaUrl(card.item);
        let cardSec = activity.countdownSeconds || 15;
        let remaining = cardSec;
        let running = false;
        let answerShown = card.completed;
        let userPausedVideo = false;
        let autoLoopAllowed = !card.completed;
        const activeTheme = window.__lynGetTheme?.() || 'frozen';

        const R = 51;
        const C = 2 * Math.PI * R;
        const isLongAnswer = String(card.item.answer || '').length > 36;

        const overlay = document.createElement('div');
        overlay.className = 'fgw-overlay';
        overlay.innerHTML = `
          <div class="fgw-modal fgw-reveal-modal" role="dialog" aria-modal="true" aria-label="Lá bài số ${card.slotNum}">
            <div class="fgw-reveal-top">
              <span class="fgw-progress-pill">Lá bài số ${card.slotNum}</span>
              <div style="display:flex;align-items:center;gap:8px;">
                ${renderTemplateSwitcherMini(activeTheme)}
                <button class="icon-action-btn" id="ovMuteBtn" type="button" style="height:32px;padding:0 10px;" title="Bật/Tắt âm thanh">
                  ${soundEngine.isMuted() ? ICONS.volumeOff : ICONS.volumeOn}
                </button>
                <button class="fgw-modal-close" id="ovCloseX" type="button" title="Đóng về bàn chơi" aria-label="Đóng">×</button>
              </div>
            </div>

            <div class="fgw-reveal-main">
              <div class="fgw-media-stage">
                ${card.item.mediaType === 'video'
                  ? `<video id="ovVideo" src="${mediaUrl}" controls playsinline></video>`
                  : `<img src="${mediaUrl}" alt="Hình ảnh cần đoán" />`}
              </div>

              <!-- Compact 20% Control Rail (NO 5s-30s pills, 2x Larger Energy Ring Timer!) -->
              <div class="fgw-control-rail">
                <div class="fgw-timer-ring-wrap">
                  <div class="fgw-timer-ring">
                    <svg viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="${R}" fill="none" stroke="var(--game-timer-track)" stroke-width="8"/>
                      <circle id="ovRingProg" cx="60" cy="60" r="${R}" fill="none" stroke="var(--game-timer-ok)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0"/>
                    </svg>
                    <span class="fgw-timer-num" id="ovTimerNum">${remaining}</span>
                  </div>

                  <div class="fgw-sec-row">
                    <input id="ovSecInput" type="number" min="1" max="300" value="${cardSec}" class="editor-input" style="width:68px;height:32px;padding:0 6px;text-align:center;" aria-label="Số giây đếm ngược" />
                    <span style="font-size:0.8rem;color:var(--game-text-muted);">giây</span>
                  </div>
                </div>

                <button class="card-play-btn" id="ovCountBtn" type="button" style="height:38px;font-size:0.88rem;">
                  ${ICONS.play} <span>Đếm ngược</span>
                </button>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <button class="icon-action-btn" id="ovPauseBtn" type="button" title="Tạm dừng / Tiếp tục" aria-label="Tạm dừng hoặc Tiếp tục" style="height:34px;">
                    ${ICONS.pause}
                  </button>
                  <button class="icon-action-btn" id="ovResetBtn" type="button" title="Đặt lại đồng hồ" aria-label="Đặt lại đồng hồ" style="height:34px;">
                    ${ICONS.reset}
                  </button>
                </div>

                <div class="fgw-rail-divider"></div>

                <button class="card-play-btn" id="ovAnswerBtn" type="button" style="height:40px;">
                  ${ICONS.sparkles} <span>Đáp án</span>
                </button>

                <button class="icon-action-btn" id="ovNextBtn" type="button" style="height:38px;">
                  <span>Tiếp theo</span>
                </button>
              </div>
            </div>

            <!-- Full-Width Reserved Bottom Answer Band (+50% Larger Text, Zero Media Shift!) -->
            <div class="fgw-answer-band ${answerShown ? 'is-shown' : ''}" id="ovAnswerBand">
              ${answerShown ? `<span class="fgw-answer-reveal-text ${isLongAnswer ? 'is-long' : ''}">${card.item.answer || ''}</span>` : ''}
            </div>
          </div>
        `;

        const mountTarget = document.fullscreenElement || document.body;
        mountTarget.appendChild(overlay);
        activeOverlayEl = overlay;

        bindThemeSwitchers(overlay);

        // Video Auto-Loop while countdown is running (strictly respects user Pause, stops on timeout/answer/close)
        const videoEl = overlay.querySelector('#ovVideo');
        if (videoEl) {
          videoEl.addEventListener('pause', () => {
            if (!videoEl.ended) userPausedVideo = true;
          });
          videoEl.addEventListener('play', () => {
            userPausedVideo = false;
          });
          videoEl.addEventListener('ended', () => {
            if (autoLoopAllowed && running && remaining > 0 && !answerShown && !userPausedVideo) {
              videoEl.currentTime = 0;
              videoEl.play().catch(() => {});
            }
          });
        }

        const ringEl = overlay.querySelector('#ovRingProg');
        const numEl = overlay.querySelector('#ovTimerNum');
        const secInput = overlay.querySelector('#ovSecInput');
        const countBtn = overlay.querySelector('#ovCountBtn');
        const pauseBtn = overlay.querySelector('#ovPauseBtn');

        function renderTimerRing() {
          numEl.textContent = remaining;
          const ratio = cardSec > 0 ? remaining / cardSec : 0;
          ringEl.setAttribute('stroke-dashoffset', (C * (1 - ratio)).toFixed(1));
          if (ratio <= 0.25) ringEl.setAttribute('stroke', 'var(--game-timer-danger)');
          else if (ratio <= 0.5) ringEl.setAttribute('stroke', 'var(--game-timer-warn)');
          else ringEl.setAttribute('stroke', 'var(--game-timer-ok)');
        }

        function stopTimer() {
          running = false;
          if (activeTimerId) {
            clearInterval(activeTimerId);
            activeTimerId = null;
          }
          pauseBtn.innerHTML = ICONS.pause;
        }

        function startTimer() {
          if (running) return;
          if (remaining <= 0) remaining = cardSec;
          running = true;
          autoLoopAllowed = !answerShown;
          pauseBtn.innerHTML = ICONS.pause;
          // If video exists and wasn't manually paused by user, start playing with countdown
          if (videoEl && !userPausedVideo && videoEl.paused) {
            videoEl.play().catch(() => {});
          }
          activeTimerId = setInterval(() => {
            remaining = Math.max(0, remaining - 1);
            renderTimerRing();
            if (remaining > 0 && remaining <= 5) soundEngine.tick();
            if (remaining === 0) {
              stopTimer();
              autoLoopAllowed = false;
              soundEngine.timeout();
              // Never auto-reveal answer or auto-close on timeout!
            }
          }, 1000);
        }

        countBtn.onclick = () => startTimer();

        pauseBtn.onclick = () => {
          if (running) {
            stopTimer();
            pauseBtn.innerHTML = ICONS.play;
          } else if (remaining > 0 && remaining < cardSec) {
            startTimer();
          }
        };

        overlay.querySelector('#ovResetBtn').onclick = () => {
          stopTimer();
          remaining = cardSec;
          autoLoopAllowed = !answerShown;
          renderTimerRing();
        };

        secInput.onchange = (e) => {
          stopTimer();
          const v = Math.max(1, Math.min(300, parseInt(e.target.value, 10) || cardSec));
          cardSec = v;
          secInput.value = String(v);
          remaining = v;
          renderTimerRing();
        };

        overlay.querySelector('#ovMuteBtn').onclick = () => {
          soundEngine.setMuted(!soundEngine.isMuted());
          overlay.querySelector('#ovMuteBtn').innerHTML = soundEngine.isMuted() ? ICONS.volumeOff : ICONS.volumeOn;
        };

        overlay.querySelector('#ovAnswerBtn').onclick = () => {
          stopTimer();
          autoLoopAllowed = false;
          answerShown = true;
          card.completed = true;
          soundEngine.reveal();
          const band = overlay.querySelector('#ovAnswerBand');
          band.classList.add('is-shown');
          band.innerHTML = `<span class="fgw-answer-reveal-text ${isLongAnswer ? 'is-long' : ''}">${card.item.answer || ''}</span>`;
        };

        function closeToBoard() {
          stopOverlay();
          renderBoardShell();
        }

        overlay.querySelector('#ovCloseX').onclick = closeToBoard;
        overlay.querySelector('#ovNextBtn').onclick = closeToBoard;
      }

      renderBoardShell();
    }

    renderHub();
    return cleanupAll;
  },

  /* =========================================================
     LAUNCHER CARD EDITOR (Title + Card Cover + Quick Media Link)
     ========================================================= */
  async renderEditor(container, game, onSave, onCancel) {
    const draft = JSON.parse(JSON.stringify(game));
    const existingGames = await getAllGames();

    container.innerHTML = `
      <section class="stage-shell">
        <div class="stage-header">
          <h2 style="font-family:var(--font-heading);font-size:1.45rem;">Cài đặt thẻ game: ${draft.title}</h2>
          <div class="stage-controls">
            <button class="icon-action-btn" id="edCancelBtn" type="button">${ICONS.arrowLeft} <span>Hủy</span></button>
            <button class="card-play-btn" id="edSaveBtn" type="button" style="width:auto;padding:0 20px;height:36px;">${ICONS.check} <span>Lưu thay đổi</span></button>
          </div>
        </div>
        <div class="editor-grid">
          <div>
            <label for="edTitle" style="display:block;font-size:0.84rem;color:var(--text-muted);margin-bottom:6px;">Tên hiển thị trên trang chủ</label>
            <input id="edTitle" type="text" value="${draft.title.replace(/"/g, '&quot;')}" class="editor-input" style="width:100%;margin-bottom:16px;" />
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button class="icon-action-btn" id="edOpenMedia" type="button">Mở Kho hình / video</button>
              <button class="icon-action-btn" id="edOpenBacks" type="button">Mở Kho lá bài</button>
            </div>
          </div>
          <div id="edCoverMount"></div>
        </div>
      </section>
    `;

    container.querySelector('#edCancelBtn').onclick = onCancel;
    container.querySelector('#edSaveBtn').onclick = () => onSave(draft);
    container.querySelector('#edTitle').oninput = (e) => { draft.title = e.target.value; };
    container.querySelector('#edOpenMedia').onclick = () => openMediaLibraryView(container, { asOverlay: true });
    container.querySelector('#edOpenBacks').onclick = () => openCardBackLibraryView(container, { asOverlay: true });

    renderCoverPicker(container.querySelector('#edCoverMount'), {
      currentRef: draft.coverRef || flipGuessWordModule.defaultCoverRef,
      defaultRef: flipGuessWordModule.defaultCoverRef,
      existingGames,
      onSelect: (newRef) => { draft.coverRef = newRef; }
    });
  }
};
