/* ===== 시작 화면 효과 =====
   1) 화면에 들어오는 요소가 슝 하고 튀어나와요 (.reveal)
   2) 페이지를 지나가는 긴 실이 스크롤한 만큼 그려져요 */
(function () {
  // 기능 카드의 작은 실타래 그림
  document.querySelectorAll('.feat-yarn').forEach((el) => { el.innerHTML = Hank.yarn(el.dataset.color, 44); });
  document.querySelector('.join-yarn').innerHTML = Hank.yarn('#EE6A24', 96);

  // 이미 가입했으면 버튼 문구 바꾸기
  const me = Hank.isDemo() ? null : Hank.me();   // 예시 둘러보기 중이던 사람은 로그인 아님
  if (Hank.isDemo()) Hank.endDemo();
  const loggedIn = Hank.staffStatus() !== 'none' || !!me;
  if (Hank.staffStatus() !== 'none') {
    document.getElementById('go-home').textContent = '관리자 화면으로';
    document.getElementById('go-home').href = 'admin.html';
    document.getElementById('already').textContent = '관리자 화면으로';
    document.getElementById('already').href = 'admin.html';
  } else if (me) {
    document.getElementById('go-home').textContent = me.nickname + '님 홈으로';
    document.getElementById('already').textContent = me.nickname + '님, 이미 가입했어요 · 홈으로';
    document.getElementById('already').href = 'home.html';
    document.getElementById('go-home').href = 'home.html';
  }
  // 로그인한 상태면 '가입하기' 대신 '로그아웃'
  if (loggedIn) {
    const j = document.getElementById('go-join');
    j.textContent = '로그아웃'; j.href = '#';
    j.addEventListener('click', (e) => { e.preventDefault(); Hank.logout().then(() => location.reload()); });
  } else {
    document.getElementById('go-home').textContent = '로그인';
    document.getElementById('go-home').href = 'login.html';
    document.getElementById('already').textContent = '이미 가입했어요 · 로그인';
    document.getElementById('already').href = 'login.html';
  }

  // 1) 튀어나오기
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.2 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  // 2) 긴 실
  const svg = document.getElementById('story-thread');
  const path = document.getElementById('story-path');
  let len = 0;
  function build() {
    const H = document.documentElement.scrollHeight;
    const W = document.documentElement.clientWidth;
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const narrow = W < 760;
    const L = narrow ? 14 : W * 0.08, R = narrow ? W - 14 : W * 0.92;
    // 실이 지나갈 점: 첫 화면 로고에서 시작해 섹션마다 좌우로 오가며 가입 실타래까지
    const logo = document.querySelector('.hero-logo').getBoundingClientRect();
    const pts = [[logo.left + logo.width * 0.84, logo.top + window.scrollY + logo.height * 0.7]];
    document.querySelectorAll('.land-sec.knot').forEach((s) => {
      const r = s.getBoundingClientRect();
      pts.push([s.dataset.side === 'left' ? L : R, r.top + window.scrollY + r.height * 0.5]);
    });
    const y = document.querySelector('.join-yarn').getBoundingClientRect();
    pts.push([y.left + y.width / 2, y.top + window.scrollY + y.height * 0.4]);
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const dy = (y1 - y0) * 0.5;
      d += ` C ${x0} ${y0 + dy}, ${x1} ${y1 - dy}, ${x1} ${y1}`;
    }
    path.setAttribute('d', d);
    len = path.getTotalLength();
    path.style.strokeDasharray = len;
    draw();
  }
  function draw() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = Math.min(1, Math.max(0, (window.scrollY + window.innerHeight * 0.35) / (max + window.innerHeight * 0.35)));
    path.style.strokeDashoffset = len * (1 - p);
  }
  window.addEventListener('scroll', draw, { passive: true });
  window.addEventListener('resize', build);
  window.addEventListener('load', build);
  document.fonts && document.fonts.ready.then(build);
  build();
})();
