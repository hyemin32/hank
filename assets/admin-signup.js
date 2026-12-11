/* ===== 관리자(교수님·조교) 가입 =====
   ① 정보 입력 + 개인정보 동의 → ② 이메일 인증번호 → ③ 진로국 승인 기다리기
   진로국은 공용 계정을 쓰기 때문에 여기서 가입하지 않아요. */
(function () {
  const ROLES = { '교수님': 'professor', '조교': 'assistant' };
  const section = {
    fields: [
      { key: 'roleLabel', label: '역할', type: 'select', options: Object.keys(ROLES), required: true },
      { key: 'name', label: '이름', type: 'text', required: true, placeholder: '홍길동' },
      { key: 'phone', label: '전화번호', type: 'tel', required: true, placeholder: '01012345678', hint: '숫자만 적어 주세요.' },
      { key: 'email', label: '이메일 (로그인할 때 써요)', type: 'email', required: true, placeholder: 'name@gmail.com', hint: '로그인할 때마다 이 메일로 인증번호가 가요. 학교 메일(ac.kr)은 인증번호를 받을 수 없어요.' },
      { key: 'password', label: '비밀번호', type: 'password', required: true, placeholder: '6자 이상' },
      { key: 'privacyAgreed', label: '개인정보 수집·이용 동의', type: 'consent', required: true, text: 'PRIVACY_STAFF' },
    ],
  };
  const values = {};
  const form = document.getElementById('step');
  HankForm.wire(form);
  let verifying = false;
  let busy = false;

  function render() {
    verifying = false;
    document.getElementById('step-count').textContent = '1 / 2 · 정보 입력';
    form.innerHTML = `<div class="step-head"><h1>관리자 가입</h1><p class="muted">교수님·조교 계정을 만들어요. 가입하면 <b>진로국이 승인한 뒤</b> 관리자 화면을 쓸 수 있어요. 진로국은 공용 계정이 따로 있어서 가입하지 않아도 돼요.</p></div>
      <div class="form">${HankForm.section(section, values, 'staff')}</div>
      <div class="step-btns"><a class="btn line" href="index.html#join">처음으로</a><button type="submit" class="btn">인증번호 받기</button></div>`;
  }
  function renderCode() {
    verifying = true;
    document.getElementById('step-count').textContent = '2 / 2 · 이메일 인증';
    form.innerHTML = `<div class="step-head"><h1>메일로 받은 인증번호를 적어 주세요</h1><p class="muted"><b>${Hank.esc(values.email)}</b> 로 인증번호를 보냈어요. 메일이 안 보이면 스팸함도 확인해 주세요.</p></div>
      <div class="form"><label class="field"><span class="field-label">인증번호</span><input name="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="메일로 받은 숫자"></label>
      <div class="add-row"><button type="button" class="btn sm line" id="resend">인증번호 다시 받기</button></div></div>
      <div class="step-btns"><button type="button" class="btn line" id="back">정보 고치기</button><button type="submit" class="btn">가입 신청하기</button></div>`;
    form.querySelector('[name=code]').focus();
  }
  async function done() {
    await Hank.staffRegister(values.name, values.phone, ROLES[values.roleLabel], values.privacyAgreed);
    document.getElementById('step-count').textContent = '가입 신청 완료';
    form.innerHTML = `<div class="done-screen"><div class="done-yarn">${Hank.yarn('#8C2F39', 110)}</div>
      <h1>가입 신청을 마쳤어요</h1><p class="muted">진로국이 승인하면 관리자 화면을 쓸 수 있어요.<br>로그인할 때마다 이메일 인증번호와 개인정보 보호 서약을 확인해요.</p>
      <a class="btn big" href="admin.html">관리자 화면으로</a></div>`;
  }

  form.addEventListener('click', async (e) => {
    if (e.target.id === 'back') { render(); return; }
    if (e.target.id === 'resend') { try { await Hank.resendCode(values.email); showToast('인증번호를 다시 보냈어요'); } catch (ex) { showToast(ex.message); } }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    try {
      if (verifying) {
        const code = form.querySelector('[name=code]').value.replace(/\s/g, '');
        if (!/^\d{6,10}$/.test(code)) { showToast('메일로 받은 숫자를 빠짐없이 적어 주세요'); return; }
        await Hank.verifyEmail(values.email, code);
        await done();
        return;
      }
      HankForm.collect(form, values);
      const err = HankForm.check(form, values);
      if (err) { showToast(err); return; }
      const r = await Hank.startSignup(values.email, values.password);
      if (r === 'sent') renderCode(); else await done();
    } catch (ex) { showToast(ex.message); } finally { busy = false; }
  });
  render();
})();
