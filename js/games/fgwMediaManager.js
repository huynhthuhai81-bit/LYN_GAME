import { ICONS } from '../core/icons.js';
import {
  getFgwMediaLibrary,
  saveFgwMediaItem,
  deleteFgwMediaItem,
  saveMediaBlob,
  getMediaBlob,
  deleteMediaBlob,
  getActivitiesUsingMedia,
  saveFgwActivity
} from '../core/gameStore.js';
import { renderTemplateSwitcherMini } from './flipCardArt.js';

export function normalizeVi(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function stripExt(filename = '') {
  return filename.replace(/\.[^/.]+$/, '').trim();
}

function detectOrientation(w, h) {
  if (!w || !h) return 'landscape';
  const r = w / h;
  if (r > 1.15) return 'landscape';
  if (r < 0.85) return 'portrait';
  return 'square';
}

export function probeMediaFile(file) {
  return new Promise((resolve, reject) => {
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      reject(new Error('Định dạng file không được hỗ trợ.'));
      return;
    }
    const url = URL.createObjectURL(file);
    if (isVideo) {
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        const w = vid.videoWidth || 1280;
        const h = vid.videoHeight || 720;
        URL.revokeObjectURL(url);
        resolve({ mediaType: 'video', width: w, height: h, orientation: detectOrientation(w, h) });
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Trình duyệt không giải mã được video này.'));
      };
      vid.src = url;
    } else {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 1280;
        const h = img.naturalHeight || 720;
        URL.revokeObjectURL(url);
        resolve({ mediaType: 'image', width: w, height: h, orientation: detectOrientation(w, h) });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('File ảnh bị hỏng hoặc không hỗ trợ.'));
      };
      img.src = url;
    }
  });
}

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

