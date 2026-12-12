/* =====================================================================
   페이지 시작 도우미
   1) Supabase에서 데이터를 불러오고
   2) 로그인이 필요한 페이지인데 로그인 전이면 로그인 화면으로 보내고
   3) 그다음에 type="text/hank" 로 표시한 화면 코드를 순서대로 실행해요.
   페이지마다 <body data-auth="member|staff|none"> 로 로그인 필요 여부를 정해요. (기본: member, 관리자 화면: staff)
   ===================================================================== */
(async function () {
  const need = document.body.dataset.auth || 'member';
  const here = location.pathname.split('/').pop() || 'index.html';
  // 준비가 끝나기 전에 누른 '보내기'는 무시해요 (페이지가 새로 고쳐지는 걸 막아요)
  let ready = false;
  document.addEventListener('submit', (e) => { if (!ready) e.preventDefault(); }, true);

  function showError(msg) {
    document.body.insertAdjacentHTML('afterbegin', `<div class="boot-error" role="alert">${Hank.esc(msg)} <button type="button" onclick="location.reload()">다시 시도</button></div>`);
  }

  try {
    await Hank.load();
  } catch (e) {
    showError('데이터를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    console.error(e);
    return;
  }

  if (Hank.isDemo()) {
    // 예시로 둘러보기: 로그인 없이 가상 정보로 보여 줘요. 관리자 화면은 '진로국 관리자'로 볼 때만
    const admin = Hank.demoPersona() === 'admin';
    if (need === 'staff' && !admin) { location.replace('home.html'); return; }
    if (need === 'member' && admin) { location.replace('admin.html'); return; }
  } else if (need === 'member') {
    if (!Hank.session()) { location.replace('login.html?next=' + encodeURIComponent(here + location.search + location.hash)); return; }
    if (Hank.staffStatus() !== 'none') { location.replace('admin.html'); return; }   // 관리자 계정은 관리자 화면만
    if (!Hank.me()) { location.replace('index.html#join'); return; }   // 계정은 있지만 프로필을 아직 안 만든 경우
    if (Hank.me().banned) { await Hank.logout(); location.replace('login.html?banned=1'); return; }
  } else if (need === 'staff') {
    if (!Hank.session()) { location.replace('login.html?next=admin.html'); return; }
  }

  // 화면 코드 실행 (순서대로)
  for (const old of [...document.querySelectorAll('script[type="text/hank"]')]) {
    const s = document.createElement('script');
    if (old.src) {
      s.src = old.getAttribute('src');
      await new Promise((ok) => { s.onload = ok; s.onerror = ok; document.body.appendChild(s); });
    } else {
      s.textContent = old.textContent;
      document.body.appendChild(s);
    }
  }
  ready = true;
  document.body.classList.add('hank-ready');
  document.dispatchEvent(new Event('hank:ready'));
})();
