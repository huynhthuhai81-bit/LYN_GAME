import { ICONS } from './icons.js';
import {
  getAllCustomCovers,
  saveCustomCover,
  deleteCustomCover,
  getGamesUsingCustomCover
} from './gameStore.js';

// Open, extensible 12-cover Crimson Eclipse default library
export const BUILTIN_COVERS = [
  { id: 'cover-01-chest', label: 'Rương bí ẩn', url: 'assets/covers/cover-01-chest.jpg' },
  { id: 'cover-02-wheel', label: 'Vòng quay định mệnh', url: 'assets/covers/cover-02-wheel.jpg' },
  { id: 'cover-03-puzzle', label: 'Mảnh ghép bí ẩn', url: 'assets/covers/cover-03-puzzle.jpg' },
  { id: 'cover-04-grimoire', label: 'Cổ thư ma thuật', url: 'assets/covers/cover-04-grimoire.jpg' },
  { id: 'cover-05-arena', label: 'Đấu trường kiếm', url: 'assets/covers/cover-05-arena.jpg' },
  { id: 'cover-06-hourglass', label: 'Đồng hồ thời gian', url: 'assets/covers/cover-06-hourglass.jpg' },
  { id: 'cover-07-cards', label: 'Lá bài định mệnh', url: 'assets/covers/cover-07-cards.jpg' },
  { id: 'cover-08-portal', label: 'Cánh cổng bí mật', url: 'assets/covers/cover-08-portal.jpg' },
  { id: 'cover-09-lotus', label: 'Hoa sen pha lê', url: 'assets/covers/cover-09-lotus.jpg' },
  { id: 'cover-10-rune', label: 'Trận đồ năng lượng', url: 'assets/covers/cover-10-rune.jpg' }
];

export function resolveCoverUrl(coverRef, customCovers = [], fallbackUrl = BUILTIN_COVERS[0].url) {
  if (!coverRef) return fallbackUrl;
  if (typeof coverRef === 'string') return coverRef;
  if (coverRef.kind === 'builtin') {
    const found = BUILTIN_COVERS.find(c => c.id === coverRef.id);
    return found ? found.url : fallbackUrl;
  }
  if (coverRef.kind === 'custom') {
    const found = customCovers.find(c => c.id === coverRef.id);
    return found ? found.dataUrl : fallbackUrl;
  }
  return fallbackUrl;
}

export function pickRandomUnusedCoverRef(existingGames = [], excludeId = null) {
  const usedIds = new Set(
    existingGames
      .filter(g => g.coverRef?.kind === 'builtin')
      .map(g => g.coverRef.id)
  );
  if (excludeId) usedIds.add(excludeId);

  const unused = BUILTIN_COVERS.filter(c => !usedIds.has(c.id));
  const pool = unused.length > 0 ? unused : BUILTIN_COVERS.filter(c => c.id !== excludeId);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || BUILTIN_COVERS[0];
  return { kind: 'builtin', id: chosen.id };
}