export function openMediaLibraryView(mountContainer, { asOverlay = false, onClose }) {
  const objectUrls = new Map();
  let searchQ = '';
  let typeFilter = 'all';
  let checkedIds = new Set();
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

  async function resolveUrl(item) {
    if (item.url) return item.url;
    if (item.blobId) {
      if (objectUrls.has(item.blobId)) return objectUrls.get(item.blobId);
      const blob = await getMediaBlob(item.blobId);
      if (blob) {
        const u = URL.createObjectURL(blob);
        objectUrls.set(item.blobId, u);
        return u;
      }
    }
    return '';
  }

  async function ingestFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    let okCount = 0;
    const errors = [];

    for (const file of files) {
      try {
        const meta = await probeMediaFile(file);
        const blobId = await saveMediaBlob(file, file.name);
        await saveFgwMediaItem({
          id: `fgw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          blobId,
          mediaType: meta.mediaType,
          width: meta.width,
          height: meta.height,
          orientation: meta.orientation,
          answer: stripExt(file.name),
          createdAt: Date.now()
        });
        okCount++;
      } catch (err) {
        const msg = err?.name === 'QuotaExceededError'
          ? 'Vượt dung lượng lưu trữ của trình duyệt'
          : (err?.message || 'Lỗi tải file');
        errors.push(`${file.name}: ${msg}`);
      }
    }

    statusMsg = `Đã tải lên ${okCount}/${files.length} mục.${errors.length ? ` Lỗi (${errors.length}): ${errors.slice(0, 2).join('; ')}` : ''}`;
    render();
  }

  function openPreviewModal(item, src) {
    const pm = document.createElement('div');
    pm.className = 'fgw-overlay';
    pm.innerHTML = `
      <div class="fgw-modal" style="max-width:860px;height:auto;">
        <button class="fgw-modal-close" id="pmClose" type="button" aria-label="Đóng">×</button>
        <div style="font-weight:600;margin-bottom:8px;">${item.answer || '(Chưa có đáp án)'}</div>
        <div class="fgw-media-stage" style="height:min(62vh,500px);">
          ${item.mediaType === 'video'
            ? `<video src="${src}" controls autoplay playsinline></video>`
            : `<img src="${src}" alt="${item.answer}" />`}
        </div>
      </div>
    `;
    document.body.appendChild(pm);
    pm.querySelector('#pmClose').onclick = () => {
      pm.querySelectorAll('video').forEach(v => v.pause());
      pm.remove();
    };
  }

  async function handleDeleteSingle(item, allItems) {
    const refs = await getActivitiesUsingMedia(item.id);
    if (refs.length > 0) {
      const names = refs.map(a => `• ${a.name}`).join('\n');
      const otherItems = allItems.filter(m => m.id !== item.id && String(m.answer || '').trim());
      if (otherItems.length === 0) {
        alert(`Không thể xóa vì nội dung đang được sử dụng bởi:\n${names}\nChưa có nội dung khác để thay thế.`);
        return;
      }
      const wantReplace = confirm(
        `Nội dung "${item.answer}" đang được sử dụng trong ${refs.length} hoạt động:\n${names}\n\nBấm OK để chọn nội dung thay thế trước khi xóa, hoặc Cancel để hủy.`
      );
      if (!wantReplace) return;
      // Show replacement selector modal
      const repModal = document.createElement('div');
      repModal.className = 'fgw-overlay';
      repModal.innerHTML = `
        <div class="fgw-modal" style="max-width:480px;height:auto;">
          <h3 style="font-family:var(--font-heading);font-size:1.3rem;">Chọn nội dung thay thế</h3>
          <p style="font-size:0.84rem;color:var(--game-text-muted);">Hoạt động bị ảnh hưởng: ${refs.map(a => a.name).join(', ')}</p>
          <select id="repSelect" class="editor-input" style="width:100%;">
            ${otherItems.map(o => `<option value="${o.id}">${o.answer} (${o.fileName || o.id})</option>`).join('')}
          </select>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button class="icon-action-btn" id="repCancel" type="button">Hủy</button>
            <button class="card-play-btn" id="repConfirm" type="button" style="width:auto;padding:0 18px;height:36px;">Thay thế &amp; Xóa</button>
          </div>
        </div>
      `;
      document.body.appendChild(repModal);
      repModal.querySelector('#repCancel').onclick = () => repModal.remove();
      repModal.querySelector('#repConfirm').onclick = async () => {
        const repId = repModal.querySelector('#repSelect').value;
        for (const act of refs) {
          act.mediaIds = act.mediaIds.map(mid => (mid === item.id ? repId : mid));
          await saveFgwActivity(act);
        }
        await deleteFgwMediaItem(item.id);
        checkedIds.delete(item.id);
        repModal.remove();
        render();
      };
      return;
    }

    if (!confirm(`Xóa "${item.answer || item.fileName}" khỏi Kho hình/video?`)) return;
    await deleteFgwMediaItem(item.id);
    checkedIds.delete(item.id);
    render();
  }

  async function render() {
    const allItems = await getFgwMediaLibrary();
    const normQ = normalizeVi(searchQ);
    const filtered = allItems.filter(it => {
      if (typeFilter !== 'all' && it.mediaType !== typeFilter) return false;
      if (!normQ) return true;
      return normalizeVi(it.answer).includes(normQ) || normalizeVi(it.fileName || '').includes(normQ);
    });

    const urls = {};
    await Promise.all(filtered.map(async it => { urls[it.id] = await resolveUrl(it); }));
    const missingAns = allItems.filter(it => !String(it.answer || '').trim()).length;
    const activeTheme = window.__lynGetTheme?.() || 'frozen';

    wrapper.innerHTML = `
      <section class="${asOverlay ? 'fgw-modal fgw-manager-modal' : 'fgw-stage'}">
        <div class="fgw-topbar">
          <div class="fgw-title-group">
            <button class="icon-action-btn" id="mlBackBtn" type="button">${ICONS.arrowLeft} <span>${asOverlay ? 'Đóng' : 'Quay lại'}</span></button>
            <h2 class="fgw-title">Kho hình / video dùng chung</h2>
            <span class="fgw-progress-pill">${allItems.length} mục</span>
          </div>
          <div class="fgw-actions">
            ${renderTemplateSwitcherMini(activeTheme)}
          </div>
        </div>

        <label class="fgw-dropzone" id="mlDropzone">
          <div style="font-weight:600;margin-bottom:4px;">Kéo thả hoặc bấm để tải hàng loạt Ảnh / Video</div>
          <div style="font-size:0.8rem;color:var(--game-text-muted);">Hỗ trợ nhiều file cùng lúc · Tự nhận diện ngang/dọc/vuông · Tự điền đáp án từ tên file</div>
          <input id="mlFileInput" type="file" accept="image/*,video/*" multiple style="display:none;" />
        </label>

        ${statusMsg ? `<div class="fgw-notice">${statusMsg}</div>` : ''}
        ${missingAns > 0 ? `<div class="fgw-warn">Cảnh báo: Có ${missingAns} mục chưa nhập đáp án.</div>` : ''}

        <div class="fgw-picker-toolbar">
          <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1 1 260px;">
            <div class="search-box" style="max-width:280px;">
              ${ICONS.search}
              <input id="mlSearch" class="search-input" type="search" placeholder="Tìm tên file hoặc từ khóa đáp án..." value="${searchQ.replace(/"/g, '&quot;')}" />
            </div>
            <select id="mlFilter" class="sort-select">
              <option value="all" ${typeFilter === 'all' ? 'selected' : ''}>Tất cả (${allItems.length})</option>
              <option value="image" ${typeFilter === 'image' ? 'selected' : ''}>Ảnh</option>
              <option value="video" ${typeFilter === 'video' ? 'selected' : ''}>Video</option>
            </select>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${checkedIds.size > 0 ? `<button class="icon-action-btn" id="mlBulkDel" type="button" style="border-color:var(--game-timer-danger);color:var(--game-timer-danger);">${ICONS.trash} <span>Xóa đã chọn (${checkedIds.size})</span></button>` : ''}
            ${allItems.length > 0 ? `<button class="icon-action-btn" id="mlSelectAll" type="button">${checkedIds.size === filtered.length && filtered.length > 0 ? 'Bỏ chọn hết' : 'Chọn tất cả đang lọc'}</button>` : ''}
          </div>
        </div>

        ${filtered.length === 0 ? `
          <div class="fgw-empty-box">Kho chưa có nội dung phù hợp. Hãy tải lên ảnh hoặc video để bắt đầu.</div>
        ` : `
          <div class="fgw-media-manage-grid">
            ${filtered.map(it => {
              const src = urls[it.id] || '';
              const ori = it.orientation === 'portrait' ? 'Dọc' : it.orientation === 'square' ? 'Vuông' : 'Ngang';
              return `
                <div class="fgw-media-card ${!it.answer ? 'has-warn' : ''}">
                  <div class="fgw-lib-thumb" data-preview-id="${it.id}" style="cursor:pointer;" title="Bấm để xem trước">
                    ${it.mediaType === 'video'
                      ? `<video src="${src}" muted playsinline preload="metadata"></video>`
                      : `<img src="${src}" alt="${it.answer}" loading="lazy" />`}
                    <span class="fgw-lib-tag">${it.mediaType === 'video' ? 'Video' : 'Ảnh'} · ${ori}</span>
                    <input type="checkbox" class="fgw-media-chk" data-chk-id="${it.id}" ${checkedIds.has(it.id) ? 'checked' : ''} />
                  </div>
                  <div class="fgw-media-card-body">
                    <input class="editor-input fgw-inline-ans" data-ans-id="${it.id}" value="${(it.answer || '').replace(/"/g, '&quot;')}" placeholder="Nhập đáp án..." />
                    <div class="fgw-media-card-actions">
                      <button class="card-icon-btn" data-preview-btn="${it.id}" type="button" title="Xem trước / Phát thử">${ICONS.play}</button>
                      <label class="card-icon-btn" title="Thay ảnh/video (giữ nguyên đáp án)" style="cursor:pointer;">
                        ${ICONS.edit}
                        <input type="file" accept="image/*,video/*" data-rep-id="${it.id}" style="display:none;" />
                      </label>
                      <button class="card-icon-btn" data-del-id="${it.id}" type="button" title="Xóa mục">${ICONS.trash}</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>
    `;

    bindMiniThemeSwitcher(wrapper);
    wrapper.querySelector('#mlBackBtn').onclick = closeView;
    wrapper.querySelector('#mlFileInput').onchange = (e) => ingestFiles(e.target.files);

    const dz = wrapper.querySelector('#mlDropzone');
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('is-dragover'); };
    dz.ondragleave = () => dz.classList.remove('is-dragover');
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('is-dragover'); ingestFiles(e.dataTransfer.files); };

    wrapper.querySelector('#mlSearch').oninput = (e) => { searchQ = e.target.value; render(); };
    wrapper.querySelector('#mlFilter').onchange = (e) => { typeFilter = e.target.value; render(); };

    const selAllBtn = wrapper.querySelector('#mlSelectAll');
    if (selAllBtn) {
      selAllBtn.onclick = () => {
        if (checkedIds.size === filtered.length) checkedIds.clear();
        else filtered.forEach(f => checkedIds.add(f.id));
        render();
      };
    }

    const bulkDelBtn = wrapper.querySelector('#mlBulkDel');
    if (bulkDelBtn) {
      bulkDelBtn.onclick = async () => {
        const blocked = [];
        const deletable = [];
        for (const id of checkedIds) {
          const refs = await getActivitiesUsingMedia(id);
          if (refs.length > 0) blocked.push({ id, refs });
          else deletable.push(id);
        }
        if (blocked.length > 0) {
          const names = [...new Set(blocked.flatMap(b => b.refs.map(r => r.name)))].join(', ');
          alert(`Có ${blocked.length} mục đang được sử dụng trong hoạt động (${names}) nên sẽ được giữ lại. Bạn có thể xóa từng mục đó để chọn nội dung thay thế.`);
        }
        if (deletable.length > 0 && confirm(`Xóa ${deletable.length} mục không bị ràng buộc khỏi Kho hình/video?`)) {
          for (const id of deletable) {
            await deleteFgwMediaItem(id);
            checkedIds.delete(id);
          }
          render();
        }
      };
    }

    wrapper.querySelectorAll('[data-chk-id]').forEach(chk => {
      chk.onclick = (e) => e.stopPropagation();
      chk.onchange = () => {
        const id = chk.dataset.chkId;
        if (chk.checked) checkedIds.add(id);
        else checkedIds.delete(id);
        render();
      };
    });

    wrapper.querySelectorAll('[data-preview-id], [data-preview-btn]').forEach(el => {
      el.onclick = (e) => {
        if (e.target.closest('.fgw-media-chk')) return;
        const id = el.dataset.previewId || el.dataset.previewBtn;
        const it = allItems.find(m => m.id === id);
        if (it) openPreviewModal(it, urls[id]);
      };
    });

    wrapper.querySelectorAll('[data-ans-id]').forEach(inp => {
      inp.onchange = async () => {
        const it = allItems.find(m => m.id === inp.dataset.ansId);
        if (!it) return;
        const refs = await getActivitiesUsingMedia(it.id);
        it.answer = inp.value.trim();
        await saveFgwMediaItem(it);
        if (refs.length > 0) {
          statusMsg = `Đã cập nhật đáp án (sẽ áp dụng ở lần mở tiếp theo cho: ${refs.map(r => r.name).join(', ')}).`;
          render();
        }
      };
    });

    wrapper.querySelectorAll('[data-rep-id]').forEach(inp => {
      inp.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const it = allItems.find(m => m.id === inp.dataset.repId);
        if (!it) return;
        try {
          const meta = await probeMediaFile(file);
          const refs = await getActivitiesUsingMedia(it.id);
          if (it.blobId) await deleteMediaBlob(it.blobId);
          it.blobId = await saveMediaBlob(file, file.name);
          delete it.url;
          it.mediaType = meta.mediaType;
          it.width = meta.width;
          it.height = meta.height;
          it.orientation = meta.orientation;
          it.fileName = file.name;
          await saveFgwMediaItem(it);
          statusMsg = refs.length > 0
            ? `Đã thay media (giữ nguyên đáp án; cập nhật cho: ${refs.map(r => r.name).join(', ')}).`
            : 'Đã thay ảnh/video và giữ nguyên đáp án.';
          render();
        } catch (err) {
          alert(err?.message || 'Không thể thay thế file này.');
        }
      };
    });

    wrapper.querySelectorAll('[data-del-id]').forEach(btn => {
      btn.onclick = () => {
        const it = allItems.find(m => m.id === btn.dataset.delId);
        if (it) handleDeleteSingle(it, allItems);
      };
    });
  }

  render();
  return closeView;
}
