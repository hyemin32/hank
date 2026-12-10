/* ===== Hank 공통 화면 틀 =====
   왼쪽 메뉴와 위쪽 검색줄은 모든 페이지에 똑같이 들어가서, 여기 한 곳에서만 고치면 됩니다.
   메뉴 이름이나 순서를 바꾸려면 아래 MENU 목록만 고치세요. */
const MENU = [
  { id: 'home',      label: '홈',         href: 'index.html',        icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { id: 'seniors',   label: '선배 찾기',   href: 'seniors.html',      icon: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 11l2 2 4-4"/>' },
  { id: 'board',     label: '질문 게시판', href: 'board.html',        icon: '<path d="M4 5h16v11H8l-4 4z"/>' },
  { id: 'threads',   label: '진로 타래',   href: 'threads.html',      icon: '<circle cx="12" cy="12" r="8"/><path d="M5 10c4-3 10-2 14 2"/><path d="M5 15c4-3 10-2 14 2"/>' },
  { id: 'mine',      label: '내 질문',     href: 'my-questions.html', icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', badge: 2 },
  { id: 'favorites', label: '관심 선배',   href: 'favorites.html',    icon: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>' },
  { id: 'profile',   label: '내 프로필',   href: 'profile.html',      icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>' },
];
const USER_INITIAL = '혜'; // 오른쪽 위 동그라미에 보이는 글자

(function () {
  const side = document.getElementById('side');
  const current = side ? side.dataset.page : '';
  const svg = (inner) => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

  if (side) {
    side.setAttribute('aria-label', '주 메뉴');
    side.innerHTML = `
      <a class="brand" href="index.html"><img src="assets/logo.svg" alt="Hank 로고: 한 실로 이어진 두 사람"><span>Hank</span></a>
      <div class="menu">
        ${MENU.map(m => `<a class="nav${m.id === current ? ' on' : ''}" href="${m.href}"${m.id === current ? ' aria-current="page"' : ''}>${svg(m.icon)}${m.label}${m.badge ? `<span class="badge">${m.badge}</span>` : ''}</a>`).join('')}
      </div>
      <a class="admin${current === 'admin' ? ' on' : ''}" href="admin.html">진로국 관리</a>`;
  }

  const top = document.getElementById('top');
  if (top) {
    top.className = 'top';
    top.innerHTML = `
      <form class="search" role="search" action="seniors.html">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6A5648" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" name="q" placeholder="선배, 직무, 질문을 검색해 보세요" aria-label="검색">
      </form>
      <button type="button" class="icon-btn" aria-label="알림" data-toast="새 알림: 선배 B님이 내 질문에 답변했어요">${svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}</button>
      <a class="me" href="profile.html" aria-label="내 프로필">${USER_INITIAL}</a>`;
  }

  // 아래쪽에 잠깐 뜨는 안내 문구 (예: "질문을 보냈어요")
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let timer;
  window.showToast = function (msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2400);
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toast]');
    if (t) { e.preventDefault(); showToast(t.dataset.toast); }
    // 관심 선배 하트 버튼
    const h = e.target.closest('.heart');
    if (h) {
      const on = h.getAttribute('aria-pressed') !== 'true';
      h.setAttribute('aria-pressed', on);
      showToast(on ? '관심 선배에 담았어요' : '관심 선배에서 뺐어요');
    }
  });

  // 탭/칩 필터: data-filter 버튼을 누르면 같은 그룹의 data-tags 항목만 보여 줌
  document.querySelectorAll('[data-filter-group]').forEach((group) => {
    const target = document.getElementById(group.dataset.filterGroup);
    group.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      group.querySelectorAll('[data-filter]').forEach(x => x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', x === b));
      const f = b.dataset.filter;
      target.querySelectorAll('[data-tags]').forEach(li => li.classList.toggle('hidden', f !== 'all' && !li.dataset.tags.split(' ').includes(f)));
    });
  });

  // 폼 제출 대신 안내 문구 (아직 실제 저장 기능 없음)
  document.querySelectorAll('form[data-demo]').forEach(f => f.addEventListener('submit', (e) => {
    e.preventDefault();
    showToast(f.dataset.demo);
    f.reset();
  }));
})();

// 위쪽 검색창에서 검색하면 선배 찾기 페이지에서 글자가 들어간 선배만 보여 줌
(function () {
  const q = new URLSearchParams(location.search).get('q');
  const list = document.getElementById('senior-list');
  if (!q || !list) return;
  document.querySelector('.search input').value = q;
  list.querySelectorAll('li').forEach(li => li.classList.toggle('hidden', !li.textContent.includes(q.trim())));
})();