export async function renderCoverPicker(mountEl, { currentRef, defaultRef, existingGames = [], onSelect }) {
  let activeTab = currentRef?.kind === 'custom' ? 'custom' : 'builtin';
  let selectedRef = currentRef ? { ...currentRef } : { ...defaultRef };
  let customCovers = await getAllCustomCovers();

  async function draw() {
    const previewUrl = resolveCoverUrl(selectedRef, customCovers);

    mountEl.innerHTML = `
      <div class="cover-picker-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:0.86rem;font-weight:600;color:var(--text-primary);">Ảnh đại diện trò chơi</span>
          <div class="cover-picker-actions">
            <button class="icon-action-btn" id="cpRandomBtn" type="button" style="height:30px;padding:0 10px;font-size:0.78rem;">
              ${ICONS.shuffle} <span>Ngẫu nhiên</span>
            </button>
            <button class="icon-action-btn" id="cpResetBtn" type="button" style="height:30px;padding:0 10px;font-size:0.78rem;" title="Khôi phục ảnh mặc định">
              ${ICONS.reset} <span>Mặc định</span>
            </button>
          </div>
        </div>

        <div class="cover-preview-box">
          <img src="${previewUrl}" alt="Xem trước ảnh đại diện" />
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div class="cover-picker-tabs">
            <button class="filter-pill ${activeTab === 'builtin' ? 'active' : ''}" id="cpTabBuiltin" type="button" style="height:30px;padding:0 12px;font-size:0.78rem;">
              Thư viện mặc định (${BUILTIN_COVERS.length})
            </button>
            <button class="filter-pill ${activeTab === 'custom' ? 'active' : ''}" id="cpTabCustom" type="button" style="height:30px;padding:0 12px;font-size:0.78rem;">
              Thư viện cá nhân (${customCovers.length})
            </button>
          </div>
          <label class="icon-action-btn" style="height:30px;padding:0 10px;font-size:0.78rem;cursor:pointer;">
            ${ICONS.plus} <span>Tải ảnh lên</span>
            <input id="cpUploadInput" type="file" accept="image/*" style="display:none;" />
          </label>
        </div>

        ${activeTab === 'builtin' ? `
          <div class="cover-thumb-grid">
            ${BUILTIN_COVERS.map(c => `
              <button type="button" class="cover-thumb ${selectedRef?.kind === 'builtin' && selectedRef?.id === c.id ? 'selected' : ''}" data-pick-builtin="${c.id}" title="${c.label}">
                <img src="${c.url}" alt="${c.label}" loading="lazy" />
                <span class="cover-thumb-label">${c.label}</span>
              </button>
            `).join('')}
          </div>
        ` : customCovers.length === 0 ? `
          <div style="padding:20px;text-align:center;font-size:0.82rem;color:var(--text-muted);border:1px dashed var(--border-subtle);border-radius:10px;">
            Chưa có ảnh cá nhân. Bấm <strong>Tải ảnh lên</strong> để thêm ảnh vào thư viện riêng và tái sử dụng cho nhiều trò chơi.
          </div>
        ` : `
          <div class="cover-thumb-grid">
            ${customCovers.map(c => `
              <div class="cover-thumb ${selectedRef?.kind === 'custom' && selectedRef?.id === c.id ? 'selected' : ''}" data-pick-custom="${c.id}" role="button" tabindex="0" title="${c.name}">
                <img src="${c.dataUrl}" alt="${c.name}" />
                <span class="cover-thumb-label">${c.name}</span>
                <button type="button" class="cover-thumb-del" data-del-custom="${c.id}" title="Xóa ảnh cá nhân" aria-label="Xóa ảnh ${c.name}">×</button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    mountEl.querySelector('#cpTabBuiltin').onclick = () => { activeTab = 'builtin'; draw(); };
    mountEl.querySelector('#cpTabCustom').onclick = () => { activeTab = 'custom'; draw(); };

    mountEl.querySelector('#cpRandomBtn').onclick = () => {
      selectedRef = pickRandomUnusedCoverRef(existingGames, selectedRef?.id);
      activeTab = 'builtin';
      onSelect(selectedRef);
      draw();
    };

    mountEl.querySelector('#cpResetBtn').onclick = () => {
      selectedRef = { ...(defaultRef || { kind: 'builtin', id: BUILTIN_COVERS[0].id }) };
      activeTab = 'builtin';
      onSelect(selectedRef);
      draw();
    };

    mountEl.querySelector('#cpUploadInput').onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const saved = await saveCustomCover({
          name: file.name.replace(/\.[^/.]+$/, ''),
          dataUrl: reader.result
        });
        customCovers = await getAllCustomCovers();
        selectedRef = { kind: 'custom', id: saved.id };
        activeTab = 'custom';
        onSelect(selectedRef);
        draw();
      };
      reader.readAsDataURL(file);
    };

    mountEl.querySelectorAll('[data-pick-builtin]').forEach(btn => {
      btn.onclick = () => {
        selectedRef = { kind: 'builtin', id: btn.dataset.pickBuiltin };
        onSelect(selectedRef);
        draw();
      };
    });

    mountEl.querySelectorAll('[data-pick-custom]').forEach(el => {
      el.onclick = (e) => {
        if (e.target.closest('[data-del-custom]')) return;
        selectedRef = { kind: 'custom', id: el.dataset.pickCustom };
        onSelect(selectedRef);
        draw();
      };
    });

    mountEl.querySelectorAll('[data-del-custom]').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const coverId = btn.dataset.delCustom;
        const users = await getGamesUsingCustomCover(coverId);
        if (users.length > 0) {
          const names = users.map(u => `• ${u.title}`).join('\n');
          alert(`Không thể xóa ảnh này vì đang được sử dụng bởi ${users.length} trò chơi:\n${names}\nHãy đổi ảnh đại diện của các trò chơi đó trước khi xóa.`);
          return;
        }
        if (!confirm('Xóa ảnh này khỏi thư viện cá nhân?')) return;
        await deleteCustomCover(coverId);
        customCovers = await getAllCustomCovers();
        if (selectedRef?.kind === 'custom' && selectedRef?.id === coverId) {
          selectedRef = { ...(defaultRef || { kind: 'builtin', id: BUILTIN_COVERS[0].id }) };
          onSelect(selectedRef);
        }
        draw();
      };
    });
  }

  await draw();
}
