/* ===== Hank 공통 화면 틀 =====
   왼쪽 메뉴와 위쪽 검색줄은 모든 페이지에 똑같이 들어가서, 여기 한 곳에서만 고치면 됩니다.
   메뉴 이름이나 순서를 바꾸려면 아래 MENU 목록만 고치세요. */
const MENU = [
  { id: 'home',      label: '홈',         href: 'home.html',         icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { id: 'seniors',   label: '선배 찾기',   href: 'seniors.html',      icon: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 11l2 2 4-4"/>' },
  { id: 'board',     label: '질문 게시판', href: 'board.html',        icon: '<path d="M4 5h16v11H8l-4 4z"/>' },
  { id: 'threads',   label: '진로 타래',   href: 'threads.html',      icon: '<circle cx="12" cy="12" r="8"/><path d="M5 10c4-3 10-2 14 2"/><path d="M5 15c4-3 10-2 14 2"/>' },
  { id: 'mine',      label: '내 질문',     href: 'my-questions.html', icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', badge: 2 },
  { id: 'favorites', label: '관심 선배',   href: 'favorites.html',    icon: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>' },
  { id: 'profile',   label: '내 프로필',   href: 'profile.html',      icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>' },
];

// 로그인한 나 (boot.js 가 로그인을 확인한 뒤에 이 파일을 실행해요)
const ME = Hank.me() || { nickname: '손님', type: 'student', jobs: [], fields: [], certs: [], careers: [] };

// 메뉴 숫자: 졸업생은 답을 기다리는 비공개 질문, 재학생은 내 질문에 달린 답변 수
(function () {
  const qs = Hank.questions();
  const mine = MENU.find((m) => m.id === 'mine');
  mine.badge = ME.type === 'alumni'
    ? qs.filter((q) => q.kind === 'private' && q.to === ME.id && !q.answers.some((a) => !a.hidden)).length
    : 0;
})();

// 알림: 최근 7일 동안 내 질문에 달린 답변
function myNotice() {
  const recent = Hank.questions().filter((q) => q.owner === ME.id)
    .flatMap((q) => q.answers.filter((a) => !a.hidden && a.by !== ME.id && Hank.daysSince(a.created) < 7).map((a) => ({ q, a })));
  if (!recent.length) return '새 알림이 없어요';
  const { q, a } = recent[recent.length - 1];
  return `${Hank.nick(a.by)} 선배가 '${q.title}'에 답했어요${recent.length > 1 ? ` 외 ${recent.length - 1}개` : ''}`;
}

(function () {
  const side = document.getElementById('side');
  const current = side ? side.dataset.page : '';
  const svg = (inner) => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

  if (side) {
    side.setAttribute('aria-label', '주 메뉴');
    side.innerHTML = `
      <a class="brand" href="home.html"><img src="assets/logo.svg" alt="Hank 로고: 한 실로 이어진 두 사람"><span>Hank</span></a>
      <div class="menu">
        ${MENU.map((m) => `<a class="nav${m.id === current ? ' on' : ''}" href="${m.href}"${m.id === current ? ' aria-current="page"' : ''}>${svg(m.icon)}${m.label}${m.badge ? `<span class="badge">${m.badge}</span>` : ''}</a>`).join('')}
      </div>
      <svg class="side-thread" aria-hidden="true" viewBox="0 0 200 400" preserveAspectRatio="none"><path d="M30 0 C 10 80, 60 120, 40 200 S 10 320, 60 400" fill="none" stroke="#EE6A24" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 7"/></svg>
      <div class="side-foot">
        <a class="admin" href="index.html">처음 화면 보기</a>
        ${Hank.isStaff() ? '<a class="admin" href="admin.html">관리자 (진로국·교수님)</a>' : ''}
        <a class="admin" href="#" id="logout">${Hank.isDemo() ? '예시 둘러보기 끝내기' : '로그아웃'}</a>
      </div>`;
  }

  const top = document.getElementById('top');
  if (top) {
    top.className = 'top';
    top.innerHTML = `
      <form class="search" role="search" action="seniors.html">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6A5648" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" name="q" placeholder="닉네임, 직무, 키워드로 선배를 찾아보세요" aria-label="검색">
      </form>
      <button type="button" class="icon-btn" aria-label="알림" data-toast="${Hank.esc(myNotice())}">${svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}</button>
      <a class="me-link" href="profile.html" aria-label="내 프로필">${Hank.avatar(ME, 46)}</a>`;
    if (Hank.isDemo()) top.insertAdjacentHTML('afterend', `<div class="demo-bar">예시 화면이에요. 모든 사람과 질문은 <b>가상 정보</b>이고, 아무것도 저장되지 않아요. <a href="index.html#join" id="demo-join">가입하고 진짜 실 잇기</a></div>`);
  }

  // 아래쪽에 잠깐 뜨는 안내 문구
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let timer;
  window.showToast = function (msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2600);
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('#logout')) { e.preventDefault(); const demo = Hank.isDemo(); Hank.logout().then(() => location.href = demo ? 'index.html' : 'login.html'); return; }
    if (e.target.closest('#demo-join')) Hank.endDemo();
    const t = e.target.closest('[data-toast]');
    if (t) { e.preventDefault(); showToast(t.dataset.toast); }
    // 관심 선배 하트 버튼
    const h = e.target.closest('.heart');
    if (h) {
      const on = Hank.toggleFav(h.dataset.id);
      h.setAttribute('aria-pressed', on);
      showToast(on ? '관심 선배에 담았어요' : '관심 선배에서 뺐어요');
    }
  });

  // 탭/칩 필터: data-filter 버튼을 누르면 같은 그룹의 data-tags 항목만 보여 줌
  document.querySelectorAll('[data-filter-group]').forEach((group) => {
    group.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      const target = document.getElementById(group.dataset.filterGroup);
      group.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', x === b));
      const f = b.dataset.filter;
      target.querySelectorAll('[data-tags]').forEach((li) => li.classList.toggle('hidden', f !== 'all' && !li.dataset.tags.split('|').includes(f)));
    });
  });

  // 화면에 들어오면 슝 하고 나타나는 효과
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.15 }) : null;
  window.watchReveal = (root = document) => root.querySelectorAll('.reveal:not(.in)').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', () => watchReveal()); else watchReveal();
})();

