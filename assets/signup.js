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

  // 이메일 인증번호 입력 화면
  let verifying = false;
  let cooldown = 0;
  function renderCode() {
    verifying = true;
    document.getElementById('step-count').textContent = `${i + 1} / ${sections.length} · 이메일 인증`;
    form.innerHTML = `
      <div class="step-head reveal in"><h1>메일로 받은 인증번호를 적어 주세요</h1>
        <p class="muted"><b>${Hank.esc(values.email)}</b> 로 인증번호를 보냈어요. 메일이 안 보이면 스팸함도 확인해 주세요.</p></div>
      <div class="form"><label class="field"><span class="field-label">인증번호</span>
        <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="메일로 받은 숫자 (6자리 또는 8자리)" class="code-input"></label>
        <div class="add-row"><button type="button" class="btn sm line" id="resend">인증번호 다시 받기</button><span class="note" id="resend-note"></span></div>
        <p class="note">이미 가입한 이메일이면 메일이 오지 않아요. 그럴 땐 <a href="login.html">로그인</a>해 주세요.</p></div>
      <div class="step-btns"><button type="button" class="btn line" id="edit-email">이메일 고치기</button><button type="submit" class="btn">인증하기</button></div>`;
    form.querySelector('[name=code]').focus();
  }
  function tick() {
    const b = document.getElementById('resend'), n = document.getElementById('resend-note');
    if (!b) return;
    b.disabled = cooldown > 0;
    n.textContent = cooldown > 0 ? `${cooldown}초 뒤에 다시 받을 수 있어요` : '';
    if (cooldown > 0) { cooldown--; setTimeout(tick, 1000); }
  }

  form.addEventListener('click', async (e) => {
    if (e.target.id === 'edit-email') { verifying = false; render(); return; }
    if (e.target.id === 'resend') {
      try { await Hank.resendCode(values.email); showToast('인증번호를 다시 보냈어요'); cooldown = 60; tick(); } catch (ex) { showToast(ex.message); }
      return;
    }
    if (e.target.id === 'prev') { HankForm.collect(form, values); i--; render(); }
    if (e.target.id === 'skip') {
      i++;
      if (i < sections.length) render();
      else finish().catch((ex) => { showToast(ex.message); i = sections.length - 1; });
    }
  });

  let busy = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    if (verifying) {
      const code = form.querySelector('[name=code]').value.replace(/\s/g, '');
      if (!/^\d{6,10}$/.test(code)) { showToast('메일로 받은 숫자를 빠짐없이 적어 주세요'); return; }
      busy = true;
      try {
        await Hank.verifyEmail(values.email, code);
        verifying = false;
        showToast('이메일 인증을 마쳤어요');
        i++; render();
      } catch (ex) { showToast(ex.message); } finally { busy = false; }
      return;
    }
    HankForm.collect(form, values);
    const err = HankForm.check(form, values);
    if (err) { showToast(err); return; }
    busy = true;
    try {
      if (sections[i].id === 'basic') {
        const r = await Hank.signupCheck(values.studentId, values.nickname, values.phone);
        if (r === 'banned') { showToast('진로국 결정으로 가입할 수 없는 학번·전화번호예요'); return; }
        if (r === 'student_id_taken') { showToast('이미 가입한 학번이에요. 로그인해 주세요'); return; }
        if (r === 'nickname_taken') { showToast('이미 쓰는 닉네임이에요. 다른 닉네임을 적어 주세요'); return; }
        // 이메일 인증: 인증번호 메일을 보내고 번호 입력 화면으로
        const sent = await Hank.startSignup(values.email, values.password);
        if (sent === 'sent') { cooldown = 60; renderCode(); tick(); return; }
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
    const v = { ...values };
    delete v.email; delete v.password;
    await Hank.saveMe(v);
    progress(sections.length);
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
