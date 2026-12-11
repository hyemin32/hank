/* ===== Hank 공통 화면 틀 =====
   왼쪽 메뉴와 위쪽 검색줄은 모든 페이지에 똑같이 들어가서, 여기 한 곳에서만 고치면 됩니다.
   메뉴 이름이나 순서를 바꾸려면 아래 MENU 목록만 고치세요. */
const MENU = [
  { id: 'home',      label: '홈',         href: 'home.html',         icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { id: 'seniors',   label: '실 잇기',   href: 'seniors.html',      icon: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 11l2 2 4-4"/>' },
  { id: 'board',     label: '질문 게시판', href: 'board.html',        icon: '<path d="M4 5h16v11H8l-4 4z"/>' },
  { id: 'threads',   label: '진로 타래',   href: 'threads.html',      icon: '<circle cx="12" cy="12" r="8"/><path d="M5 10c4-3 10-2 14 2"/><path d="M5 15c4-3 10-2 14 2"/>' },
  { id: 'mine',      label: '내 질문',     href: 'my-questions.html', icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>' },
  { id: 'favorites', label: '관심 목록',   href: 'favorites.html',    icon: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>' },
  { id: 'profile',   label: '내 프로필',   href: 'profile.html',      icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>' },
];

// 로그인한 나 (boot.js 가 로그인을 확인한 뒤에 이 파일을 실행해요)
const ME = Hank.me() || { nickname: '손님', type: 'student', jobs: [], fields: [], certs: [], careers: [] };

// 알림: 마지막으로 종을 누른 뒤에 생긴 알림이 있으면 빨간 점을 보여 줘요
const NOTICES = Hank.notifications();
const SEEN_KEY = 'noticeSeen.' + (Hank.myId() || 'guest');
const hasNewNotice = () => NOTICES.some((n) => new Date(n.at) > new Date(Hank.read(SEEN_KEY, 0)));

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
        <button type="button" class="suggest-btn" id="suggest-btn">💡 개선 제안하기</button>
        <a class="admin" href="index.html">처음 화면 보기</a>
        ${Hank.isStaff() ? '<a class="admin" href="admin.html">관리자 (진로국·교수님)</a>' : ''}
        <a class="admin" href="#" id="logout">${Hank.isDemo() ? '예시 둘러보기 끝내기' : '로그아웃'}</a>
        <p class="credit"><span class="beta">베타 테스트</span> 개발: 2026 P-프로젝트 2조<br>(김채원 서혜민 오유민 이경진 이현명)</p>
      </div>`;
  }

  const top = document.getElementById('top');
  if (top) {
    top.className = 'top';
    top.innerHTML = `
      <form class="search" role="search" action="seniors.html">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6A5648" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" name="q" placeholder="닉네임, 직무, 키워드로 실 이을 사람을 찾아보세요" aria-label="검색">
      </form>
      <div class="bell-wrap">
        <button type="button" class="icon-btn bell" id="bell" aria-label="알림 모아보기" aria-expanded="false" aria-controls="bell-panel">${svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}${hasNewNotice() ? '<span class="dot" aria-label="새 알림"></span>' : ''}</button>
        <div class="bell-panel hidden" id="bell-panel" role="region" aria-label="알림">
          <div class="bell-head"><b>알림</b><span class="muted small">최근 30일</span></div>
          <ul>${NOTICES.length ? NOTICES.slice(0, 30).map((n) => `<li class="n-${n.kind}"><a href="${n.href}"><span class="n-ico" aria-hidden="true">${n.kind === 'thanks' ? '🧶' : n.kind === 'ask' ? '✉' : '💬'}</span><span><span class="n-text">${Hank.esc(n.text)}</span><span class="muted small">${Hank.esc(n.when)}</span></span></a></li>`).join('') : '<li class="empty">아직 알림이 없어요. 질문에 답이 달리거나, 실타래를 받으면 여기에 모여요.</li>'}</ul>
        </div>
      </div>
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

  // 종 버튼: 알림 창 열고 닫기
  const bell = document.getElementById('bell');
  const panel = document.getElementById('bell-panel');
  if (bell) {
    bell.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = panel.classList.toggle('hidden') === false;
      bell.setAttribute('aria-expanded', open);
      if (open) { Hank.write(SEEN_KEY, new Date().toISOString()); const d = bell.querySelector('.dot'); if (d) d.remove(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.bell-wrap')) { panel.classList.add('hidden'); bell.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.classList.contains('hidden')) { panel.classList.add('hidden'); bell.setAttribute('aria-expanded', 'false'); bell.focus(); } });
  }

  // 새 학기(3월·9월 첫 평일부터) 첫 로그인: 재학생에게 학년 확인
  if (Hank.needGradeCheck()) {
    const grades = PROFILE_SECTIONS.find((s) => s.id === 'basic').fields.find((f) => f.key === 'grade').options;
    const dlg = document.createElement('dialog');
    dlg.className = 'modal grade-check';
    dlg.innerHTML = `<form class="form" method="dialog">
      <div aria-hidden="true">${Hank.yarn('#EE6A24', 56)}</div>
      <h2>새 학기가 시작됐어요!</h2>
      <p class="muted">이번 학기 학년을 확인해 주세요. 맞는 선배를 찾는 데 써요.</p>
      <label class="field">이번 학기 학년<select name="grade" required>${grades.map((g) => `<option${g === ME.grade ? ' selected' : ''}>${Hank.esc(g)}</option>`).join('')}</select></label>
      <p class="note">졸업했다면 확인을 누른 뒤 <a href="profile.html#grad-card">내 프로필</a>에서 ‘졸업했어요’를 눌러 주세요.</p>
      <div class="step-btns"><button class="btn" value="ok">확인했어요</button></div>
    </form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('cancel', (e) => e.preventDefault());   // 꼭 확인하도록 Esc로 닫지 않아요
    dlg.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = dlg.querySelector('button'); btn.disabled = true;
      try { await Hank.confirmGrade(dlg.querySelector('select').value); } catch (ex) { showToast(ex.message); btn.disabled = false; return; }
      dlg.close(); dlg.remove();
      showToast('이번 학기 학년을 저장했어요');
    });
    dlg.showModal();
  }

  // 개선 제안하기: 개발자(2조)에게 바꾸면 좋을 점 보내기
  const PAGE_NAMES = Object.fromEntries(MENU.map((m) => [m.href, m.label]));
  function openSuggest() {
    const here = location.pathname.split('/').pop() || 'home.html';
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.innerHTML = `<form class="form" method="dialog">
      <h2>Hank를 더 좋게 만들어 주세요</h2>
      <p class="muted">불편했던 점, 바꾸면 좋을 내용, 있으면 좋겠는 기능을 자유롭게 적어 주세요. 개발한 2조에게 전달돼요.</p>
      <label class="field">어느 화면 이야기인가요?<select name="page">${MENU.map((m) => `<option${m.href === here ? ' selected' : ''}>${Hank.esc(m.label)}</option>`).join('')}<option${PAGE_NAMES[here] ? '' : ' selected'}>전체·기타</option></select></label>
      <label class="field">어떤 내용을 바꾸면 좋을까요?<textarea name="body" rows="5" maxlength="2000" required placeholder="예: 질문 게시판에서 직무별로 모아 볼 수 있으면 좋겠어요"></textarea></label>
      <div class="step-btns"><button type="button" class="btn line" data-x>닫기</button><button class="btn" value="send">보내기</button></div>
    </form>`;
    document.body.appendChild(dlg);
    const f = dlg.querySelector('form');
    dlg.querySelector('[data-x]').onclick = () => { dlg.close(); dlg.remove(); };
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!f.body.value.trim()) { showToast('바꾸면 좋을 내용을 적어 주세요'); return; }
      const b = f.querySelector('[value=send]'); b.disabled = true;
      try { await Hank.addSuggestion(f.page.value, f.body.value); } catch (ex) { showToast(ex.message); b.disabled = false; return; }
      f.innerHTML = `<div class="thanks-note">${Hank.yarn('#EE6A24', 64)}<h2>감사합니다!</h2><p class="muted">보내 주신 의견은 Hank를 고치는 데 꼭 쓸게요.${Hank.isDemo() ? '<br>(예시 화면이라 실제로 보내지지는 않았어요)' : ''}</p><div class="step-btns"><button type="button" class="btn" data-x>닫기</button></div></div>`;
      f.querySelector('[data-x]').onclick = () => { dlg.close(); dlg.remove(); };
    });
    dlg.showModal();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#suggest-btn')) { openSuggest(); return; }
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

// 선배 한 줄 (홈, 실 잇기, 관심 목록에서 같이 씀)
function seniorRow(m, opts = {}) {
  const shared = Hank.sharedThreads(ME, m);
  const fav = Hank.favs().includes(m.id);
  return `<li data-tags="${Hank.esc(Hank.tagsOf(m).concat(m.job || [], m.type === 'alumni' ? '졸업생' : '재학생').join('|'))}" data-search="${Hank.esc(Hank.norm([m.nickname, m.job, m.topics, m.grade, Hank.badgeOf(m), ...Hank.tagsOf(m)].join(' ')))}" class="reveal"><div class="senior">
    ${Hank.avatar(m)}
    <div class="info"><div><span class="name">${Hank.esc(m.nickname)}</span> <span class="who-badge">${Hank.esc(Hank.badgeOf(m))}</span> <span class="meta">${m.type === 'alumni' ? Hank.esc(m.job || '') + (m.gradYear ? ' · ' + m.gradYear + '년 졸업' : '') : Hank.esc(m.grade || '') + ((m.jobs || []).length ? ' · 관심: ' + Hank.esc(m.jobs.slice(0, 2).join(', ')) : '')}</span></div>
      <div class="meta">${Hank.esc(m.type === 'alumni' ? m.topics || '' : '')}</div>
      ${shared.length ? `<div class="shared">${threadIcon()}<span>나와 이어진 실 ${shared.length}가닥</span>${shared.slice(0, 4).map((s) => `<span class="mini-tag">${Hank.esc(s)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="count" title="답변 ${m.threads || 0}개">받은 실타래<b>${m.thanks || 0}</b></div>
    ${opts.heart === false ? '' : `<button type="button" class="heart" data-id="${m.id}" aria-pressed="${fav}" aria-label="관심 선배에 담기"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg></button>`}
    <a class="btn line sm" href="board.html?to=${m.id}#ask">질문하기</a>
  </div></li>`;
}
function threadIcon() {
  return '<svg aria-hidden="true" width="22" height="12" viewBox="0 0 22 12"><path d="M1 8 C 5 1, 9 11, 13 5 S 19 2, 21 6" fill="none" stroke="#EE6A24" stroke-width="1.6" stroke-linecap="round"/></svg>';
}
