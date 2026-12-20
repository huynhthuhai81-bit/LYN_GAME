import { ICONS } from '../core/icons.js';
import { mountStageShell } from '../core/stageShell.js';
import { renderCoverPicker } from '../core/coverLibrary.js';
import { getAllGames } from '../core/gameStore.js';

export const sampleShellModule = {
  type: 'sampleShell',
  label: 'Module mẫu',
  defaultCoverRef: { kind: 'builtin', id: 'cover-01-chest' },
  createDefaultInstance(order = 0, coverRef = null, title = 'Trò chơi mẫu mới') {
    return {
      id: `game-${Date.now()}`,
      moduleType: 'sampleShell',
      title,
      coverRef: coverRef || { kind: 'builtin', id: 'cover-01-chest' },
      favorite: false,
      order,
      config: { durationSeconds: 30, soundEnabled: true },
      items: [
        { id: `i-${Date.now()}-1`, title: 'Mục nội dung 1', detail: 'Chỉnh sửa tự do nội dung hiển thị.' },
        { id: `i-${Date.now()}-2`, title: 'Mục nội dung 2', detail: 'Thêm, xóa hoặc đảo ngẫu nhiên bất kỳ lúc nào.' }
      ]
    };
  },

  renderPlay(container, game, onExit) {
    let idx = 0;
    let paused = false;

    const { bodyEl } = mountStageShell(container, {
      title: game.title,
      controls: { fullscreen: true, pause: true, reset: true, sound: true },
      onExit,
      onReset: () => {
        idx = 0;
        renderSlide();
      },
      onTogglePause: (val) => {
        paused = val;
        renderSlide();
      }
    });

    function renderSlide() {
      const items = game.items || [];
      if (items.length === 0) {
        bodyEl.innerHTML = `<p style="text-align:center;padding:48px;color:var(--text-muted);">Chưa có mục nội dung nào. Hãy mở phần Chỉnh sửa để thêm nội dung.</p>`;
        return;
      }
      const cur = items[idx % items.length];
      bodyEl.innerHTML = `
        <div style="text-align:center;padding:clamp(24px, 4vw, 48px) 16px;max-width:680px;margin:0 auto;">
          <div style="font-size:0.84rem;color:var(--accent-gold);margin-bottom:10px;">
            Mục ${idx + 1} / ${items.length} ${paused ? '· Đang tạm dừng' : ''}
          </div>
          <h3 style="font-family:var(--font-heading);font-size:clamp(1.5rem, 3vw, 2.1rem);margin-bottom:14px;">${cur.title}</h3>
          <p style="font-size:1.04rem;color:var(--text-secondary);margin-bottom:28px;">${cur.detail || ''}</p>
          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
            <button class="icon-action-btn" id="prevItemBtn" type="button">Trước</button>
            <button class="card-play-btn" id="nextItemBtn" type="button" style="width:auto;padding:0 26px;">Tiếp theo</button>
          </div>
        </div>
      `;
      bodyEl.querySelector('#prevItemBtn').onclick = () => {
        if (paused) return;
        idx = (idx - 1 + items.length) % items.length;
        renderSlide();
      };
      bodyEl.querySelector('#nextItemBtn').onclick = () => {
        if (paused) return;
        idx = (idx + 1) % items.length;
        renderSlide();
      };
    }

    renderSlide();
    return () => {};
  },

  async renderEditor(container, game, onSave, onCancel) {
    const draft = JSON.parse(JSON.stringify(game));
    const existingGames = await getAllGames();

    function render() {
      container.innerHTML = `
        <section class="stage-shell">
          <div class="stage-header">
            <h2 style="font-family:var(--font-heading);font-size:1.45rem;">Chỉnh sửa trò chơi</h2>
            <div class="stage-controls">
              <button class="icon-action-btn" id="edCancelBtn" type="button">${ICONS.arrowLeft} <span>Hủy</span></button>
              <button class="card-play-btn" id="edSaveBtn" type="button" style="width:auto;padding:0 20px;height:36px;">${ICONS.check} <span>Lưu thay đổi</span></button>
            </div>
          </div>

          <div class="editor-grid">
            <div style="min-width:0;">
              <label for="edTitle" style="display:block;font-size:0.85rem;color:var(--text-muted);margin-bottom:6px;">Tên trò chơi</label>
              <input id="edTitle" type="text" value="${draft.title.replace(/"/g, '&quot;')}" class="editor-input" style="width:100%;margin-bottom:18px;" />

              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                <span style="font-size:0.9rem;font-weight:600;">Danh sách mục nội dung (${draft.items.length})</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button class="icon-action-btn" id="edShuffleBtn" type="button">${ICONS.shuffle} <span>Đảo ngẫu nhiên</span></button>
                  <button class="icon-action-btn" id="edAddItemBtn" type="button">${ICONS.plus} <span>Thêm mục</span></button>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:10px;">
                ${draft.items.map((it, i) => `
                  <div class="editor-item-row">
                    <input data-field="title" data-idx="${i}" value="${it.title.replace(/"/g, '&quot;')}" class="editor-input" style="flex:1 1 140px;" placeholder="Tiêu đề mục" />
                    <input data-field="detail" data-idx="${i}" value="${(it.detail || '').replace(/"/g, '&quot;')}" class="editor-input" style="flex:1.6 1 180px;" placeholder="Nội dung chi tiết" />
                    <button class="card-icon-btn ed-del-item" data-idx="${i}" type="button" title="Xóa mục">${ICONS.trash}</button>
                  </div>
                `).join('')}
              </div>
            </div>

            <div id="edCoverPickerMount" style="min-width:0;"></div>
          </div>
        </section>
      `;

      container.querySelector('#edCancelBtn').onclick = onCancel;
      container.querySelector('#edSaveBtn').onclick = () => onSave(draft);
      container.querySelector('#edTitle').oninput = (e) => { draft.title = e.target.value; };
      container.querySelector('#edShuffleBtn').onclick = () => {
        draft.items.sort(() => Math.random() - 0.5);
        render();
      };
      container.querySelector('#edAddItemBtn').onclick = () => {
        draft.items.push({ id: `i-${Date.now()}`, title: `Mục nội dung ${draft.items.length + 1}`, detail: '' });
        render();
      };
      container.querySelectorAll('input[data-field]').forEach(inp => {
        inp.oninput = (e) => {
          draft.items[Number(inp.dataset.idx)][inp.dataset.field] = e.target.value;
        };
      });
      container.querySelectorAll('.ed-del-item').forEach(btn => {
        btn.onclick = () => {
          draft.items.splice(Number(btn.dataset.idx), 1);
          render();
        };
      });

      renderCoverPicker(container.querySelector('#edCoverPickerMount'), {
        currentRef: draft.coverRef || sampleShellModule.defaultCoverRef,
        defaultRef: sampleShellModule.defaultCoverRef,
        existingGames,
        onSelect: (newRef) => {
          draft.coverRef = newRef;
        }
      });
    }

    render();
  }
};
