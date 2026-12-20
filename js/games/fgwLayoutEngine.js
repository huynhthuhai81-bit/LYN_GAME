// Balanced Adaptive Card Layout (Zero Hard Caps) + Viewport-Driven Pagination + FLIP 3-Pass Shuffle

/**
 * Computes optimal balanced rows/cols & uniform card size for actual available viewport area.
 * Never hard-codes per-N layouts and never caps card size when space is available.
 */
export function computeBalancedBoardLayout(totalCards, availW, availH) {
  const safeW = Math.max(240, Math.floor(availW || 960));
  const safeH = Math.max(180, Math.floor(availH || 420));
  const aspect = 3 / 4; // cardW / cardH = 0.75
  const gap = Math.round(Math.max(8, Math.min(20, Math.min(safeW, safeH) * 0.022)));
  const minReadableW = safeW < 900 ? 96 : 112;

  function solveForCount(n) {
    let best = null;
    for (let rows = 1; rows <= n; rows++) {
      const cols = Math.ceil(n / rows);
      const base = Math.floor(n / rows);
      const rem = n % rows;
      // Distribute evenly: first `rem` rows get `base + 1`, rest get `base` (e.g. 7 -> 4 + 3)
      const rowCounts = Array.from({ length: rows }, (_, r) => (r < rem ? base + 1 : base));
      const minInRow = rowCounts[rowCounts.length - 1];
      const imbalance = cols - minInRow;

      const maxW = (safeW - (cols - 1) * gap) / cols;
      const maxH = (safeH - (rows - 1) * gap) / rows;
      if (maxW <= 0 || maxH <= 0) continue;

      const cardW = Math.floor(Math.min(maxW, maxH * aspect));
      const cardH = Math.floor(cardW / aspect);
      const usedArea = n * cardW * cardH;
      const fillRatio = usedArea / (safeW * safeH);

      // Prefer largest readable cardW, balanced rows (imbalance <= 1), and high space utilization
      const score = cardW * (1 + fillRatio * 0.25) - (imbalance > 1 ? imbalance * 18 : 0);

      if (!best || score > best.score) {
        best = { rows, cols, rowCounts, cardW, cardH, gap, score };
      }
    }
    return best || { rows: 1, cols: n, rowCounts: [n], cardW: 140, cardH: 186, gap };
  }

  // First try fitting ALL cards on 1 screen
  const singleScreen = solveForCount(totalCards);
  if (singleScreen.cardW >= minReadableW || totalCards <= 4) {
    const fontPx = Math.max(15, Math.round(singleScreen.cardW * 0.115));
    return {
      ...singleScreen,
      perPage: totalCards,
      totalPages: 1,
      fontPx
    };
  }

  // Only paginate if actual viewport cannot display all cards at readable size
  let perPage = totalCards - 1;
  let pagedLayout = singleScreen;
  while (perPage > 4) {
    const candidate = solveForCount(perPage);
    if (candidate.cardW >= minReadableW) {
      pagedLayout = candidate;
      break;
    }
    perPage--;
  }
  const fontPx = Math.max(15, Math.round(pagedLayout.cardW * 0.115));
  return {
    ...pagedLayout,
    perPage,
    totalPages: Math.ceil(totalCards / perPage),
    fontPx
  };
}

/**
 * Performs 3 consecutive physical FLIP card-swapping passes (~1.75s total)
 * while truly permuting the secret items in `boardCards`.
 */
export async function runFlipShuffleAnimation(boardContainer, boardCards, onSwapData, onSound) {
  const passes = 3;
  const passDurationMs = 520;

  for (let p = 0; p < passes; p++) {
    const cardEls = Array.from(boardContainer.querySelectorAll('.fgw-card'));
    if (cardEls.length < 2) break;

    // 1. FIRST: Record current visual coordinates
    const firstRects = new Map();
    cardEls.forEach(el => {
      const key = el.dataset.itemKey;
      firstRects.set(key, el.getBoundingClientRect());
    });

    // 2. SWAP: Permute secret items & re-render order inside DOM
    onSwapData();
    if (onSound) onSound();

    // 3. LAST + INVERT: Measure new coordinates and invert back to old visual position
    const nextEls = Array.from(boardContainer.querySelectorAll('.fgw-card'));
    nextEls.forEach(el => {
      const key = el.dataset.itemKey;
      const first = firstRects.get(key);
      if (!first) return;
      const last = el.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      const tilt = ((Math.random() - 0.5) * 9).toFixed(1);
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${tilt}deg) scale(1.03)`;
      el.classList.add('is-flying');
    });

    // Force reflow
    boardContainer.getBoundingClientRect();

    // 4. PLAY: Smoothly animate to new slot
    nextEls.forEach(el => {
      el.style.transition = `transform ${passDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      el.style.transform = 'translate3d(0, 0, 0) rotate(0deg) scale(1)';
    });

    await new Promise(r => setTimeout(r, passDurationMs + 45));

    nextEls.forEach(el => {
      el.style.transition = '';
      el.style.transform = '';
      el.classList.remove('is-flying');
    });
  }
}
