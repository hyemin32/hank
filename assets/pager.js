// 긴 목록 페이지 나누기 (질문 게시판, 내 질문, 관심 목록, 관리자 Q&A)
// 한 쪽에 10개, 11개부터는 다음 쪽. 아래에 ‹ 1 2 3 … ›
function pageNums(p, n) {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  const out = [1];
  const a = Math.max(2, Math.min(p - 1, n - 4)), b = Math.min(n - 1, Math.max(p + 1, 5));
  if (a > 2) out.push('…');
  for (let i = a; i <= b; i++) out.push(i);
  if (b < n - 1) out.push('…');
  out.push(n);
  return out;
}
function paginate(el, rows, empty, per = 10) {
  let nav = el.nextElementSibling && el.nextElementSibling.classList.contains('pager') ? el.nextElementSibling : null;
  if (!nav) { nav = document.createElement('nav'); nav.className = 'pager'; nav.setAttribute('aria-label', '페이지'); el.after(nav); }
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const show = (p, scroll) => {
    p = Math.min(Math.max(1, p), pages);
    el.innerHTML = rows.slice((p - 1) * per, p * per).join('') || empty;
    if (pages <= 1) { nav.innerHTML = ''; nav.hidden = true; }
    else {
      nav.hidden = false;
      nav.innerHTML = `<button type="button" class="pg-arrow" data-p="${p - 1}"${p === 1 ? ' disabled' : ''} aria-label="이전 페이지">‹</button>`
        + pageNums(p, pages).map((n) => (n === '…' ? '<span class="pg-gap">…</span>' : `<button type="button" data-p="${n}"${n === p ? ' aria-current="page"' : ''}>${n}</button>`)).join('')
        + `<button type="button" class="pg-arrow" data-p="${p + 1}"${p === pages ? ' disabled' : ''} aria-label="다음 페이지">›</button>`;
    }
    if (window.watchReveal) watchReveal(el);
    if (scroll) { const top = el.getBoundingClientRect().top + scrollY - 120; if (top < scrollY) scrollTo({ top, behavior: 'smooth' }); }
  };
  nav.onclick = (e) => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) show(+b.dataset.p, true); };
  show(1);
}
