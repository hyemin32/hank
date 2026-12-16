/* ===== Hank 공통 화면 틀 =====
   왼쪽 메뉴와 위쪽 검색줄은 모든 페이지에 똑같이 들어가서, 여기 한 곳에서만 고치면 됩니다.
   메뉴 이름이나 순서를 바꾸려면 아래 MENU 목록만 고치세요. */
const MENU = [
  { id: 'home',      label: '홈',         href: 'home.html',         icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { id: 'seniors',   label: '실 잇기', sub: '선배·동문 찾기',   href: 'seniors.html',      icon: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 11l2 2 4-4"/>' },
  { id: 'threads',   label: '진로 타래',   href: 'threads.html',      icon: '<circle cx="12" cy="12" r="8"/><path d="M5 10c4-3 10-2 14 2"/><path d="M5 15c4-3 10-2 14 2"/>' },
  { id: 'board',     label: '질문 게시판', href: 'board.html',        icon: '<path d="M4 5h16v11H8l-4 4z"/>' },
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
        ${MENU.map((m) => `<a class="nav${m.id === current ? ' on' : ''}" href="${m.href}"${m.id === current ? ' aria-current="page"' : ''}>${svg(m.icon)}<span class="nav-label">${m.label}${m.sub ? `<small>${m.sub}</small>` : ''}</span>${m.badge ? `<span class="badge">${m.badge}</span>` : ''}</a>`).join('')}
      </div>
      <svg class="side-thread" aria-hidden="true" viewBox="0 0 200 400" preserveAspectRatio="none"><path d="M30 0 C 10 80, 60 120, 40 200 S 10 320, 60 400" fill="none" stroke="#EE6A24" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 7"/></svg>
      <div class="side-foot">
        <button type="button" class="suggest-btn" id="suggest-btn">💡 개선 제안하기</button>
        ${Hank.isDemo() ? '' : '<a class="admin" href="index.html">처음 화면 보기</a>'}
        ${Hank.isStaff() ? '<a class="admin" href="admin.html">관리자 (진로국·교수님)</a>' : ''}
        <a class="admin" href="#" id="logout">${Hank.isDemo() ? '예시 둘러보기 끝내기' : '로그아웃'}</a>
        <p class="credit"><span class="beta">베타 테스트</span><span class="nowrap">개발: 2026 P-프로젝트 2조</span><br>(김채원 서혜민 오유민 이경진 이현명)</p>
      </div>`;
  }

  const top = document.getElementById('top');
  if (top) {
    top.className = 'top';
    // 홈은 검색창 없이 알림·프로필만 (data-search="off")
    top.innerHTML = (top.dataset.search === 'off' ? '' : `
      <form class="search" role="search" action="seniors.html">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6A5648" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" name="q" placeholder="닉네임, 직무, 키워드로 실 이을 사람을 찾아보세요" aria-label="검색">
      </form>`) + `
      <div class="bell-wrap">
        <button type="button" class="icon-btn bell" id="bell" aria-label="알림 모아보기" aria-expanded="false" aria-controls="bell-panel">${svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}${hasNewNotice() ? '<span class="dot" aria-label="새 알림"></span>' : ''}</button>
        <div class="bell-panel hidden" id="bell-panel" role="region" aria-label="알림">
          <div class="bell-head"><b>알림</b><span class="muted small">최근 30일</span></div>
          <ul>${NOTICES.length ? NOTICES.slice(0, 30).map((n) => `<li class="n-${n.kind}"><a href="${n.href}"><span class="n-ico" aria-hidden="true">${n.kind === 'thanks' ? '🧶' : n.kind === 'ask' ? '✉' : n.kind === 'match' ? '🔔' : '💬'}</span><span><span class="n-text">${Hank.esc(n.text)}</span><span class="muted small">${Hank.esc(n.when)}</span></span></a></li>`).join('') : '<li class="empty">아직 알림이 없어요. 질문에 답이 달리거나, 1:1 질문이 오거나, 내 관심사와 관련된 공개 질문이 올라오면 여기에 모여요.</li>'}</ul>
        </div>
      </div>
      <a class="me-link" href="profile.html" aria-label="내 프로필">${Hank.avatar(ME, 46)}</a>`;
    if (Hank.isDemo()) top.insertAdjacentHTML('afterend', Hank.demoBar());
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
      f.innerHTML = `<div class="thanks-note">${Hank.yarn('#EE6A24', 64)}<h2>감사합니다!</h2><p class="muted">보내 주신 의견은 Hank를 고치는 데 꼭 쓸게요.${Hank.isDemo() ? '<br>(예시 화면이라 실제 Hank에는 보내지지 않았어요. 위쪽에서 ‘진로국 관리자’로 바꾸면 들어온 제안을 볼 수 있어요)' : ''}</p><div class="step-btns"><button type="button" class="btn" data-x>닫기</button></div></div>`;
      f.querySelector('[data-x]').onclick = () => { dlg.close(); dlg.remove(); };
    });
    dlg.showModal();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#suggest-btn')) { openSuggest(); return; }
    if (e.target.closest('#logout')) { e.preventDefault(); const demo = Hank.isDemo(); Hank.logout().then(() => location.href = demo ? 'index.html' : 'login.html'); return; }
    const t = e.target.closest('[data-toast]');
    if (t) { e.preventDefault(); showToast(t.dataset.toast); }
    // 사람 카드·줄을 누르면 자세한 프로필 창 (안의 버튼·링크를 누른 건 빼고)
    const card = e.target.closest('[data-person]');
    if (card && !e.target.closest('button, a')) { openPerson(card.dataset.person); return; }
    // 관심 선배 하트 버튼
    const h = e.target.closest('.heart');
    if (h) {
      const on = Hank.toggleFav(h.dataset.id);
      h.setAttribute('aria-pressed', on);
      showToast(on ? '관심 선배에 담았어요' : '관심 선배에서 뺐어요');
    }
  });

  document.addEventListener('keydown', (e) => {
    const card = e.target.closest && e.target.closest('[data-person]');
    if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPerson(card.dataset.person); }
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

// 이 사람의 직무 1차 분류들 (예: ['공무원', '사기업'])
const catsOf = (m) => [...new Set([...(m.jobs || []), m.job].map((j) => jobCat(j)).filter(Boolean).map((c) => c.title))];
// 선배 한 줄 (홈, 실 잇기, 관심 목록에서 같이 씀)
function seniorRow(m, opts = {}) {
  const shared = Hank.sharedThreads(ME, m);
  const fav = Hank.favs().includes(m.id);
  return `<li data-person="${m.id}" tabindex="0" data-tags="${Hank.esc(Hank.tagsOf(m).concat(m.job || [], catsOf(m), m.type === 'alumni' ? '졸업생' : '재학생').join('|'))}" data-search="${Hank.esc(Hank.norm([m.nickname, m.job, m.topics, m.grade, Hank.badgeOf(m), majorText(m), ...Hank.tagsOf(m)].join(' ')))}" class="reveal"><div class="senior">
    ${Hank.avatar(m)}
    <div class="info"><div><span class="name">${Hank.esc(m.nickname)}</span> <span class="who-badge">${Hank.esc(Hank.badgeOf(m))}</span> <span class="meta">${m.type === 'alumni' ? Hank.esc(m.job || '') + (m.gradYear ? ' · ' + m.gradYear + '년 졸업' : '') : Hank.esc(m.grade || '') + ((m.jobs || []).length ? ' · 관심: ' + Hank.esc(m.jobs.slice(0, 2).join(', ')) : '')}</span></div>
      <div class="meta">${Hank.esc(m.type === 'alumni' ? m.topics || '' : '')}</div>
      ${majorText(m) ? `<div class="meta">🎓 ${Hank.esc(majorText(m))}</div>` : ''}
      ${careerBrief(m)}
      ${shared.length ? `<div class="shared">${threadIcon()}<span>나와 이어진 실 ${shared.length}가닥</span>${shared.slice(0, 4).map((s) => `<span class="mini-tag">${Hank.esc(s)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="count" title="이번 학기 질문·답변 참여도 (답변 ${m.threads || 0}개)">이번 학기 실타래<b>${m.points || 0}</b></div>
    ${opts.heart === false ? '' : `<button type="button" class="heart" data-id="${m.id}" aria-pressed="${fav}" aria-label="관심 선배에 담기"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg></button>`}
    <a class="btn line sm" href="board.html?to=${m.id}#ask">질문하기</a>
  </div></li>`;
}
// 대표 경력 1~2개 한 줄 (카드·목록). 자세한 경력은 카드를 누르면 열리는 프로필 창에서 봐요.
function careerBrief(m, n = 2) {
  const list = Hank.careersFor(m).filter((c) => c.open);
  if (!list.length) return '';
  return `<div class="p-career" title="${Hank.esc(list.map(careerLine).join(' / '))}"><span aria-hidden="true">💼</span> ${list.slice(0, n).map((c) => Hank.esc(careerLine(c))).join(' · ')}${list.length > n ? ` <span class="muted">외 ${list.length - n}</span>` : ''}</div>`;
}
// 경력 카드 모음 (프로필 창): 아이콘 + 기관명·활동 이름 + 기간, 누르면 자세히
function careerGrid(list) {
  return `<div class="c-grid">${list.map((c, i) => careerTile(c, `data-cshow="${i}"`)).join('')}</div>`;
}
function openCareerDetail(c) {
  const E = Hank.esc;
  const dlg = document.createElement('dialog');
  dlg.className = 'modal career-detail';
  dlg.innerHTML = `<div class="form"><button type="button" class="pd-x" data-x aria-label="닫기">×</button>
    <div class="cd-head" style="--cc:${careerColor(c.type)}"><span class="c-ico big" aria-hidden="true">${careerIcon(c.type)}</span><div><span class="c-type">${E(c.type)}</span>${c.open === false ? ' <span class="lock">🔒 비공개</span>' : ''}<h2>${E(c.org || c.type)}</h2></div></div>
    <p class="muted">${E(careerPeriod(c) || '기간을 적지 않았어요')}</p>
    ${c.desc ? `<p>${E(c.desc)}</p>` : '<p class="muted small">한 줄 설명이 없어요.</p>'}
    ${c.open === false ? '<p class="note">비공개 경력은 본인과 진로국·교수님·조교에게만 보여요.</p>' : ''}</div>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}
function threadIcon() {
  return '<svg aria-hidden="true" width="22" height="12" viewBox="0 0 22 12"><path d="M1 8 C 5 1, 9 11, 13 5 S 19 2, 21 6" fill="none" stroke="#EE6A24" stroke-width="1.6" stroke-linecap="round"/></svg>';
}


/* ===== 실 잇기: 사람 카드, 자세한 프로필 창, 진로 타래 ===== */
const heartBtn = (m, small) => `<button type="button" class="heart${small ? ' sm' : ''}" data-id="${m.id}" aria-pressed="${Hank.favs().includes(m.id)}" aria-label="관심 목록에 담기"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg></button>`;
const personMeta = (m) => m.type === 'alumni'
  ? [m.job, m.gradYear ? m.gradYear + '년 졸업' : ''].filter(Boolean).join(' · ')
  : [m.grade, (m.jobs || []).length ? '관심: ' + m.jobs.slice(0, 2).join(', ') : ''].filter(Boolean).join(' · ');

// 실 잇기 카드 한 장 (미리 보기 프로필)
function personCard(m) {
  const shared = Hank.sharedThreads(ME, m);
  const tags = Hank.tagsOf(m);
  const chips = (shared.length ? shared : tags).slice(0, 3);
  return `<li class="p-card reveal" data-person="${m.id}" tabindex="0" aria-label="${Hank.esc(m.nickname)} 프로필 자세히 보기"
    data-tags="${Hank.esc(tags.concat(m.job || [], catsOf(m), m.type === 'alumni' ? '졸업생' : '재학생').join('|'))}"
    data-search="${Hank.esc(Hank.norm([m.nickname, m.job, m.topics, m.grade, Hank.badgeOf(m), majorText(m), ...tags].join(' ')))}">
    <div class="p-top">${Hank.avatar(m, 72)}</div>
    <div class="p-name">${Hank.esc(m.nickname)}</div>
    <div class="who-badge">${Hank.esc(Hank.badgeOf(m))}</div>
    <div class="p-meta">${Hank.esc(personMeta(m)) || '&nbsp;'}</div>
    ${majorText(m) ? `<div class="p-major">🎓 ${Hank.esc(majorText(m))}</div>` : ''}
    ${m.type === 'alumni' && m.topics ? `<div class="p-topics"><span>답해 줄 수 있는 주제</span>${Hank.esc(m.topics)}</div>` : ''}
    ${careerBrief(m)}
    <div class="p-chips">${shared.length ? `<span class="p-shared">${threadIcon()}나와 이어진 실 ${shared.length}</span>` : ''}${chips.map((c) => `<span class="mini-tag" title="${Hank.esc(c)}">${Hank.esc(String(c).split(' · ').pop())}</span>`).join('')}</div>
    <div class="p-foot">
      <span class="p-thanks" title="이번 학기 실타래 (질문·답변 참여도)">🧶 <b>${m.points || 0}</b></span>
      ${heartBtn(m, true)}
      <a class="btn line xs" href="board.html?to=${m.id}#ask">질문하기</a>
    </div>
  </li>`;
}

// 진로 타래 단계 목록
function caseSteps(c) {
  const cat = CASE_CATEGORIES.find((t) => t.id === c.category) || CASE_CATEGORIES[0];
  return `<p class="muted small">${Hank.esc(cat.title)}${c.job ? ' · ' + Hank.esc(c.job) : ''}</p><ol class="steps" style="--c:${cat.color}">${c.steps.map((x) => `<li>${Hank.esc(x)}</li>`).join('')}</ol>`;
}

// 자세한 프로필 창 (가입할 때 적은 내용 + 진로 타래 보러가기)
function openPerson(id) {
  const m = Hank.member(id);
  if (!m || !m.id || m.gone) return;
  const E = Hank.esc;
  const shared = Hank.sharedThreads(ME, m);
  const row = (label, list, text) => (list && list.length) || text
    ? `<div class="pd-row"><h3>${label}</h3>${(list || []).length ? `<div class="chips-static">${list.map((x) => `<span class="mini-tag${shared.includes(x) ? ' on' : ''}">${E(x)}</span>`).join('')}</div>` : ''}${text ? `<p>${E(text)}</p>` : ''}</div>` : '';
  const alumni = m.type === 'alumni';
  const dlg = document.createElement('dialog');
  dlg.className = 'modal wide person-modal';
  dlg.setAttribute('aria-label', m.nickname + ' 프로필');
  dlg.innerHTML = `<div class="pd">
    <button type="button" class="pd-x" data-x aria-label="닫기">×</button>
    <header class="pd-head">${Hank.avatar(m, 84)}<div>
      <h2>${E(m.nickname)} <span class="who-badge">${E(Hank.badgeOf(m))}</span></h2>
      <p class="muted">${E(personMeta(m))}</p>
      ${majorText(m) ? `<p class="pd-major">🎓 ${E(majorText(m))}</p>` : ''}
      <p class="pd-stats">🧶 이번 학기 실타래 <b>${m.points || 0}</b> · 답변 <b>${m.threads || 0}</b>${shared.length ? ` · ${threadIcon()} 나와 이어진 실 <b>${shared.length}</b>` : ''}</p>
    </div></header>
    ${alumni && m.topics ? `<div class="pd-row"><h3>후배에게 답해 줄 수 있는 주제</h3><p>${E(m.topics)}</p></div>` : ''}
    ${row(alumni ? '거쳐 온 직무' : '관심 직무', m.jobs)}
    ${row('관심 분야', m.fields)}
    ${row('가지고 있는 자격증', m.certs, m.certText)}
    ${(() => { const cl = Hank.careersFor(m); return cl.length ? `<div class="pd-row"><h3>경력 사항 <span class="muted small">${cl.length}개</span></h3>${careerGrid(cl)}<p class="note">카드를 누르면 자세한 내용이 보여요.</p>${cl.some((c) => !c.open) ? '<p class="note">🔒 비공개 경력은 본인과 진로국·교수님·조교에게만 보여요.</p>' : ''}</div>` : ''; })()}
    ${shared.length ? '<p class="note">주황색으로 칠해진 키워드는 나와 겹치는 실이에요.</p>' : ''}
    <div class="pd-case hidden" id="pd-case"></div>
    <div class="pd-btns">
      ${alumni ? '<button type="button" class="btn" id="pd-case-btn" aria-expanded="false">🧶 진로 타래 보러가기</button>' : ''}
      ${heartBtn(m)}
      ${m.id === ME.id ? '' : `<a class="btn line" href="board.html?to=${m.id}#ask">질문하기</a>`}
    </div>
  </div>`;
  document.body.appendChild(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.querySelector('[data-x]').onclick = close;
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });   // 바깥 누르면 닫기
  dlg.addEventListener('close', () => dlg.remove());
  const cl = Hank.careersFor(m);
  dlg.querySelectorAll('[data-cshow]').forEach((b) => { b.onclick = () => openCareerDetail(cl[+b.dataset.cshow]); });
  if (alumni) dlg.querySelector('#pd-case-btn').onclick = (e) => {
    const box = dlg.querySelector('#pd-case');
    const c = Hank.caseOf(m.id);
    box.innerHTML = `<h3>${E(m.nickname)}의 진로 타래</h3>` + (c ? caseSteps(c)
      : `<p class="muted">아직 진로 타래가 없어요. 진로 타래는 선택이라 쓰지 않은 사람도 있어요.${m.id !== ME.id ? ' 궁금한 점은 질문하기로 물어보세요.' : ''}</p>`);
    const open = box.classList.toggle('hidden') === false;
    e.currentTarget.setAttribute('aria-expanded', open);
    e.currentTarget.textContent = open ? '진로 타래 접기' : '🧶 진로 타래 보러가기';
    if (open) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  dlg.showModal();
}

// 익명 질문자 정보 창 (닉네임·학번 없이)
function openAskerCard(c) {
  const E = Hank.esc;
  const row = (label, list) => (list || []).length ? `<div class="pd-row"><h3>${label}</h3><div class="chips-static">${list.map((x) => `<span class="mini-tag">${E(x)}</span>`).join('')}</div></div>` : '';
  const alumni = c.type === 'alumni';
  const dlg = document.createElement('dialog');
  dlg.className = 'modal wide person-modal';
  dlg.innerHTML = `<div class="pd">
    <button type="button" class="pd-x" data-x aria-label="닫기">×</button>
    <header class="pd-head"><span class="avatar" style="width:84px;height:84px;flex-basis:84px;font-size:30px;background:#B9A898">?</span><div>
      <h2>익명으로 질문한 사람</h2>
      <p class="muted">${alumni ? '졸업생' + (c.job ? ' · ' + E(c.job) : '') : '재학생' + (c.grade ? ' · ' + E(c.grade) : '')}</p>
      <p class="note">익명 질문이라 닉네임은 보이지 않아요. 답할 때 참고할 수 있게 관심사만 보여 드려요.</p>
    </div></header>
    ${row(alumni ? '거쳐 온 직무' : '관심 직무', c.jobs)}${row('관심 분야', c.fields)}${row('가지고 있는 자격증', c.certs)}${row('경력 사항', c.careers)}
  </div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

/* 진로 타래 쓰기·고치기 칸 (진로 타래 화면과 내 프로필에서 같이 써요)
   학년별로 칸이 있고, 키워드처럼 짧게 적으면 돼요. 직무는 가입할 때 적은 '지금 직무'를 그대로 써요. */
const CASE_STAGES = ['1학년', '2학년', '3학년', '4학년', '졸업 후'];
function caseFormHTML(c) {
  const filled = {}; const extra = [];
  (c ? c.steps : []).forEach((st) => {
    const k = CASE_STAGES.find((x) => st.startsWith(x + ':'));
    if (k && !(k in filled)) filled[k] = st.slice(k.length + 1).trim(); else extra.push(st);
  });
  const ph = { '1학년': '예: 전공 기초, 학생회', '2학년': '예: 한국사 자격증, 컴활 1급', '3학년': '예: 공기업 체험형 인턴, 정책 공모전', '4학년': '예: NCS 스터디 6개월, 자소서 첨삭', '졸업 후': '예: 졸업 직후 최종 합격' };
  const guess = (jobCat(ME.job) || {}).id;
  const cat = c ? c.category : guess || 'etc';
  return `<label class="field">어느 타래에 엮을까요?<select name="category" required>${CASE_CATEGORIES.map((t) => `<option value="${t.id}"${t.id === cat ? ' selected' : ''}>${Hank.esc(t.title)} (${Hank.esc(t.hint)})</option>`).join('')}</select></label>
    <p class="note">직무는 가입할 때 적은 <b>${Hank.esc(ME.job || '지금 직무')}</b>로 들어가요. (내 프로필에서 바꿀 수 있어요)</p>
    <fieldset class="case-stages"><legend>걸어온 길 <span class="muted small">줄글 말고 키워드처럼 짧게, 쓰고 싶은 학년만 적어도 돼요</span></legend>
    ${CASE_STAGES.map((k) => `<label class="stage"><span>${k}</span><input name="st-${k}" maxlength="200" value="${Hank.esc(filled[k] || '')}" placeholder="${ph[k]}"></label>`).join('')}
    </fieldset>
    <label class="field">더 적고 싶은 것 (선택, 한 줄에 하나씩)<textarea name="extra" rows="2" placeholder="예: 휴학 1년 동안 어학연수">${Hank.esc(extra.join('\n'))}</textarea></label>`;
}
function readCaseForm(f) {
  const steps = CASE_STAGES.map((k) => [k, f['st-' + k].value.trim()]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)
    .concat(f.extra.value.split('\n').map((x) => x.trim()).filter(Boolean));
  return { category: f.category.value, job: ME.job || '기타', steps };
}
// 저장 (내 사례가 있으면 고치고, 없으면 새로 엮어요) → 성공하면 true
async function saveCaseForm(f) {
  const c = readCaseForm(f);
  if (!c.steps.length) { showToast('한 칸 이상 적어 주세요'); return false; }
  if (Hank.flagWords(c.steps.join(' ')).length) { showToast('부적절한 표현이나 연락처는 쓸 수 없어요'); return false; }
  const mine = Hank.caseOf(ME.id);
  try { if (mine) await Hank.updateCase(mine.id, c); else await Hank.addCase(c); } catch (ex) { showToast(ex.message); return false; }
  showToast(mine ? '진로 타래를 고쳤어요' : '진로 타래에 엮었어요');
  return true;
}

// 진로 타래를 아직 안 쓴 졸업생에게 권유 창 (로그인할 때마다 한 번, '다시 보지 않기' 가능)
(function () {
  if (!Hank.canWriteCase || !Hank.canWriteCase() || Hank.isDemo() || Hank.caseOf(ME.id)) return;
  if (/profile\.html|threads\.html/.test(location.pathname)) return;
  if (sessionStorage.getItem('hank.caseAsked') || localStorage.getItem('hank.caseNever.' + ME.id)) return;
  sessionStorage.setItem('hank.caseAsked', '1');
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  dlg.innerHTML = `<div class="thanks-note">${Hank.yarn('#EE6A24', 60)}
    <h2>선배님의 진로 타래를 남겨 주세요</h2>
    <p class="muted">가입할 때 적은 정보 말고, 학년별로 무엇을 준비했는지 키워드처럼 짧게 적는 칸이에요. 선택이지만, 후배들이 가장 궁금해하는 내용이에요.</p>
    <div class="step-btns"><button type="button" class="btn line" data-later>나중에</button><a class="btn" href="profile.html#case-card">지금 쓰기</a></div>
    <button type="button" class="link-btn small" data-never>다시 보지 않기</button></div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('[data-later]').onclick = () => dlg.close();
  dlg.querySelector('[data-never]').onclick = () => { localStorage.setItem('hank.caseNever.' + ME.id, '1'); dlg.close(); };
  dlg.addEventListener('close', () => dlg.remove());
  setTimeout(() => { if (!document.querySelector('dialog[open]')) dlg.showModal(); }, 600);
})();
