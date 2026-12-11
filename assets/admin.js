/* ===== 관리자 페이지 (진로국·교수님) =====
   진로국: 모든 것 확인 + 신고 처리 + 방출
   교수님: 모든 것 확인 + 특강 섭외 검색 (방출은 진로국만) */
(function () {
  const { esc } = Hank;
  const main = document.getElementById('admin-main');
  // 진로국·교수님 계정이 아니면 들어올 수 없어요
  if (!Hank.isStaff()) {
    document.querySelector('.admin-tabs')?.classList.add('hidden');
    document.querySelector('.role')?.classList.add('hidden');
    main.innerHTML = '<h1>관리자만 볼 수 있어요</h1><p class="muted">진로국·교수님 계정으로 로그인해야 이 화면을 볼 수 있어요. 권한이 필요하면 운영진에게 알려 주세요.</p><p><a class="btn" href="home.html">학생 화면으로</a></p>';
    return;
  }
  let role = Hank.me().role === 'professor' ? 'prof' : 'career';
  document.querySelectorAll('[data-role]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.role === role));
  const today = new Date().toISOString().slice(0, 10);
  const run = async (job, ok) => { try { await job(); if (ok) showToast(ok); } catch (ex) { showToast(ex.message); } render(); };
  let tab = 'overview';
  let kwPicked = [];

  const typeName = (m) => (m.type === 'alumni' ? '졸업생' : '재학생');
  const who = (id) => { const m = Hank.member(id); return `${esc(m.nickname)}${m.name ? ` <span class="muted">(${esc(m.name)})</span>` : ''}`; };
  const tags = (list, on = []) => (list || []).map((t) => `<span class="mini-tag${on.includes(t) ? ' on' : ''}">${esc(t)}</span>`).join('');

  function badge() {
    const n = Hank.reports().filter((r) => r.status === 'new').length;
    const b = document.getElementById('r-badge');
    b.textContent = n || '';
    b.classList.toggle('hidden', !n);
  }

  // ---------- 한눈에 보기 ----------
  function overview() {
    const ms = Hank.members();
    const qs = Hank.questions();
    const newR = Hank.reports().filter((r) => r.status === 'new');
    const stale = qs.filter((q) => q.kind === 'private' && !q.hidden && Hank.daysSince(q.assigned) >= 7 && !q.answers.some((a) => !a.hidden));
    return `
      <h1>오늘의 Hank</h1>
      <div class="stats">
        <div class="stat-card"><b>${ms.filter((m) => m.type === 'student').length}</b><span>재학생</span></div>
        <div class="stat-card"><b>${ms.filter((m) => m.type === 'alumni').length}</b><span>졸업생</span></div>
        <div class="stat-card"><b>${qs.length}</b><span>질문</span></div>
        <div class="stat-card alert"><b>${newR.length}</b><span>처리 안 한 신고</span></div>
      </div>
      ${newR.length ? `<section><div class="sec-head"><h2>새 신고 알림</h2><button class="more link-btn" data-go="reports">신고 처리하러 가기</button></div>
        <ul class="list">${newR.map((r) => `<li><div class="q"><span class="pill ${r.auto ? 'move' : 'wait'}">${r.auto ? '자동 감지' : '회원 신고'}</span><div class="body"><span class="title">“${esc(r.text)}”</span><div class="sub">${who(r.target)} · ${esc(r.reason)} · ${esc(r.when)}</div></div></div></li>`).join('')}</ul></section>` : ''}
      <section><div class="sec-head"><h2>7일 미답변 비공개 질문 재배정</h2></div>
        <div class="table-box"><table><thead><tr><th>직무</th><th>질문</th><th>처음 받은 선배</th><th>기다린 날</th><th></th></tr></thead><tbody>
          ${stale.map((q) => `<tr><td>#${esc(q.tag)}</td><td>${esc(q.title)}</td><td>${q.to ? who(q.to) : '-'}</td><td>${Hank.daysSince(q.assigned)}일</td><td><button class="btn sm line" data-reassign="${q.id}">다른 선배에게</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">7일 넘게 기다리는 비공개 질문이 없어요</td></tr>'}
        </tbody></table></div></section>`;
  }

  // ---------- 회원 ----------
  function members() {
    return `
      <h1>회원</h1>
      <p class="muted">학생들끼리는 닉네임만 보이지만, 여기서는 이름·학번·연락처까지 확인할 수 있어요. 줄을 누르면 프로필 전체가 보여요.</p>
      <div class="admin-tools"><input type="search" id="m-q" placeholder="이름, 닉네임, 학번, 키워드 검색" aria-label="회원 검색">
        <div class="chips" id="m-type"><button class="chip" data-t="all" aria-pressed="true">전체</button><button class="chip" data-t="student" aria-pressed="false">재학생</button><button class="chip" data-t="alumni" aria-pressed="false">졸업생</button><button class="chip" data-t="banned" aria-pressed="false">방출됨</button></div></div>
      <div class="table-box"><table class="click-rows"><thead><tr><th>이름</th><th>닉네임</th><th>구분</th><th>학번</th><th>전화번호</th><th>직무·관심</th><th>가입일</th><th>상태</th></tr></thead><tbody id="m-rows"></tbody></table></div>`;
  }
  function memberRows() {
    const q = (document.getElementById('m-q')?.value || '').trim();
    const t = document.querySelector('#m-type [aria-pressed="true"]')?.dataset.t || 'all';
    const list = Hank.members().filter((m) => (t === 'all' || (t === 'banned' ? m.banned : m.type === t)) && (!q || [m.name, m.nickname, m.studentId, ...Hank.tagsOf(m)].join(' ').includes(q)));
    document.getElementById('m-rows').innerHTML = list.map((m) => `<tr data-id="${m.id}" tabindex="0"><td><b>${esc(m.name || '-')}</b></td><td>${esc(m.nickname)}${m.joined === today ? ' <span class="pill done">오늘 가입</span>' : ''}</td><td>${typeName(m)}</td><td>${esc(m.studentId || '-')}</td><td>${esc(m.phone || '-')}</td><td>${esc(m.job || (m.jobs || []).slice(0, 2).join(', '))}</td><td>${esc(m.joined || '-')}</td><td>${m.banned ? '<span class="pill move">방출</span>' : '<span class="pill wait">정상</span>'}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">찾는 회원이 없어요</td></tr>';
  }

  // ---------- Q&A ----------
  function qna() {
    return `<h1>Q&amp;A 전체</h1><p class="muted">공개·비공개 질문과 모든 답변을 확인할 수 있어요. 자동 감지로 숨겨진 답변도 보여요.</p>
      <ul class="list">${Hank.questions().map((q) => `<li><details class="case admin-q"><summary><span><span class="tag">#${esc(q.tag)}</span> ${esc(q.title)}</span><span class="muted small">${q.kind === 'private' ? '비공개 · ' : ''}${who(q.author)} · 답변 ${q.answers.length}</span></summary>
        ${q.body ? `<p class="q-body">${esc(q.body)}</p>` : ''}
        ${q.answers.map((a) => `<div class="admin-answer${a.hidden ? ' flagged' : ''}"><b>${who(a.by)}</b> <span class="muted small">${esc(a.when)}${a.hidden ? ' · 숨김 (학생에게 안 보임)' : ''}</span><p>${esc(a.text)}</p></div>`).join('') || '<p class="muted small">아직 답변 없음</p>'}
      </details></li>`).join('')}</ul>`;
  }

  // ---------- 신고 ----------
  function reports() {
    const rs = Hank.reports();
    const banned = Hank.banned();
    const card = (r) => {
      const m = Hank.member(r.target);
      return `<article class="report-card${r.status === 'new' ? ' new' : ''}">
        <div class="report-top"><span class="pill ${r.auto ? 'move' : 'wait'}">${r.auto ? '자동 감지' : '회원 신고'}</span><span class="muted small">${esc(r.when)}</span>${r.status !== 'new' ? `<span class="pill done">${r.status === 'banned' ? '방출 처리' : r.status === 'hidden' ? '답변 숨김' : '문제없음'}</span>` : ''}</div>
        <blockquote>${esc(r.text)}</blockquote>
        <div class="small">대상: <b>${esc(r.targetNick || m.nickname)}</b>${m.name ? ` (${esc(m.name)} · ${esc(m.studentId)} · ${esc(m.phone)})` : ''} · 사유: ${esc(r.reason)}${r.question ? ` · <a href="question.html?id=${r.question}" target="_blank">질문 보기</a>` : ''}${r.by && !r.auto ? ` · 신고한 사람: ${who(r.by)}` : ''}</div>
        ${r.status === 'new' ? `<div class="row-btns"><button class="btn sm line" data-r="${r.id}" data-act="ok">문제없음</button><button class="btn sm line" data-r="${r.id}" data-act="hidden">답변만 숨기기</button><button class="btn sm danger" data-r="${r.id}" data-act="ban" data-target="${esc(r.target)}"${role === 'prof' ? ' disabled title="방출은 진로국만 할 수 있어요"' : ''}>방출하기</button></div>${role === 'prof' ? '<p class="note">방출은 진로국만 할 수 있어요.</p>' : ''}` : ''}
      </article>`;
    };
    return `<h1>신고 처리</h1><p class="muted">부적절한 답변은 자동으로 감지되어 여기 떠요. 방출된 회원은 같은 학번으로 다시 가입할 수 없어요.</p>
      <div class="report-list">${rs.map(card).join('') || '<p class="muted">들어온 신고가 없어요</p>'}</div>
      <section><div class="sec-head"><h2>방출된 회원 (재가입 금지)</h2></div>
      <div class="table-box"><table><thead><tr><th>닉네임</th><th>이름</th><th>학번</th><th>방출일</th><th></th></tr></thead><tbody>
      ${banned.map((b) => `<tr><td>${esc(b.nickname)}</td><td>${esc(b.name || '-')}</td><td>${esc(b.studentId || '-')}</td><td>${esc(b.when)}</td><td>${role === 'career' && b.id ? `<button class="btn sm line" data-unban="${b.id}">방출 취소</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">아직 없어요</td></tr>'}
      </tbody></table></div></section>`;
  }

  // ---------- 특강 섭외 ----------
  function lecture() {
    const alumni = Hank.members().filter((m) => m.type === 'alumni' && !m.banned);
    const all = {};
    alumni.forEach((m) => Hank.tagsOf(m).concat(m.job || []).forEach((t) => { all[t] = (all[t] || 0) + 1; }));
    const cloud = Object.entries(all).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<button class="chip" data-kw="${esc(t)}" aria-pressed="${kwPicked.includes(t)}">${esc(t)} <small>${n}</small></button>`).join('');
    return `<h1>특강 섭외할 졸업생 찾기</h1><p class="muted">키워드를 누르거나 검색하면 맞는 졸업생이 많이 겹치는 순서로 보여요. 이름과 회사도 확인할 수 있어요.</p>
      <div class="admin-tools"><input type="search" id="l-q" placeholder="예: 공기업, 해외 경험, 정책연구" aria-label="졸업생 검색"></div>
      <div class="chips kw-cloud" id="l-cloud">${cloud}</div>
      <div class="lecture-grid" id="l-results"></div>`;
  }
  function lectureResults() {
    const q = (document.getElementById('l-q')?.value || '').trim();
    const want = kwPicked.concat(q ? [q] : []);
    const alumni = Hank.members().filter((m) => m.type === 'alumni' && !m.banned).map((m) => {
      const ts = Hank.tagsOf(m).concat(m.job || [], m.company || []);
      const hit = want.filter((w) => ts.some((t) => t.includes(w)));
      return { m, ts, hit };
    }).filter((x) => !want.length || x.hit.length).sort((a, b) => b.hit.length - a.hit.length || b.m.threads - a.m.threads);
    document.getElementById('l-results').innerHTML = alumni.map(({ m, hit }) => `<article class="lecture-card">
      <header>${Hank.avatar(m, 48)}<div><b>${esc(m.name)}</b> <span class="muted">· ${esc(m.nickname)}</span><div class="small">${esc(m.job)} · ${esc(m.company || '')} · ${m.gradYear}년 졸업</div></div></header>
      ${want.length ? `<div class="small strong">${hit.length}개 키워드 일치</div>` : ''}
      <div class="chips">${tags(Hank.tagsOf(m), hit.length ? Hank.tagsOf(m).filter((t) => want.some((w) => t.includes(w))) : [])}</div>
      <div class="small muted">이어 준 실 ${m.threads} · 답해 줄 수 있는 주제: ${esc(m.topics || '-')}</div>
      <div class="row-btns"><button class="btn sm line" data-profile="${m.id}">프로필 자세히</button><button class="btn sm" data-toast="${esc(m.nickname)}님을 특강 후보에 담았어요">특강 후보로 담기</button></div>
    </article>`).join('') || '<p class="muted">맞는 졸업생이 없어요. 키워드를 줄여 보세요.</p>';
  }

  // ---------- 프로필 자세히 ----------
  function profileDialog(id) {
    const m = Hank.member(id);
    const qs = Hank.questions();
    const asked = qs.filter((q) => q.author === id);
    const answered = qs.flatMap((q) => q.answers.filter((a) => a.by === id).map((a) => ({ q, a })));
    const dlg = document.createElement('dialog');
    dlg.className = 'modal wide';
    const row = (k, v) => (v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '');
    dlg.innerHTML = `<div class="form">
      <header class="dlg-head">${Hank.avatar(m, 64)}<div><h2>${esc(m.name || '-')} <span class="muted">· ${esc(m.nickname)}</span></h2><div class="small">${typeName(m)}${m.banned ? ' · <span class="pill move">방출</span>' : ''}</div></div></header>
      <table class="kv">${row('학번', esc(m.studentId))}${row('전화번호', esc(m.phone))}${row('학년', esc(m.grade))}${row('졸업 연도', m.gradYear)}${row('지금 직무', esc(m.job))}${row('회사·기관', esc(m.company))}${row('답할 수 있는 주제', esc(m.topics))}${row('가입일', esc(m.joined))}</table>
      ${[['관심 직무', m.jobs], ['관심 분야', m.fields], ['자격증', m.certs], ['경력', m.careers], ['줄글에서 찾은 키워드', [...new Set([...(m.keywords || []), ...(m.certKeywords || []), ...(m.careerKeywords || [])])]]].map(([k, v]) => (v && v.length ? `<div><div class="field-label">${k}</div><div class="chips">${tags(v)}</div></div>` : '')).join('')}
      ${m.certText ? `<div><div class="field-label">자격증 (줄글)</div><p class="small">${esc(m.certText)}</p></div>` : ''}
      ${m.careerText ? `<div><div class="field-label">경력 (줄글)</div><p class="small">${esc(m.careerText)}</p></div>` : ''}
      <div><div class="field-label">쓴 질문 ${asked.length} · 쓴 답변 ${answered.length}</div>
        ${asked.map((q) => `<p class="small">Q. ${esc(q.title)}</p>`).join('')}${answered.map(({ q, a }) => `<p class="small">A. ${esc(a.text)} <span class="muted">(${esc(q.title)})</span></p>`).join('')}</div>
      <div class="step-btns"><button class="btn line" data-close>닫기</button></div></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('[data-close]').onclick = () => { dlg.close(); dlg.remove(); };
    dlg.showModal();
  }

  function confirmBan(r, targetId) {
    const m = Hank.member(targetId);
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.innerHTML = `<form method="dialog" class="form"><h2>${esc(m.nickname)}님을 방출할까요?</h2>
      <p class="muted">${esc(m.name || '')} ${m.studentId ? '· ' + esc(m.studentId) : ''}<br>방출하면 Hank를 더 이상 쓸 수 없고, 같은 학번으로 다시 가입할 수 없어요.</p>
      <div class="step-btns"><button class="btn line" value="no">취소</button><button class="btn danger" value="yes">방출하기</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => {
      if (dlg.returnValue === 'yes') run(async () => { await Hank.setReportStatus(r, 'banned'); await Hank.ban(m); }, `${m.nickname}님을 방출했어요. 다시 가입할 수 없어요`);
      dlg.remove();
    });
    dlg.showModal();
  }

  function render() {
    main.innerHTML = { overview, members, qna, reports, lecture }[tab]();
    if (tab === 'members') memberRows();
    if (tab === 'lecture') lectureResults();
    badge();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) { tab = t.dataset.tab; document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', x === t)); render(); return; }
    const go = e.target.closest('[data-go]');
    if (go) { document.querySelector(`[data-tab="${go.dataset.go}"]`).click(); return; }
    const r = e.target.closest('[data-role]');
    if (r) { role = r.dataset.role; document.querySelectorAll('[data-role]').forEach((x) => x.setAttribute('aria-pressed', x === r)); if (role === 'prof') document.querySelector('[data-tab="lecture"]').click(); else render(); showToast(role === 'prof' ? '교수님 화면이에요. 특강 섭외 검색을 먼저 보여 드려요' : '진로국 화면이에요'); return; }
    const toast = e.target.closest('[data-toast]');
    if (toast) { showToast(toast.dataset.toast); return; }
    const mt = e.target.closest('#m-type .chip');
    if (mt) { document.querySelectorAll('#m-type .chip').forEach((x) => x.setAttribute('aria-pressed', x === mt)); memberRows(); return; }
    const row = e.target.closest('.click-rows tr[data-id]');
    if (row) { profileDialog(row.dataset.id); return; }
    const pf = e.target.closest('[data-profile]');
    if (pf) { profileDialog(pf.dataset.profile); return; }
    const kw = e.target.closest('[data-kw]');
    if (kw) { const k = kw.dataset.kw; kwPicked = kwPicked.includes(k) ? kwPicked.filter((x) => x !== k) : [...kwPicked, k]; kw.setAttribute('aria-pressed', kwPicked.includes(k)); lectureResults(); return; }
    const act = e.target.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'ban') { confirmBan(act.dataset.r, act.dataset.target); return; }
      run(() => Hank.setReportStatus(act.dataset.r, act.dataset.act), act.dataset.act === 'ok' ? '문제없음으로 처리했어요' : '답변을 숨겼어요');
      return;
    }
    const ub = e.target.closest('[data-unban]');
    if (ub) { run(() => Hank.unban(ub.dataset.unban), '방출을 취소했어요'); return; }
    const ra = e.target.closest('[data-reassign]');
    if (ra) { run(async () => { const to = await Hank.reassign(ra.dataset.reassign); showToast(to ? `${Hank.nick(to)} 선배에게 실을 다시 이었어요` : '넘길 선배가 없어요'); }); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'm-q') memberRows();
    if (e.target.id === 'l-q') lectureResults();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.click-rows tr')) profileDialog(e.target.dataset.id); });

  render();
})();