// 선배 한 줄 (홈, 선배 찾기, 관심 선배에서 같이 씀)
function seniorRow(m, opts = {}) {
  const shared = Hank.sharedThreads(ME, m);
  const fav = Hank.favs().includes(m.id);
  return `<li data-tags="${Hank.esc(Hank.tagsOf(m).join('|'))}" class="reveal"><div class="senior">
    ${Hank.avatar(m)}
    <div class="info"><div><span class="name">${Hank.esc(m.nickname)}</span> <span class="meta">${Hank.esc(m.job || '')}${m.gradYear ? ' · ' + m.gradYear + '년 졸업' : ''}</span></div>
      <div class="meta">${Hank.esc(m.topics || '')}</div>
      ${shared.length ? `<div class="shared">${threadIcon()}<span>나와 이어진 실 ${shared.length}가닥</span>${shared.slice(0, 4).map((s) => `<span class="mini-tag">${Hank.esc(s)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="count">이어 준 실<b>${m.threads || 0}</b></div>
    ${opts.heart === false ? '' : `<button type="button" class="heart" data-id="${m.id}" aria-pressed="${fav}" aria-label="관심 선배에 담기"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg></button>`}
    <a class="btn line sm" href="board.html?to=${m.id}#ask">질문하기</a>
  </div></li>`;
}
function threadIcon() {
  return '<svg aria-hidden="true" width="22" height="12" viewBox="0 0 22 12"><path d="M1 8 C 5 1, 9 11, 13 5 S 19 2, 21 6" fill="none" stroke="#EE6A24" stroke-width="1.6" stroke-linecap="round"/></svg>';
}
