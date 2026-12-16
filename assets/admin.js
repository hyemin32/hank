/* ===== 관리자 페이지 (진로국·교수님) =====
   진로국: 모든 것 확인 + 신고 처리 + 방출
   교수님: 모든 것 확인 + 특강 섭외 검색 (방출은 진로국만) */
(function () {
  const { esc } = Hank;
  const main = document.getElementById('admin-main');
  const ROLE_NAME = { career: '진로국', professor: '교수님', assistant: '조교' };
  const st = Hank.staff();
  const demo = Hank.isDemo();
  const out = document.getElementById('admin-logout');
  if (demo) {
    out.textContent = '예시 둘러보기 끝내기';
    document.querySelector('.admin-head').insertAdjacentHTML('afterend', Hank.demoBar());
  }
  out.onclick = (e) => { e.preventDefault(); Hank.logout().then(() => (location.href = demo ? 'index.html' : 'login.html')); };

  // ---------- 관리자 입장 확인 (로그인할 때마다) ----------
  if (!Hank.isStaff()) {
    document.querySelector('.admin-tabs')?.classList.add('hidden');
    const status = Hank.staffStatus();
    if (status === 'none') {
      main.innerHTML = '<h1>관리자만 볼 수 있어요</h1><p class="muted">교수님·조교·진로국 계정으로 로그인해야 이 화면을 볼 수 있어요.</p><p><a class="btn" href="index.html">처음 화면으로</a></p>';
      return;
    }
    if (status === 'pending') {
      main.innerHTML = `<h1>승인을 기다리고 있어요</h1><p class="muted">${esc(st.name)} ${ROLE_NAME[st.role] || ''}님의 관리자 가입 신청이 진로국에 전달됐어요. 진로국이 승인하면 이 화면을 쓸 수 있어요.</p>`;
      return;
    }
    // need_checkin: ① 이메일 인증번호 → ② 이름·서약
    const isCareerAcc = st.role === 'career';
    main.innerHTML = `<section class="gate card">
      <h1>관리자 본인 확인</h1>
      <p class="muted">학생 개인정보를 보호하기 위해, 관리자는 <b>로그인할 때마다</b> 이메일 인증을 해야 해요.</p>
      <div id="gate-step1" class="form">
        <p>${esc(Hank.session().user.email)} 로 인증번호를 보낼게요.</p>
        <div class="row-btns"><button class="btn" id="g-send" type="button">인증번호 보내기</button></div>
        <div id="g-code-box" class="hidden">
          <label class="field"><span class="field-label">인증번호</span><input id="g-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="메일로 받은 숫자"></label>
          <div class="row-btns"><button class="btn" id="g-verify" type="button">확인</button></div>
        </div>
      </div>
      <div id="gate-step2" class="form hidden">
        <label class="field"><span class="field-label">지금 접속하는 사람 이름 <em>*</em></span><input id="g-name" value="${isCareerAcc ? '' : esc(st.name)}" placeholder="${isCareerAcc ? '진로국 공용 계정이라, 오늘 접속하는 분의 실명을 적어 주세요' : '이름'}"></label>
        <div class="warn-box"><b>개인정보 보호 서약</b>
          <ul><li>이 화면에서는 학생들의 이름·학번·전화번호·회사 등 개인정보를 볼 수 있어요.</li>
          <li>업무(진로 지도, 신고 처리, 특강 섭외) 밖의 목적으로 보거나, 복사·캡처·촬영·공유하거나 외부에 알리지 않겠습니다.</li>
          <li>접속할 때마다 <b>시각·이름·기기 정보</b>가 기록되고, 유출되면 개인정보 보호법에 따라 책임질 수 있어요.</li></ul>
          <label class="check"><input type="checkbox" id="g-agree"> 위 내용을 읽었고, 지키겠습니다</label></div>
        <div class="row-btns"><button class="btn" id="g-enter" type="button">관리자 화면 들어가기</button></div>
      </div></section>`;
    document.getElementById('g-send').onclick = async (e) => {
      e.target.disabled = true;
      try { await Hank.staffSendCode(); showToast(demo ? '예시 화면이에요. 아무 숫자 6자리(예: 123456)를 적어 주세요' : '인증번호를 보냈어요. 메일함을 확인해 주세요'); document.getElementById('g-code-box').classList.remove('hidden'); document.getElementById('g-code').focus(); }
      catch (ex) { showToast(ex.message); }
      setTimeout(() => { e.target.disabled = false; e.target.textContent = '인증번호 다시 보내기'; }, 60000);
    };
    document.getElementById('g-verify').onclick = async () => {
      const c = document.getElementById('g-code').value.replace(/\s/g, '');
      if (!/^\d{6,10}$/.test(c)) { showToast('메일로 받은 숫자를 빠짐없이 적어 주세요'); return; }
      try { await Hank.staffVerify(c); document.getElementById('gate-step1').classList.add('hidden'); document.getElementById('gate-step2').classList.remove('hidden'); document.getElementById('g-name').focus(); }
      catch (ex) { showToast(ex.message); }
    };
    document.getElementById('g-enter').onclick = async () => {
      const n = document.getElementById('g-name').value.trim();
      if (!n) { showToast('이름을 적어 주세요'); return; }
      if (!document.getElementById('g-agree').checked) { showToast('개인정보 보호 서약에 체크해 주세요'); return; }
      try { await Hank.staffCheckin(n, true); location.reload(); } catch (ex) { showToast(ex.message); }
    };
    return;
  }
  let role = st.role === 'career' ? 'career' : 'prof';
  document.getElementById('who-on').textContent = `${st.name || ''} · ${ROLE_NAME[st.role]} 계정`;
  const today = new Date().toISOString().slice(0, 10);
  const run = async (job, ok) => { try { await job(); if (ok) showToast(ok); } catch (ex) { showToast(ex.message); } render(); };
  let tab = 'overview';
  let kwPicked = [];
  // 특강 후보: 이 브라우저에 기억해 둬요 (엑셀로 저장할 수 있어요)
  const PICK_KEY = 'lecturePicks.' + (st.id || '');
  let picks = Hank.read(PICK_KEY, []);
  const savePicks = () => Hank.write(PICK_KEY, picks);
  const live = (m) => !m.banned && !m.withdrawnAt;

  const typeName = (m) => (m.type === 'alumni' ? '졸업생' : '재학생');
  const who = (id) => { const m = Hank.member(id); return `${esc(m.nickname)}${m.name ? ` <span class="muted">(${esc(m.name)})</span>` : ''}`; };
  // 경력 타임라인 (비공개 포함, 관리자만)
  const careerTimeline = (list) => `<ol class="c-timeline">${list.map((c) => `<li${c.open === false ? ' class="closed"' : ''}><span class="c-dot" aria-hidden="true"></span>
    <div class="c-when">${esc(careerPeriod(c) || '기간 미기재')}</div>
    <div><span class="c-type">${esc(c.type)}</span> <b>${esc(c.org || '')}</b>${c.open === false ? ' <span class="lock">🔒 비공개</span>' : ''}</div>
    ${c.desc ? `<p class="c-desc">${esc(c.desc)}</p>` : ''}</li>`).join('')}</ol>`;
  const tags = (list, on = []) => (list || []).map((t) => `<span class="mini-tag${on.includes(t) ? ' on' : ''}">${esc(t)}</span>`).join('');

  function badge() {
    const n = Hank.reports().filter((r) => r.status === 'new').length;
    const b = document.getElementById('r-badge');
    b.textContent = n || '';
    b.classList.toggle('hidden', !n);
    const sn = Hank.suggestions().filter((x) => !x.done).length;
    const sb2 = document.getElementById('s-badge');
    if (sb2) { sb2.textContent = sn || ''; sb2.classList.toggle('hidden', !sn); }
  }

  // ---------- 한눈에 보기 ----------
  function overview() {
    const ms = Hank.members().filter(live);
    const hk = Hank.housekeeping();
    const qs = Hank.questions();
    const newR = Hank.reports().filter((r) => r.status === 'new');
    const stale = qs.filter((q) => q.kind === 'private' && !q.hidden && Hank.daysSince(q.assigned) >= 7 && !q.answers.some((a) => !a.hidden));
    return `
      <h1>오늘의 Hank</h1>
      ${hk && (hk.reassigned || hk.purged) ? `<p class="note">이번 접속 때 자동으로 7일 미답변 질문 ${hk.reassigned}개를 다른 졸업생에게 넘기고, 탈퇴 2년이 지난 회원 ${hk.purged}명의 정보를 지웠어요.</p>` : ''}
      <div class="stats">
        <div class="stat-card"><b>${ms.filter((m) => m.type === 'student').length}</b><span>재학생</span></div>
        <div class="stat-card"><b>${ms.filter((m) => m.type === 'alumni').length}</b><span>졸업생</span></div>
        <div class="stat-card"><b>${qs.length}</b><span>질문</span></div>
        <div class="stat-card alert"><b>${newR.length}</b><span>처리 안 한 신고</span></div>
      </div>
      ${newR.length ? `<section><div class="sec-head"><h2>새 신고 알림</h2><button class="more link-btn" data-go="reports">신고 처리하러 가기</button></div>
        <ul class="list">${newR.map((r) => `<li><div class="q"><span class="pill ${r.auto ? 'move' : 'wait'}">${r.auto ? '자동 감지' : '회원 신고'}</span><div class="body"><span class="title">“${esc(r.text)}”</span><div class="sub">${who(r.target)} · ${esc(r.reason)} · ${esc(r.when)}</div></div></div></li>`).join('')}</ul></section>` : ''}
      <section><div class="sec-head"><h2>7일 미답변 비공개 질문 재배정</h2><span class="muted small">관리자 화면을 열 때마다 자동으로 넘어가요. 질문 직무·키워드가 겹치는 졸업생 중 무작위로 골라요.</span></div>
        <div class="table-box"><table><thead><tr><th>직무</th><th>질문</th><th>처음 받은 선배</th><th>기다린 날</th><th></th></tr></thead><tbody>
          ${stale.map((q) => `<tr><td>#${esc(q.tag)}</td><td>${esc(q.title)}</td><td>${q.to ? who(q.to) : '-'}</td><td>${Hank.daysSince(q.assigned)}일</td><td><button class="btn sm line" data-reassign="${q.id}">지금 다른 졸업생에게</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">7일 넘게 기다리는 비공개 질문이 없어요</td></tr>'}
        </tbody></table></div></section>`;
  }

  // ---------- 회원 ----------
  function members() {
    return `
      <h1>회원</h1>
      <p class="muted">학생들끼리는 닉네임만 보이지만, 여기서는 이름·학번·연락처까지 확인할 수 있어요. 줄을 누르면 프로필 전체가 보여요.</p>
      <div class="admin-tools"><input type="search" id="m-q" placeholder="이름, 닉네임, 학번, 키워드 검색" aria-label="회원 검색">
        <div class="chips" id="m-type"><button class="chip" data-t="all" aria-pressed="true">전체</button><button class="chip" data-t="student" aria-pressed="false">재학생</button><button class="chip" data-t="alumni" aria-pressed="false">졸업생</button><button class="chip" data-t="banned" aria-pressed="false">방출됨</button><button class="chip" data-t="withdrawn" aria-pressed="false">탈퇴함</button></div></div>
      <div class="table-box"><table class="click-rows"><thead><tr><th>이름</th><th>닉네임</th><th>구분</th><th>학번</th><th>전화번호</th><th>직무·관심</th><th>가입일</th><th>상태</th></tr></thead><tbody id="m-rows"></tbody></table></div>`;
  }
  function memberRows() {
    const q = (document.getElementById('m-q')?.value || '').trim();
    const t = document.querySelector('#m-type [aria-pressed="true"]')?.dataset.t || 'all';
    const list = Hank.members().filter((m) => (t === 'all' ? !m.withdrawnAt : t === 'banned' ? m.banned : t === 'withdrawn' ? m.withdrawnAt : m.type === t && live(m)) && Hank.matches([m.name, m.nickname, m.studentId, m.job, ...Hank.tagsOf(m)].join(' '), q));
    const until = (iso) => { const d = new Date(iso); d.setFullYear(d.getFullYear() + 2); return d.toLocaleDateString('ko-KR'); };
    document.getElementById('m-rows').innerHTML = list.map((m) => `<tr data-id="${m.id}" tabindex="0"><td><b>${esc(m.name || '-')}</b></td><td>${esc(m.nickname)}${m.joined === today ? ' <span class="pill done">오늘 가입</span>' : ''}</td><td>${typeName(m)}</td><td>${esc(m.studentId || '-')}</td><td>${esc(m.phone || '-')}</td><td>${esc(m.job || (m.jobs || []).slice(0, 2).join(', '))}</td><td>${esc(m.joined || '-')}</td><td>${m.withdrawnAt ? `<span class="pill move" title="이 날짜에 완전히 지워져요">탈퇴 · ${until(m.withdrawnAt)} 삭제</span>` : m.banned ? '<span class="pill move">방출</span>' : '<span class="pill wait">정상</span>'}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">찾는 회원이 없어요</td></tr>';
  }

  // ---------- Q&A ----------
  function qna() {
    return `<h1>Q&amp;A 전체</h1><p class="muted">공개·비공개 질문과 모든 답변을 확인할 수 있어요. 자동 감지로 숨겨진 답변도 보여요.</p>
      <ul class="list" id="qna-list"></ul>`;
  }
  function qnaRows() {
    paginate(document.getElementById('qna-list'), Hank.questions().map((q) => `<li><details class="case admin-q"><summary><span><span class="tag">#${esc(q.tag)}</span> ${esc(q.title)}</span><span class="muted small">${q.kind === 'private' ? '비공개 · ' : ''}${who(q.author)} · 답변 ${q.answers.length}</span></summary>
        ${q.body ? `<p class="q-body">${esc(q.body)}</p>` : ''}
        ${q.answers.map((a) => `<div class="admin-answer${a.hidden ? ' flagged' : ''}"><b>${who(a.by)}</b> <span class="muted small">${esc(a.when)}${a.hidden ? ' · 숨김 (학생에게 안 보임)' : ''}</span><p>${esc(a.text)}</p></div>`).join('') || '<p class="muted small">아직 답변 없음</p>'}
      </details></li>`), '<li class="empty">아직 질문이 없어요</li>');
  }

  // ---------- 신고 ----------
  function reports() {
    const rs = Hank.reports();
    const banned = Hank.banned();
    const card = (r) => {
      const m = Hank.member(r.target);
      return `<article class="report-card${r.status === 'new' ? ' new' : ''}">
        <div class="report-top"><span class="pill ${r.auto ? 'move' : 'wait'}">${r.auto ? (/^AI/.test(r.reason) ? 'AI 감지' : '자동 감지') : '회원 신고'}</span><span class="pill">${r.kind === 'question' ? '질문' : '답변'}</span><span class="muted small">${esc(r.when)}</span>${r.status !== 'new' ? `<span class="pill done">${{ banned: '방출 처리', hidden: '숨김 유지', deleted: '삭제함', ok: '문제없음 · 다시 게시함' }[r.status] || r.status}</span>` : '<span class="pill move">지금 숨겨져 있어요</span>'}</div>
        <blockquote>${esc(r.text)}</blockquote>
        <div class="small">대상: <b>${esc(r.targetNick || m.nickname)}</b>${m.name ? ` (${esc(m.name)} · ${esc(m.studentId)} · ${esc(m.phone)})` : ''} · 사유: ${esc(r.reason)}${r.question ? ` · <a href="question.html?id=${r.question}" target="_blank">질문 보기</a>` : ''}${r.by && !r.auto ? ` · 신고한 사람: ${who(r.by)}` : ''}</div>
        ${r.status === 'new' ? `<div class="row-btns"><button class="btn sm line" data-r="${r.id}" data-act="ok">문제없음 · 다시 게시</button><button class="btn sm" data-r="${r.id}" data-act="deleted">부적절 · 삭제하기</button><button class="btn sm danger" data-r="${r.id}" data-act="ban" data-target="${esc(r.target)}"${role === 'prof' ? ' disabled title="방출은 진로국만 할 수 있어요"' : ''}>방출하기</button></div>${role === 'prof' ? '<p class="note">방출은 진로국만 할 수 있어요.</p>' : ''}` : ''}
      </article>`;
    };
    const words = Hank.bannedWords();
    return `<h1>신고 처리</h1><p class="muted">금지어나 Gemini AI가 부적절하다고 본 글, 회원이 신고한 글은 <b>바로 숨겨지고</b> 여기에 떠요.<br>다른 회원에게는 "부적절한 언행·금지어 사용으로 숨겼어요"라고만 보여요.<br>확인해서 괜찮으면 <b>문제없음 · 다시 게시</b>, 부적절하면 <b>삭제하기</b>를 눌러 주세요. 방출된 회원은 같은 학번으로 다시 가입할 수 없어요.</p>
      <div class="report-list">${rs.filter((r) => r.status === 'new').map(card).join('') || '<p class="muted">처리할 신고가 없어요</p>'}</div>
      ${rs.some((r) => r.status !== 'new') ? `<section><div class="sec-head"><h2>처리한 신고</h2><span class="muted small">최근 5건</span></div>
      ${recent('done-reports', '처리한 신고 전체', rs.filter((r) => r.status !== 'new').map(card), (x) => `<div class="report-list">${x}</div>`, '')}</section>` : ''}
      <section class="card"><div class="sec-head"><h2>금지어 설정</h2><span class="muted small">질문·답변에 이 말이 들어가면 올리는 순간 숨겨져요 (띄어쓰기·대소문자 무시). Gemini AI는 목록에 없는 표현도 걸러요.</span></div>
        <div class="chips banned-words">${words.map((w) => `<span class="chip word-chip">${esc(w)} <button type="button" class="x" data-unword="${esc(w)}" aria-label="${esc(w)} 빼기">×</button></span>`).join('') || '<span class="muted">금지어가 없어요</span>'}</div>
        <div class="add-row"><input type="text" id="word-in" placeholder="추가할 금지어 (예: 꺼지세요)" aria-label="추가할 금지어"><button type="button" class="btn sm" id="word-add">추가</button></div></section>
      <section><div class="sec-head"><h2>방출된 회원 (재가입 금지)</h2></div>
      ${recent('banned', '방출된 회원 전체', banned.map((b) => `<tr><td>${esc(b.nickname)}</td><td>${esc(b.name || '-')}</td><td>${esc(b.studentId || '-')}</td><td>${esc(b.when)}</td><td>${role === 'career' && b.id ? `<button class="btn sm line" data-unban="${b.id}">방출 취소</button>` : ''}</td></tr>`), tbl(['닉네임', '이름', '학번', '방출일', '']), '<tr><td colspan="5" class="muted">아직 없어요</td></tr>')}
      </section>`;
  }

  // ---------- 특강 섭외 ----------
  // 키워드를 종류별로 색과 상자로 나눠 보여 줘요
  // sub: 키워드 하나가 속한 카테고리 (가입·내 프로필과 같은 분류, data.js)
  const subOf = (tree) => (t) => (tree.find((g) => g.items.includes(t)) || { title: '직접 적은 것' }).title;
  const KW_GROUPS = [
    { id: 'job', title: '직무', color: '#EE6A24', of: (m) => [...(m.jobs || []), ...(m.job ? [m.job] : [])], sub: (t) => (jobCat(t) || { title: '그 밖에' }).title, short: (t) => String(t).split(' · ').pop() },
    { id: 'field', title: '관심 분야', color: '#8C2F39', of: (m) => m.fields || [], sub: subOf(FIELD_GROUPS) },
    { id: 'cert', title: '자격증', color: '#A8691A', of: (m) => m.certs || [], sub: subOf(CERT_TREE) },
    { id: 'career', title: '경력', color: '#5C4636', of: (m) => (m.careerItems || []).map((c) => c.type) },
    { id: 'kw', title: '줄글에서 찾은 키워드', color: '#6A5648', of: (m) => [...(m.keywords || []), ...(m.certKeywords || []), ...(m.careerKeywords || [])] },
  ];
  const lectureAlumni = () => Hank.members().filter((m) => m.type === 'alumni' && live(m));
  function lecture() {
    const alumni = lectureAlumni();
    const boxes = KW_GROUPS.map((g) => {
      const cnt = {};
      alumni.forEach((m) => [...new Set(g.of(m))].forEach((t) => { cnt[t] = (cnt[t] || 0) + 1; }));
      const chip = ([t, n]) => `<button class="chip kw-chip" style="--kc:${g.color}" data-kw="${esc(t)}" aria-pressed="${kwPicked.includes(t)}" title="${esc(t)}">${esc(g.short ? g.short(t) : t)} <small>${n}</small></button>`;
      const entries = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
      if (!entries.length) return '';
      // 카테고리별로 묶어서 (가입 화면과 같은 분류)
      const subs = {};
      entries.forEach((e) => { const k = g.sub ? g.sub(e[0]) : ''; (subs[k] = subs[k] || []).push(e); });
      const inner = Object.entries(subs).map(([k, es]) => `${k ? `<div class="kw-sub">${esc(k)}</div>` : ''}<div class="chips">${es.map(chip).join('')}</div>`).join('');
      return `<div class="kw-box" style="--kc:${g.color}"><div class="kw-box-title">${g.title}</div>${inner}</div>`;
    }).join('');
    return `<h1>특강 섭외할 졸업생 찾기</h1><p class="muted">키워드를 누르거나 검색하면 맞는 졸업생이 많이 겹치는 순서로 보여요. 이름과 회사도 확인할 수 있어요.</p>
      <div class="admin-tools"><input type="search" id="l-q" placeholder="예: 공기업, 해외 경험, 정책연구" aria-label="졸업생 검색"></div>
      <div class="kw-boxes" id="l-cloud">${boxes || '<p class="muted">아직 졸업생 키워드가 없어요</p>'}</div>
      <div class="pick-bar" id="pick-bar"></div>
      <div class="lecture-grid" id="l-results"></div>`;
  }
  function pickBar() {
    const el = document.getElementById('pick-bar');
    if (!el) return;
    const ms = picks.map((id) => Hank.member(id)).filter((m) => !m.gone);
    el.innerHTML = `<b>담은 특강 후보 ${ms.length}명</b>${ms.length ? `<span class="small muted">${ms.map((m) => esc(m.name || m.nickname)).join(', ')}</span>` : '<span class="small muted">아래 카드에서 ‘특강 후보로 담기’를 눌러 주세요</span>'}
      <span class="row-btns"><button class="btn sm" id="pick-excel"${ms.length ? '' : ' disabled'}>엑셀로 저장</button><button class="btn sm line" id="pick-reset"${ms.length ? '' : ' disabled'}>초기화</button></span>`;
  }
  function lectureResults() {
    const q = (document.getElementById('l-q')?.value || '').trim();
    const want = kwPicked.concat(q ? [q] : []);
    const alumni = lectureAlumni().map((m) => {
      const ts = Hank.tagsOf(m).concat(m.job || [], m.company || []);
      const hit = want.filter((w) => ts.some((t) => Hank.matches(t, w)));
      return { m, ts, hit };
    }).filter((x) => !want.length || x.hit.length).sort((a, b) => b.hit.length - a.hit.length || (b.m.points || 0) - (a.m.points || 0));
    document.getElementById('l-results').innerHTML = alumni.map(({ m, hit }) => { const on = picks.includes(m.id); return `<article class="lecture-card${on ? ' picked' : ''}">
      <header>${Hank.avatar(m, 48)}<div><b>${esc(m.name)}</b> <span class="muted">· ${esc(m.nickname)}</span><div class="small">${esc(m.job)} · ${esc(m.company || '')} · ${m.gradYear}년 졸업</div></div></header>
      ${want.length ? `<div class="small strong">${hit.length}개 키워드 일치</div>` : ''}
      ${KW_GROUPS.map((g) => { const v = [...new Set(g.of(m))]; return v.length ? `<div class="kw-line" style="--kc:${g.color}"><span class="kw-line-title">${g.title}</span>${v.map((t) => `<span class="mini-tag${want.some((w) => Hank.matches(t, w)) ? ' on' : ''}">${esc(t)}</span>`).join('')}</div>` : ''; }).join('')}
      <div class="small muted">답변 ${m.threads} · 이번 학기 실타래 ${m.points || 0} · 답해 줄 수 있는 주제: ${esc(m.topics || '-')}</div>
      <div class="row-btns"><button class="btn sm line" data-profile="${m.id}">프로필 자세히</button><button class="btn sm${on ? ' done' : ''}" data-pick="${m.id}" aria-pressed="${on}">${on ? '✓ 담기 완료 (누르면 취소)' : '특강 후보로 담기'}</button></div>
    </article>`; }).join('') || '<p class="muted">맞는 졸업생이 없어요. 키워드를 줄여 보세요.</p>';
    pickBar();
  }
  // 엑셀에서 바로 열리는 파일(CSV)로 저장
  function exportPicks() {
    const ms = picks.map((id) => Hank.member(id)).filter((m) => !m.gone);
    const head = ['이름', '닉네임', '전화번호', '졸업 연도', '지금 직무', '회사·기관', '답해 줄 수 있는 주제', '직무', '관심 분야', '자격증', '경력', '이번 학기 실타래'];
    const rows = ms.map((m) => [m.name, m.nickname, m.phone, m.gradYear, m.job, m.company, m.topics, (m.jobs || []).join(', '), (m.fields || []).join(', '), (m.certs || []).join(', '), Hank.sortCareers(m.careerItems).map((c) => [careerLine(c), careerPeriod(c), c.desc, c.open === false ? '비공개' : ''].filter(Boolean).join(' ')).join(' / '), m.points || 0]);
    const cell = (v) => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    const csv = '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `Hank_lecture_candidates_${today}.csv`;   // 한글 파일 이름은 일부 브라우저에서 깨져서 영어로
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    showToast(`특강 후보 ${ms.length}명을 엑셀 파일로 저장했어요`);
  }

  // ---------- 개선 건의 ----------
  function suggest() {
    const list = Hank.suggestions();
    const dt = (iso) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<h1>개선 건의</h1><p class="muted">회원이 왼쪽 아래 ‘개선 제안하기’로 보낸 의견이에요. 누가 보냈는지는 닉네임만 보여요. 반영했으면 ‘반영함’을 눌러 주세요.</p>
      ${recent('suggest', '개선 건의 전체', list.map((x) => `<article class="report-card${x.done ? ' done' : ''}"><div class="report-top"><span class="pill wait">${esc(x.page || '전체')}</span><span class="muted small">${dt(x.created_at)} · ${x.author_id ? esc(Hank.nick(x.author_id)) : '알 수 없음'}</span>${x.done ? '<span class="pill done">반영함</span>' : ''}</div>
        <p>${esc(x.body)}</p><div class="row-btns"><button class="btn sm line" data-sg="${x.id}" data-done="${!x.done}">${x.done ? '반영 취소' : '반영함'}</button></div></article>`), (x) => `<div class="report-list">${x}</div>`, '<p class="muted">아직 들어온 건의가 없어요</p>')}`;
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
      <table class="kv">${row('학번', esc(m.studentId))}${row('전화번호', esc(m.phone))}${row('학년', esc(m.grade))}${row('졸업 연도', m.gradYear)}${row('지금 직무', esc(m.job))}${row('회사·기관', esc(m.company))}${row('답할 수 있는 주제', esc(m.topics))}${row('전공', esc(majorText(m)))}${row('가입일', esc(m.joined))}</table>
      ${[['관심 직무', m.jobs], ['관심 분야', m.fields], ['자격증', m.certs], ['줄글에서 찾은 키워드', [...new Set([...(m.keywords || []), ...(m.certKeywords || []), ...(m.careerKeywords || [])])]]].map(([k, v]) => (v && v.length ? `<div><div class="field-label">${k}</div><div class="chips">${tags(v)}</div></div>` : '')).join('')}
      ${(m.careerItems || []).length ? `<div><div class="field-label">경력 사항 (🔒 비공개 포함)</div>${careerTimeline(Hank.sortCareers(m.careerItems))}</div>` : ''}
      <div><div class="field-label">이번 학기 실타래 ${Hank.pointsOf(m.id)}개</div><p class="small muted">${(() => { const d = Hank.pointDetail(m.id); return `공개 질문 ${d.pub_q || 0} · 공개 답변 ${d.pub_a || 0} · 1:1 질문 ${d.prv_q || 0} · 1:1 답변 ${d.prv_a || 0}`; })()}</p></div>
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

  // ---------- 쌓이는 기록: 최근 5개만 보이고, '전체 보기'를 누르면 창에서 전부 ----------
  const ALL = {};
  function recent(key, title, rows, wrap, empty, n = 5) {
    ALL[key] = { title, html: wrap(rows.join('') || empty) };
    return wrap(rows.slice(0, n).join('') || empty)
      + (rows.length > n ? `<div class="more-row"><button type="button" class="btn sm line" data-all="${key}">전체 보기 (${rows.length}개)</button></div>` : '');
  }
  function openAll(key) {
    const x = ALL[key]; if (!x) return;
    document.querySelectorAll('dialog.all-dlg').forEach((d) => d.remove());
    const dlg = document.createElement('dialog');
    dlg.className = 'modal wide all-dlg';
    dlg.innerHTML = `<div class="form"><h2>${esc(x.title)}</h2><div class="all-body">${x.html}</div><div class="step-btns"><button class="btn line" data-close>닫기</button></div></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('[data-close]').onclick = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('close', () => dlg.remove());
    dlg.showModal();
  }
  const tbl = (head) => (body) => `<div class="table-box"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;

  // ---------- 관리자 계정 (승인, 접속 기록, 비밀번호) ----------
  function staffTab() {
    const career = Hank.isCareer();
    const list = Hank.staffList();
    const pending = list.filter((x) => !x.approved);
    const ok = list.filter((x) => x.approved);
    const dt = (iso) => new Date(iso).toLocaleString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const pw = `<section class="card"><h2>비밀번호 바꾸기</h2>
      ${st.role === 'career' ? '<p class="warn-box small"><b>진로국 공용 계정 안내</b><br>학생회(진로국 담당)가 바뀔 때마다 <b>① 진로국 이메일 계정의 비밀번호</b>와 <b>② Hank 비밀번호</b>를 꼭 둘 다 바꿔 주세요. 이전 담당자가 계속 학생 개인정보를 볼 수 있게 되는 걸 막기 위해서예요.</p>' : ''}
      <div class="form"><label class="field"><span class="field-label">새 비밀번호 (6자 이상)</span><input type="password" id="new-pw" autocomplete="new-password"></label>
      <div class="row-btns"><button class="btn" id="pw-save" type="button">비밀번호 바꾸기</button></div></div></section>`;
    if (!career) return `<h1>내 관리자 계정</h1><p class="muted">관리자 승인과 접속 기록은 진로국이 관리해요.</p>${pw}`;
    return `<h1>관리자 계정</h1><p class="muted">교수님·조교가 가입하면 여기서 승인해야 관리자 화면을 쓸 수 있어요.</p>
      <section><div class="sec-head"><h2>승인 기다리는 신청 ${pending.length}</h2></div>
      <div class="table-box"><table><thead><tr><th>이름</th><th>역할</th><th>이메일</th><th>전화번호</th><th>신청일</th><th></th></tr></thead><tbody>
      ${pending.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${ROLE_NAME[x.role]}</td><td>${esc(x.email)}</td><td>${esc(x.phone || '-')}</td><td>${dt(x.created_at)}</td><td><button class="btn sm" data-approve="${x.id}">승인</button> <button class="btn sm line" data-reject="${x.id}">거절</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">기다리는 신청이 없어요</td></tr>'}
      </tbody></table></div></section>
      <section><div class="sec-head"><h2>관리자 목록</h2></div>
      <div class="table-box"><table><thead><tr><th>이름</th><th>역할</th><th>이메일</th><th>승인일</th><th></th></tr></thead><tbody>
      ${ok.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${ROLE_NAME[x.role]}</td><td>${esc(x.email)}</td><td>${x.approved_at ? dt(x.approved_at) : '-'}</td><td>${x.id !== st.id && x.role !== 'career' ? `<button class="btn sm line" data-reject="${x.id}">권한 없애기</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div></section>
      <section><div class="sec-head"><h2>관리자 접속 기록</h2><span class="muted small">최근 5건 · 전체 보기는 최근 300건 · 개인정보 유출 사고 대비</span></div>
      ${recent('access', '관리자 접속 기록 (최근 300건)', Hank.accessLog().map((l) => `<tr><td>${dt(l.created_at)}</td><td><b>${esc(l.operator_name)}</b></td><td>${esc(l.email)}</td><td>${ROLE_NAME[l.role] || ''}</td><td class="small muted">${esc((l.user_agent || '').slice(0, 60))}</td></tr>`), tbl(['시각', '접속한 사람', '계정', '역할', '기기']), '<tr><td colspan="5" class="muted">기록이 없어요</td></tr>')}
      </section>${pw}`;
  }

  // ---------- 실타래 기록 (학기별 참여도, 명예 멘토·멘티 Top 3 시상 근거) ----------
  function points() {
    return `<h1>학기별 실타래 기록</h1>
      <p class="muted">실타래는 질문·답변 참여도예요. <b>공개 질문·공개 답변 2개, 1:1 질문·1:1 답변 1개</b>씩 쌓이고, 회원 화면에서는 학기마다 0부터 다시 시작해요. 지난 학기 기록은 지워지지 않고 여기에 남아서, 학기마다 한 번 <b>졸업생 Top 3는 ‘명예 멘토’</b>, <b>재학생 Top 3는 ‘명예 멘티’</b>로 시상할 때 근거로 쓸 수 있어요. 숨겨진 글과 자기 질문에 단 답변은 세지 않아요.</p>
      <div id="pt-box"><p class="muted">불러오는 중…</p></div>`;
  }
  async function pointsFill() {
    const box = document.getElementById('pt-box');
    let hist;
    try { hist = await Hank.pointsHistory(); } catch (ex) { box.innerHTML = `<p class="muted">${esc(ex.message)}</p>`; return; }
    if (!document.body.contains(box)) return;
    const cards = hist.map((h) => {
      const top3 = (alumni) => h.rows.filter((r) => (r.m.type === 'alumni') === alumni && live(r.m)).slice(0, 3)
        .map((r) => `<b>${esc(r.m.name || r.m.nickname)}</b> (${esc(r.m.nickname)}, ${r.points})`).join(', ') || '없음';
      return `<section class="card"><div class="sec-head"><h2>${esc(h.label)}${h.current ? ' <span class="pill wait">이번 학기</span>' : ''}</h2>
        <span class="muted small">${h.from.toLocaleDateString('ko-KR')} ~ ${new Date(h.to - 86400000).toLocaleDateString('ko-KR')}</span></div>
        <p class="small award-cand">🎓 명예 멘토 후보 (졸업생 Top 3): ${top3(true)}<br>🌱 명예 멘티 후보 (재학생 Top 3): ${top3(false)}</p>
        <div class="table-box"><table><thead><tr><th>순위</th><th>이름</th><th>닉네임</th><th>구분</th><th>실타래</th><th>공개 질문</th><th>공개 답변</th><th>1:1 질문</th><th>1:1 답변</th></tr></thead><tbody>
        ${h.rows.slice(0, 15).map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.m.name || '-')}</td><td>${esc(r.m.nickname)}</td><td>${typeName(r.m)}${live(r.m) ? '' : ' (탈퇴·방출)'}</td><td><b>${r.points}</b></td><td>${r.pub_q ?? '-'}</td><td>${r.pub_a ?? '-'}</td><td>${r.prv_q ?? '-'}</td><td>${r.prv_a ?? '-'}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">이 학기에는 기록이 없어요</td></tr>'}
        </tbody></table></div></section>`;
    });
    box.innerHTML = recent('points', '학기별 실타래 기록 전체', cards, (x) => `<div class="pt-list">${x}</div>`, '<p class="muted">아직 기록이 없어요</p>');
  }

  // ---------- 성과 지표 (KPI): 서비스가 실제로 쓰이는지 숫자로 확인 ----------
  // 목표는 우리가 정한 첫 학기 목표예요. 바꾸려면 아래 숫자만 고치면 돼요.
  const KPI_GOALS = { mauRate: 0.5, revisit: 0.4, answerRate: 0.8, avgHours: 48 };
  const pct = (v) => (v == null ? '–' : Math.round(v * 100) + '%');
  const dur = (h) => (h == null ? '–' : h < 1 ? Math.max(1, Math.round(h * 60)) + '분' : h <= 48 ? Math.round(h) + '시간' : (h / 24).toFixed(1) + '일');
  function kpi() {
    return `<h1>성과 지표 (KPI)</h1>
      <p class="muted">Hank가 실제로 쓰이고 있는지 숫자로 확인하는 화면이에요. 가입자·질문·답변은 지금까지의 기록으로 계산하고, 방문(월간 활성 이용자·재방문율)은 접속 기록을 남기기 시작한 날부터 세요.<br>숨긴 글은 빼고, 내 질문에 내가 단 답변은 답변으로 세지 않아요.</p>
      <div id="kpi-box"><p class="muted">불러오는 중…</p></div>`;
  }
  async function kpiFill() {
    const box = document.getElementById('kpi-box');
    let k;
    try { k = await Hank.kpi(); } catch (ex) { box.innerHTML = `<p class="muted">${esc(ex.message)}</p>`; return; }
    if (!document.body.contains(box)) return;
    const v = k.visits, a = k.qa.all, m = k.members;
    const mauRate = v && m.total ? v.mau / m.total : null;
    const revisit = v && v.mau ? v.revisit / v.mau : null;
    const goal = (ok, text) => `<span class="kpi-goal${ok == null ? '' : ok ? ' ok' : ' low'}">목표 ${text}${ok == null ? '' : ok ? ' · 달성' : ' · 아직'}</span>`;
    // 기록이 있는 달만 (실제 운영을 시작한 2026년 12월부터, 가입·질문·답변·방문 중 하나라도), 최근 달이 위로
    const months = k.months.filter((r) => r.month >= '2026-12' && (r.joined || r.questions || r.answers || r.active)).reverse();
    const since = v ? (v.since ? `${esc(String(v.since).slice(0, 10))}부터 집계` : '오늘부터 집계') : '14번째 SQL 실행 후 집계 시작';
    const card = (title, big, sub, foot) => `<div class="kpi-card"><span class="kpi-title">${title}</span><b>${big}</b><span class="kpi-sub">${sub}</span>${foot || ''}</div>`;
    box.innerHTML = `<div class="kpi-grid">
      ${card('가입자', m.total + '명', `재학생 ${m.student} · 졸업생 ${m.alumni} · 이번 달 +${m.thisMonth}`, `<span class="kpi-goal">탈퇴·방출 회원 제외</span>`)}
      ${card('월간 활성 이용자 (MAU)', v ? v.mau + '명' : '–', v ? `최근 30일에 한 번 이상 들어온 회원 · 회원의 ${pct(mauRate)}` : '최근 30일에 한 번 이상 들어온 회원', goal(mauRate == null ? null : mauRate >= KPI_GOALS.mauRate, '회원의 ' + pct(KPI_GOALS.mauRate)) + `<span class="kpi-since">${since}</span>`)}
      ${card('재방문율', pct(revisit), v ? `최근 30일 이용자 ${v.mau}명 중 이틀 이상 들어온 ${v.revisit}명` : '최근 30일 이용자 중 이틀 이상 들어온 비율', goal(revisit == null ? null : revisit >= KPI_GOALS.revisit, pct(KPI_GOALS.revisit)) + `<span class="kpi-since">${since}</span>`)}
      ${card('질문 대비 답변율', pct(a.rate), `질문 ${a.questions}개 중 ${a.answered}개에 답이 달렸어요`, goal(a.rate == null ? null : a.rate >= KPI_GOALS.answerRate, pct(KPI_GOALS.answerRate)))}
      ${card('평균 첫 답변 시간', dur(a.avgHours), `질문이 올라온 뒤 첫 답까지 · 이틀 안 답변 ${pct(a.within2d)}`, goal(a.avgHours == null ? null : a.avgHours <= KPI_GOALS.avgHours, dur(KPI_GOALS.avgHours) + ' 이내'))}
      ${card('질문', a.questions + '개', `공개 ${k.qa.pub.questions} · 1:1 ${k.qa.prv.questions}`, `<span class="kpi-goal">숨긴 질문 제외</span>`)}
    </div>
    <section class="card kpi-sec"><div class="sec-head"><h2>월별 추이</h2><span class="muted small">기록이 있는 달만 · 최근 5개월</span></div>
      ${recent('months', '월별 추이 전체', months.map((r) => `<tr><td><b>${esc(r.month.slice(0, 4) + '년 ' + Number(r.month.slice(5)) + '월')}</b></td><td>${r.joined}</td><td>${r.active == null ? '<span class="muted">–</span>' : r.active}</td><td>${r.questions}</td><td>${r.answers}</td><td>${pct(r.rate)}</td><td>${dur(r.avgHours)}</td></tr>`), tbl(['월', '새 가입', '방문한 회원', '질문', '답변', '답변율', '평균 첫 답변']), '<tr><td colspan="7" class="muted">아직 기록이 없어요</td></tr>')}
      </section>
    <section class="card kpi-sec"><div class="sec-head"><h2>공개 질문과 1:1 질문 나눠 보기</h2></div>
      <div class="table-box"><table><thead><tr><th>구분</th><th>질문</th><th>답이 달린 질문</th><th>답변율</th><th>평균 첫 답변</th><th>이틀 안 답변</th></tr></thead><tbody>
      ${[['공개 질문', k.qa.pub], ['1:1 질문', k.qa.prv]].map(([t, x]) => `<tr><td><b>${t}</b></td><td>${x.questions}</td><td>${x.answered}</td><td>${pct(x.rate)}</td><td>${dur(x.avgHours)}</td><td>${pct(x.within2d)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="muted small">1:1 질문은 7일 안에 답이 없으면 다른 졸업생에게 넘어가요. 평균 첫 답변 시간이 길면 재배정 기준이나 3일 알림을 다시 살펴보세요.</p></section>
    ${Hank.isDemo() ? '<p class="muted small">예시 화면의 방문 숫자는 가상 숫자예요.</p>' : ''}`;
  }

  function render() {
    main.innerHTML = { overview, members, qna, reports, lecture, kpi, points, suggest, staff: staffTab }[tab]();
    if (tab === 'members') memberRows();
    if (tab === 'lecture') lectureResults();
    if (tab === 'points') pointsFill();
    if (tab === 'kpi') kpiFill();
    if (tab === 'qna') qnaRows();
    document.querySelectorAll('dialog.all-dlg').forEach((d) => { d.close(); d.remove(); });
    badge();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    const all = e.target.closest('[data-all]');
    if (all) { openAll(all.dataset.all); return; }
    if (t) { tab = t.dataset.tab; document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', x === t)); render(); return; }
    const go = e.target.closest('[data-go]');
    if (go) { document.querySelector(`[data-tab="${go.dataset.go}"]`).click(); return; }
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
    if (e.target.id === 'word-add') {
      const inp = document.getElementById('word-in');
      const w = inp.value.trim();
      if (!w) { showToast('추가할 금지어를 적어 주세요'); return; }
      run(() => Hank.addBannedWord(w), `‘${w}’을(를) 금지어에 추가했어요`);
      return;
    }
    const uw = e.target.closest('[data-unword]');
    if (uw) { run(() => Hank.removeBannedWord(uw.dataset.unword), `‘${uw.dataset.unword}’을(를) 금지어에서 뺐어요`); return; }
    const pk = e.target.closest('[data-pick]');
    if (pk) {
      const id = pk.dataset.pick;
      const on = !picks.includes(id);
      picks = on ? [...picks, id] : picks.filter((x) => x !== id);
      savePicks(); lectureResults();
      showToast(on ? `${Hank.nick(id)}님을 특강 후보에 담았어요` : '특강 후보에서 뺐어요');
      return;
    }
    if (e.target.id === 'pick-excel') { exportPicks(); return; }
    if (e.target.id === 'pick-reset') { if (confirm('담은 특강 후보를 모두 지울까요?')) { picks = []; savePicks(); lectureResults(); showToast('특강 후보를 초기화했어요'); } return; }
    const sg = e.target.closest('[data-sg]');
    if (sg) { run(() => Hank.setSuggestionDone(sg.dataset.sg, sg.dataset.done === 'true'), sg.dataset.done === 'true' ? '반영함으로 표시했어요' : '반영 취소했어요'); return; }
    const act = e.target.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'ban') { confirmBan(act.dataset.r, act.dataset.target); return; }
      if (act.dataset.act === 'deleted' && !confirm('이 글을 삭제할까요? 되돌릴 수 없어요. (신고 기록과 글 내용 사본은 남아요)')) return;
      run(() => Hank.setReportStatus(act.dataset.r, act.dataset.act), { ok: '문제없음으로 처리했어요. 글이 다시 게시됐어요', deleted: '부적절한 글을 삭제했어요', hidden: '숨겼어요' }[act.dataset.act]);
      return;
    }
    const ub = e.target.closest('[data-unban]');
    if (ub) { run(() => Hank.unban(ub.dataset.unban), '방출을 취소했어요'); return; }
    const ap = e.target.closest('[data-approve]');
    if (ap) { run(() => Hank.approveStaff(ap.dataset.approve, true), '승인했어요. 이제 관리자 화면을 쓸 수 있어요'); return; }
    const rj = e.target.closest('[data-reject]');
    if (rj) { run(() => Hank.approveStaff(rj.dataset.reject, false), '관리자 권한을 없앴어요'); return; }
    if (e.target.id === 'pw-save') {
      const v = document.getElementById('new-pw').value;
      if (v.length < 6) { showToast('비밀번호는 6자 이상으로 적어 주세요'); return; }
      Hank.changePassword(v).then(() => { showToast('비밀번호를 바꿨어요'); document.getElementById('new-pw').value = ''; }).catch((ex) => showToast(ex.message));
      return;
    }
    const ra = e.target.closest('[data-reassign]');
    if (ra) { run(async () => { const to = await Hank.reassign(ra.dataset.reassign); showToast(to ? `${Hank.nick(to)}님에게 실을 다시 이었어요` : '넘길 졸업생이 없어요'); }); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'm-q') memberRows();
    if (e.target.id === 'l-q') lectureResults();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.click-rows tr')) profileDialog(e.target.dataset.id); });

  render();
})();
