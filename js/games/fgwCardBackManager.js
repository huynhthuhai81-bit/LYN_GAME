import { ICONS } from '../core/icons.js';
import {
  DEFAULT_CARD_BACKS,
  getFgwCardBacks,
  saveFgwCardBack,
  deleteFgwCardBack,
  saveMediaBlob,
  getMediaBlob,
  deleteMediaBlob,
  getActivitiesUsingCardBack,
  saveFgwActivity
} from '../core/gameStore.js';
import { renderCardBackMarkup, renderTemplateSwitcherMini } from './flipCardArt.js';
import { normalizeVi } from './fgwMediaManager.js';

function bindMiniThemeSwitcher(root) {
  const icons = { light: ICONS.themeSun, frozen: ICONS.themeSword, sand: ICONS.themeGourd };
  root.querySelectorAll('[data-fgw-theme]').forEach(btn => {
    const id = btn.dataset.fgwTheme;
    btn.innerHTML = icons[id];
    btn.onclick = () => {
      window.__lynApplyTheme?.(id);
      root.querySelectorAll('[data-fgw-theme]').forEach(b => b.classList.toggle('active', b.dataset.fgwTheme === id));
    };
  });
}

export function openCardBackLibraryView(mountContainer, { asOverlay = false, selectMode = false, selectedId = null, onSelect, onClose }) {
  const objectUrls = new Map();
  let searchQ = '';
  let statusMsg = '';

  const wrapper = asOverlay ? document.createElement('div') : mountContainer;
  if (asOverlay) {
    wrapper.className = 'fgw-overlay';
    document.body.appendChild(wrapper);
  }

  function cleanupUrls() {
    for (const u of objectUrls.values()) URL.revokeObjectURL(u);
    objectUrls.clear();
  }

  function closeView() {
    cleanupUrls();
    if (asOverlay) wrapper.remove();
    if (onClose) onClose();
  }

  async function resolveBackUrl(cb) {
    if (!cb?.blobId) return '';
    if (objectUrls.has(cb.blobId)) return objectUrls.get(cb.blobId);
    const blob = await getMediaBlob(cb.blobId);
    if (blob) {
      const u = URL.createObjectURL(blob);
      objectUrls.set(cb.blobId, u);
      return u;
    }
    return '';
  }

  async function uploadNewCardBacks(fileList) {
    const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
    if (files.length === 0) return;
    let added = null;
    for (const file of files) {
      const blobId = await saveMediaBlob(file, file.name);
      const name = file.name.replace(/\.[^/.]+$/, '').trim() || 'Mẫu lá bài mới';
      added = await saveFgwCardBack({
        id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        isBuiltin: false,
        blobId,
        focusX: 50,
        focusY: 50,
        createdAt: Date.now()
      });
    }
    statusMsg = `Đã thêm ${files.length} mẫu mặt sau vào Kho lá bài.`;
    if (selectMode && added && onSelect) {
      onSelect(added.id);
      closeView();
      return;
    }
    render();
  }

  function openAlignModal(cb, resolvedUrl) {
    let fx = typeof cb.focusX === 'number' ? cb.focusX : 50;
    let fy = typeof cb.focusY === 'number' ? cb.focusY : 50;
    const m = document.createElement('div');
    m.className = 'fgw-overlay';
    m.innerHTML = `
      <div class="fgw-modal" style="max-width:460px;height:auto;">
        <h3 style="font-family:var(--font-heading);font-size:1.3rem;">Căn chỉnh ảnh mặt sau: ${cb.name}</h3>
        <div style="display:flex;justify-content:center;padding:10px 0;">
          <div style="position:relative;width:168px;height:224px;border-radius:12px;overflow:hidden;border:1.5px solid var(--game-border-strong);" id="cbPreviewBox">
            <span class="fgw-card-num">1</span>
            ${renderCardBackMarkup({ ...cb, focusX: fx, focusY: fy }, resolvedUrl)}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <label style="font-size:0.8rem;color:var(--game-text-muted);">
            Ngang (X): <span id="cbXVal">${fx}%</span>
            <input id="cbRangeX" type="range" min="0" max="100" value="${fx}" style="width:100%;" />
          </label>
          <label style="font-size:0.8rem;color:var(--game-text-muted);">
            Dọc (Y): <span id="cbYVal">${fy}%</span>
            <input id="cbRangeY" type="range" min="0" max="100" value="${fy}" style="width:100%;" />
          </label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button class="icon-action-btn" id="cbAlCancel" type="button">Hủy</button>
          <button class="card-play-btn" id="cbAlSave" type="button" style="width:auto;padding:0 18px;height:36px;">Lưu căn chỉnh</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
    const updatePreview = () => {
      m.querySelector('#cbXVal').textContent = `${fx}%`;
      m.querySelector('#cbYVal').textContent = `${fy}%`;
      const img = m.querySelector('#cbPreviewBox .mystic-back-img');
      if (img) img.style.objectPosition = `${fx}% ${fy}%`;
    };
    m.querySelector('#cbRangeX').oninput = (e) => { fx = Number(e.target.value); updatePreview(); };
    m.querySelector('#cbRangeY').oninput = (e) => { fy = Number(e.target.value); updatePreview(); };
    m.querySelector('#cbAlCancel').onclick = () => m.remove();
    m.querySelector('#cbAlSave').onclick = async () => {
      cb.focusX = fx;
      cb.focusY = fy;
      await saveFgwCardBack(cb);
      m.remove();
      render();
    };
  }

  async function render() {
    const allBacks = await getFgwCardBacks();
    const normQ = normalizeVi(searchQ);
    const filtered = allBacks.filter(b => !normQ || normalizeVi(b.name).includes(normQ));
    const urlMap = {};
    await Promise.all(filtered.map(async b => { urlMap[b.id] = await resolveBackUrl(b); }));
    const activeTheme = window.__lynGetTheme?.() || 'frozen';

    wrapper.innerHTML = `
      <section class="${asOverlay ? 'fgw-modal fgw-manager-modal' : 'fgw-stage'}">
        <div class="fgw-topbar">
          <div class="fgw-title-group">
            <button class="icon-action-btn" id="cbBackBtn" type="button">${ICONS.arrowLeft} <span>${asOverlay ? 'Đóng' : 'Quay lại'}</span></button>
            <h2 class="fgw-title">${selectMode ? 'Chọn mẫu mặt sau từ Kho lá bài' : 'Kho lá bài (Mặt sau)'}</h2>
            <span class="fgw-progress-pill">${allBacks.length} mẫu</span>
          </div>
          <div class="fgw-actions">
            <label class="card-play-btn" style="width:auto;padding:0 16px;height:36px;cursor:pointer;">
              ${ICONS.plus} <span>Tải mẫu mới</span>
              <input id="cbAddInput" type="file" accept="image/*" multiple style="display:none;" />
            </label>
            ${renderTemplateSwitcherMini(activeTheme)}
          </div>
        </div>

        ${statusMsg ? `<div class="fgw-notice">${statusMsg}</div>` : ''}

        <div class="fgw-picker-toolbar">
          <div class="search-box" style="max-width:280px;">
            ${ICONS.search}
            <input id="cbSearch" class="search-input" type="search" placeholder="Tìm theo tên mẫu lá bài..." value="${searchQ.replace(/"/g, '&quot;')}" />
          </div>
          <span style="font-size:0.8rem;color:var(--game-text-muted);">Ưu tiên hình dọc 3:4 hoặc 2:3 · Số thứ tự hiển thị độc lập ở góc</span>
        </div>

        <div class="fgw-cardback-grid">
          ${filtered.map(cb => {
            const isSelected = selectMode && selectedId === cb.id;
            return `
              <div class="fgw-cardback-item ${isSelected ? 'selected' : ''}">
                <div class="fgw-cardback-preview" ${selectMode ? `data-pick-cb="${cb.id}" style="cursor:pointer;"` : ''}>
                  <span class="fgw-card-num">1</span>
                  ${renderCardBackMarkup(cb, urlMap[cb.id])}
                </div>
                <div class="fgw-cardback-footer">
                  <input class="editor-input fgw-cb-name" data-name-cb="${cb.id}" value="${cb.name.replace(/"/g, '&quot;')}" />
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:8px;">
                    ${selectMode ? `
                      <button class="card-play-btn" data-pick-cb="${cb.id}" type="button" style="height:32px;font-size:0.8rem;">
                        ${isSelected ? 'Đang chọn' : 'Chọn mẫu này'}
                      </button>
                    ` : `
                      <div style="display:flex;gap:4px;">
                        <label class="card-icon-btn" title="Thay hình ảnh mẫu này" style="cursor:pointer;">
                          ${ICONS.edit}
                          <input type="file" accept="image/*" data-rep-cb="${cb.id}" style="display:none;" />
                        </label>
                        <button class="card-icon-btn" data-align-cb="${cb.id}" type="button" title="Căn chỉnh vị trí ảnh">${ICONS.sparkles}</button>
                        ${cb.isBuiltin ? `
                          <button class="card-icon-btn" data-reset-cb="${cb.id}" type="button" title="Khôi phục mặc định">${ICONS.reset}</button>
                        ` : `
                          <button class="card-icon-btn" data-del-cb="${cb.id}" type="button" title="Xóa mẫu cá nhân">${ICONS.trash}</button>
                        `}
                      </div>
                      <span style="font-size:0.7rem;color:var(--game-text-muted);">${cb.isBuiltin ? 'Mặc định' : 'Cá nhân'}</span>
                    `}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;

    bindMiniThemeSwitcher(wrapper);
    wrapper.querySelector('#cbBackBtn').onclick = closeView;
    wrapper.querySelector('#cbAddInput').onchange = (e) => uploadNewCardBacks(e.target.files);
    wrapper.querySelector('#cbSearch').oninput = (e) => { searchQ = e.target.value; render(); };

    wrapper.querySelectorAll('[data-pick-cb]').forEach(el => {
      el.onclick = () => {
        if (onSelect) onSelect(el.dataset.pickCb);
        closeView();
      };
    });

    wrapper.querySelectorAll('[data-name-cb]').forEach(inp => {
      inp.onchange = async () => {
        const cb = allBacks.find(b => b.id === inp.dataset.nameCb);
        if (!cb) return;
        cb.name = inp.value.trim() || cb.defaultName || 'Mẫu lá bài';
        await saveFgwCardBack(cb);
      };
    });

    wrapper.querySelectorAll('[data-rep-cb]').forEach(inp => {
      inp.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const cb = allBacks.find(b => b.id === inp.dataset.repCb);
        if (!cb) return;
        const refs = await getActivitiesUsingCardBack(cb.id);
        if (cb.blobId) await deleteMediaBlob(cb.blobId);
        cb.blobId = await saveMediaBlob(file, file.name);
        cb.focusX = 50;
        cb.focusY = 50;
        await saveFgwCardBack(cb);
        statusMsg = refs.length > 0
          ? `Đã thay ảnh "${cb.name}" (áp dụng ở lần mở tiếp theo cho: ${refs.map(r => r.name).join(', ')}).`
          : `Đã cập nhật hình ảnh cho mẫu "${cb.name}".`;
        render();
      };
    });

    wrapper.querySelectorAll('[data-align-cb]').forEach(btn => {
      btn.onclick = () => {
        const cb = allBacks.find(b => b.id === btn.dataset.alignCb);
        if (cb) openAlignModal(cb, urlMap[cb.id]);
      };
    });

    wrapper.querySelectorAll('[data-reset-cb]').forEach(btn => {
      btn.onclick = async () => {
        const cb = allBacks.find(b => b.id === btn.dataset.resetCb);
        const def = DEFAULT_CARD_BACKS.find(d => d.id === cb?.id);
        if (!cb || !def) return;
        if (!confirm(`Khôi phục tên và hình ảnh mặc định cho "${def.defaultName}"?`)) return;
        if (cb.blobId) await deleteMediaBlob(cb.blobId);
        await saveFgwCardBack({ ...def, updatedAt: Date.now() });
        statusMsg = `Đã khôi phục mặc định cho mẫu "${def.defaultName}".`;
        render();
      };
    });

    wrapper.querySelectorAll('[data-del-cb]').forEach(btn => {
      btn.onclick = async () => {
        const cb = allBacks.find(b => b.id === btn.dataset.delCb);
        if (!cb || cb.isBuiltin) return;
        const refs = await getActivitiesUsingCardBack(cb.id);
        if (refs.length > 0) {
          const names = refs.map(a => `• ${a.name}`).join('\n');
          const others = allBacks.filter(b => b.id !== cb.id);
          const ok = confirm(`Mẫu "${cb.name}" đang được dùng trong:\n${names}\n\nBấm OK để chuyển các hoạt động đó sang mẫu mặc định "${others[0].name}" rồi xóa, hoặc Cancel để hủy.`);
          if (!ok) return;
          for (const act of refs) {
            act.cardBackId = others[0].id;
            await saveFgwActivity(act);
          }
        } else if (!confirm(`Xóa mẫu lá bài "${cb.name}" khỏi Kho lá bài?`)) {
          return;
        }
        await deleteFgwCardBack(cb.id);
        render();
      };
    });
  }

  render();
  return closeView;
}
