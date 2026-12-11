/* ===== 단계별 가입 =====
   data.js 의 PROFILE_SECTIONS 한 덩어리가 한 페이지예요. 마지막에 축하 화면이 나와요. */
(function () {
  const type = new URLSearchParams(location.search).get('type') === 'alumni' ? 'alumni' : 'student';
  const sections = HankForm.sectionsFor(type);
  const values = { type, joined: new Date().toISOString().slice(0, 10) };
  const form = document.getElementById('step');
  let i = 0;

  document.getElementById('who').textContent = type === 'alumni' ? '졸업생 가입' : '재학생 가입';
  document.getElementById('p-yarn').innerHTML = Hank.yarn(type === 'alumni' ? '#8C2F39' : '#EE6A24', 40);
  document.getElementById('p-knots').innerHTML = sections.map((s) => `<span title="${Hank.esc(s.title)}"></span>`).join('') + '<span></span>';
  HankForm.wire(form);

  const line = document.getElementById('p-line');
  const total = line.getTotalLength();
  line.style.strokeDasharray = total;

  function progress(n) {
    line.style.strokeDashoffset = total * (1 - n / sections.length);
    document.querySelectorAll('#p-knots span').forEach((k, j) => k.classList.toggle('on', j <= n));
  }

  function render() {
    const s = sections[i];
    progress(i);
    document.getElementById('step-count').textContent = `${i + 1} / ${sections.length} · ${s.thread || ''}`;
    form.innerHTML = `
      <div class="step-head reveal in"><h1>${Hank.esc(HankForm.titleOf(s, type))}${s.optional ? ' <span class="opt">선택</span>' : ''}</h1><p class="muted">${Hank.esc(HankForm.descOf(s, type))}</p></div>
      <div class="form">${HankForm.section(s, values, type)}</div>
      <div class="step-btns">
        ${i > 0 ? '<button type="button" class="btn line" id="prev">이전</button>' : '<a class="btn line" href="index.html#join">처음으로</a>'}
        ${s.optional ? '<button type="button" class="btn ghost" id="skip">건너뛰기</button>' : ''}
        <button type="submit" class="btn">${i === sections.length - 1 ? '가입 마치기' : '다음으로'}</button>
      </div>`;
    form.classList.remove('slide');
    void form.offsetWidth;
    form.classList.add('slide');
    const first = form.querySelector('input,select,textarea');
    if (first) first.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  form.addEventListener('click', (e) => {
    if (e.target.id === 'prev') { HankForm.collect(form, values); i--; render(); }
    if (e.target.id === 'skip') { i++; i < sections.length ? render() : finish(); }
  });

  let busy = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    HankForm.collect(form, values);
    const err = HankForm.check(form, values);
    if (err) { showToast(err); return; }
    busy = true;
    try {
      if (sections[i].id === 'basic') {
        const r = await Hank.signupCheck(values.studentId, values.nickname);
        if (r === 'banned') { showToast('이 학번은 진로국 결정으로 가입할 수 없어요'); return; }
        if (r === 'student_id_taken') { showToast('이미 가입한 학번이에요. 로그인해 주세요'); return; }
        if (r === 'nickname_taken') { showToast('이미 쓰는 닉네임이에요. 다른 닉네임을 적어 주세요'); return; }
      }
      i++;
      if (i < sections.length) render(); else await finish();
    } catch (ex) {
      showToast(ex.message);
      if (i >= sections.length) i = sections.length - 1;
    } finally { busy = false; }
  });

  async function finish() {
    if (type === 'alumni') { values.topics = values.topics || ''; }
    values.keywords = [...new Set([...(values.certKeywords || []), ...(values.careerKeywords || [])])];
    showToast('가입하는 중이에요…');
    const result = await Hank.signup(values);
    progress(sections.length);
    if (result === 'confirm') {
      form.innerHTML = `<div class="done-screen"><div class="done-yarn">${Hank.yarn('#EE6A24', 120)}</div>
        <h1>메일함을 확인해 주세요</h1><p class="muted">${Hank.esc(values.email)} 로 인증 메일을 보냈어요. 링크를 누른 뒤 로그인하면 가입이 끝나요.</p>
        <a class="btn big" href="login.html">로그인하러 가기</a></div>`;
      document.getElementById('step-count').textContent = '메일 인증 기다리는 중';
      return;
    }
    await Hank.load();
    const linked = Hank.members().filter((m) => m.id !== Hank.myId() && m.type !== type && Hank.sharedThreads(values, m).length).length;
    form.innerHTML = `
      <div class="done-screen">
        <div class="done-yarn">${Hank.yarn('#EE6A24', 120)}</div>
        <p class="eyebrow pop-in" style="--d:.2s">${Hank.esc(values.nickname)}님, 환영해요</p>
        <h1 class="pop-in" style="--d:.35s">실타래를 연결하러<br>가볼까요?</h1>
        <p class="muted pop-in" style="--d:.5s">${linked ? `벌써 <b class="hl">${linked}명</b>의 ${type === 'alumni' ? '후배' : '선배'}와 실이 이어졌어요.` : '관심사가 겹치는 사람이 생기면 실이 이어져요.'}</p>
        <a class="btn big pop-in" style="--d:.65s" href="home.html">Hank 시작하기</a>
      </div>`;
    document.getElementById('step-count').textContent = '가입 완료';
  }

  render();
})();
