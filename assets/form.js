/* =====================================================================
   가입·프로필 입력 칸 그리기
   data.js 의 PROFILE_SECTIONS 를 읽어서 칸을 만들어요. 가입 화면과 내 프로필이 같이 써요.
   ===================================================================== */
const HankForm = (() => {
  const { esc } = Hank;

  const sectionsFor = (type) => PROFILE_SECTIONS.filter((s) => !s.for || s.for === type);
  const titleOf = (s, type) => (type === 'alumni' && s.titleAlumni) || s.title;
  const descOf = (s, type) => (type === 'alumni' && s.descAlumni) || s.desc;

  const chip = (v, on) => `<button type="button" class="chip" data-value="${esc(v)}" aria-pressed="${on ? 'true' : 'false'}">${esc(v)}</button>`;

  // 같은 뜻 말 → 목록 항목 (data.js 의 SYNONYMS)
  const squash = (t) => String(t || '').toLowerCase().replace(/[\s·().\-]/g, '');
  function canonical(val, options) {
    const k = squash(val);
    const exact = options.find((o) => squash(o) === k);
    if (exact) return exact;
    const hit = Object.entries(typeof SYNONYMS === 'undefined' ? {} : SYNONYMS).find(([o, words]) => options.includes(o) && words.some((w) => squash(w) === k));
    return hit ? hit[0] : val;
  }

  function field(f, values) {
    const v = values[f.key];
    // 가입한 뒤에는 이름·학번을 못 바꿔요 (고쳐야 하면 진로국에 문의)
    if (f.lockAfterSignup && values.id) {
      return `<label class="field" data-key="${f.key}" data-type="text"><span class="field-label">${esc(f.label)}<span class="lock">비공개</span></span><input type="text" value="${esc(v ?? '')}" readonly aria-readonly="true" class="locked"><span class="note">가입한 뒤에는 바꿀 수 없어요. 잘못 적었다면 진로국에 알려 주세요.</span></label>`;
    }
    const lock = f.private ? '<span class="lock" title="진로국·교수님·조교만 볼 수 있어요">비공개</span>' : '';
    const req = f.required ? ' required' : '';
    const label = f.label ? `<span class="field-label">${esc(f.label)}${f.required ? ' <em>*</em>' : ''}${lock}</span>` : '';
    const hint = f.hint ? `<span class="note">${esc(f.hint)}</span>` : '';
    switch (f.type) {
      case 'consent': {
        const rows = (PRIVACY_TEXT[f.text] || []).map(([k, t]) => `<tr><th>${esc(k)}</th><td>${esc(t)}</td></tr>`).join('');
        return `<div class="field consent" data-key="${f.key}" data-type="consent" data-required="1">${label}
          <table class="consent-table">${rows}</table>
          <label class="check"><input type="checkbox"${v ? ' checked' : ''}> 위 내용을 읽었고, 개인정보 수집·이용에 동의해요 (필수)</label></div>`;
      }
      case 'year':
        // 위아래 화살표를 누르면 2026부터 움직여요
        return `<label class="field" data-key="${f.key}" data-type="text">${label}<input type="number" inputmode="numeric" min="${f.min}" max="${f.max}" data-start="${f.start}" value="${esc(v ?? '')}" placeholder="${esc(f.placeholder || '')}"${req}>${hint}</label>`;
      case 'select':
        return `<label class="field" data-key="${f.key}" data-type="select">${label}<select${req}><option value="">골라 주세요</option>${f.options.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>${hint}</label>`;
      case 'chips': {
        const sel = v || [];
        const extra = sel.filter((x) => !f.options.includes(x));
        return `<div class="field" data-key="${f.key}" data-type="chips"${f.required ? ' data-required="1"' : ''}>${label}
          <div class="chips pick">${f.options.concat(extra).map((o) => chip(o, sel.includes(o))).join('')}</div>
          ${f.custom ? `<div class="add-row"><input type="text" placeholder="목록에 없으면 직접 적고 추가" aria-label="직접 입력"><button type="button" class="btn sm line add-btn">추가</button></div><span class="note">‘컴활’, ‘토익’처럼 목록에 있는 말과 같은 뜻이면 목록 항목으로 바꿔 넣어 실이 잘 이어지게 해요.</span>` : ''}${hint}</div>`;
      }
      case 'checks': {
        const sel = v || [];
        const extra = sel.filter((x) => !f.options.includes(x));
        return `<div class="field" data-key="${f.key}" data-type="checks">${label}
          <div class="check-grid">${f.options.concat(extra).map((o) => `<label class="check box"><input type="checkbox" value="${esc(o)}"${sel.includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</div>
          ${f.custom ? `<div class="add-row"><input type="text" placeholder="목록에 없으면 직접 적고 추가" aria-label="직접 입력"><button type="button" class="btn sm line add-btn">추가</button></div>` : ''}${hint}</div>`;
      }
      case 'story': {
        const kws = values[f.keywords] || [];
        return `<div class="field story" data-key="${f.key}" data-type="story" data-kw="${f.keywords}">${label}
          <textarea placeholder="${esc(f.placeholder || '')}">${esc(v || '')}</textarea>
          <div class="add-row"><button type="button" class="btn sm find-kw">키워드 찾기</button><span class="note">글을 읽고 매칭에 쓸 키워드를 골라 드려요. 맞는 것만 남겨 주세요.</span></div>
          <div class="chips kw-box">${kws.map((k) => chip(k, true)).join('')}</div></div>`;
      }
      default:
        return `<label class="field" data-key="${f.key}" data-type="text">${label}<input type="${['number', 'tel', 'email', 'password'].includes(f.type) ? f.type : 'text'}" value="${f.type === 'password' ? '' : esc(v ?? '')}" placeholder="${esc(f.placeholder || '')}"${f.type === 'password' ? ' autocomplete="new-password"' : f.type === 'email' ? ' autocomplete="email"' : ''}${req}>${hint}</label>`;
    }
  }

  // 이미 가입한 사람(values.id 있음)에게는 가입 전용 칸(이메일·비밀번호)을 안 보여 줘요
  const section = (s, values, type) => s.fields.filter((f) => (!f.for || f.for === type) && !(f.signupOnly && values.id)).map((f) => field(f, values)).join('');

  // 칩 누르기, 직접 추가, 키워드 찾기
  function wire(root) {
    root.addEventListener('click', (e) => {
      const c = e.target.closest('.chip');
      if (c && root.contains(c)) { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); return; }
      const add = e.target.closest('.add-btn');
      if (add) {
        const f = add.closest('.field');
        const inp = add.parentElement.querySelector('input');
        const raw = inp.value.trim();
        if (!raw) return;
        const opts = f.dataset.type === 'chips' ? [...f.querySelectorAll('.chip')].map((c) => c.dataset.value) : [...f.querySelectorAll('input[type=checkbox]')].map((c) => c.value);
        const val = canonical(raw, opts);
        if (val !== raw) showToast(`‘${raw}’은(는) 목록의 ‘${val}’(으)로 골랐어요. 같은 항목끼리 실이 이어져요`);
        else if (!opts.includes(val)) showToast(`‘${val}’을(를) 추가했어요. 같은 말을 쓴 사람과 이어지고, 선배 찾기 검색에도 나와요`);
        if (f.dataset.type === 'chips') {
          const ex = f.querySelector(`.chip[data-value="${CSS.escape(val)}"]`);
          if (ex) ex.setAttribute('aria-pressed', 'true'); else f.querySelector('.chips').insertAdjacentHTML('beforeend', chip(val, true));
        } else {
          const ex = [...f.querySelectorAll('input[type=checkbox]')].find((x) => x.value === val);
          if (ex) ex.checked = true; else f.querySelector('.check-grid').insertAdjacentHTML('beforeend', `<label class="check box"><input type="checkbox" value="${esc(val)}" checked> ${esc(val)}</label>`);
        }
        inp.value = '';
        return;
      }
      const find = e.target.closest('.find-kw');
      if (find) {
        const f = find.closest('.field');
        const text = f.querySelector('textarea').value;
        const box = f.querySelector('.kw-box');
        const found = Hank.extractKeywords(text);
        if (!text.trim()) { showToast('먼저 줄글을 적어 주세요'); return; }
        if (!found.length) { showToast('찾은 키워드가 없어요. 체크박스로 골라 주세요'); return; }
        found.forEach((k) => { if (!box.querySelector(`.chip[data-value="${CSS.escape(k)}"]`)) box.insertAdjacentHTML('beforeend', chip(k, true)); });
        box.classList.add('pop');
        setTimeout(() => box.classList.remove('pop'), 600);
        showToast(`키워드 ${found.length}개를 찾았어요. 아닌 건 눌러서 빼 주세요`);
      }
    });
    // 연도 칸: 비어 있을 때 화살표(키보드·마우스)를 누르면 시작 연도(2026)부터
    root.addEventListener('keydown', (e) => {
      const y = e.target.closest && e.target.closest('input[data-start]');
      if (y && !y.value && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); y.value = y.dataset.start; }
    });
    root.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('input[data-start]')) e.target.dataset.was = e.target.value; });
    root.addEventListener('input', (e) => {
      const y = e.target;
      if (!y.matches || !y.matches('input[data-start]')) return;
      if (!y.dataset.was && [y.min, y.max, '0', '1', '-1'].includes(y.value)) y.value = y.dataset.start;
      y.dataset.was = y.value;
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.add-row input')) { e.preventDefault(); e.target.parentElement.querySelector('.add-btn').click(); }
    });
  }

  function collect(root, into = {}) {
    root.querySelectorAll('.field[data-key]').forEach((f) => {
      const k = f.dataset.key;
      switch (f.dataset.type) {
        case 'chips': into[k] = [...f.querySelectorAll('.chip[aria-pressed="true"]')].map((c) => c.dataset.value); break;
        case 'checks': into[k] = [...f.querySelectorAll('input:checked')].map((c) => c.value); break;
        case 'story':
          into[k] = f.querySelector('textarea').value.trim();
          into[f.dataset.kw] = [...f.querySelectorAll('.kw-box .chip[aria-pressed="true"]')].map((c) => c.dataset.value);
          break;
        case 'select': into[k] = f.querySelector('select').value; break;
        case 'consent': into[k] = f.querySelector('input[type=checkbox]').checked; break;
        default: { const inp = f.querySelector('input'); into[k] = inp.type === 'password' ? inp.value : inp.value.trim(); }
      }
    });
    return into;
  }

  // 빈 칸 확인. 문제가 있으면 안내 문장을 돌려줘요.
  function check(root, values) {
    for (const f of root.querySelectorAll('.field[data-key]')) {
      const k = f.dataset.key;
      const name = f.querySelector('.field-label')?.childNodes[0]?.textContent.trim() || '이 항목';
      const req = f.querySelector('[required]') || f.dataset.required;
      if (f.dataset.type === 'consent') { if (!values[k]) return '개인정보 수집·이용에 동의해 주세요'; continue; }
      if (req && (!values[k] || (Array.isArray(values[k]) && !values[k].length))) return f.dataset.type === 'chips' ? '하나 이상 골라 주세요' : `${name}을(를) 적어 주세요`;
      if (k === 'phone' && values.phone && !/^01\d-?\d{3,4}-?\d{4}$/.test(values.phone)) return '전화번호를 숫자만 적어 주세요 (예: 01012345678)';
      if (k === 'email' && values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return '이메일 주소를 확인해 주세요';
      if (k === 'email' && values.email && /@([a-z0-9-]+\.)*(ac\.kr|edu)$/i.test(values.email.trim())) return '학교 메일은 인증번호가 오지 않아요. Gmail, 네이버 같은 개인 메일을 써 주세요';
      if (k === 'password' && values.password && values.password.length < 6) return '비밀번호는 6자 이상으로 적어 주세요';
      if (k === 'gradYear' && values.gradYear && (values.gradYear < 1970 || values.gradYear > 2026)) return '졸업 연도를 확인해 주세요';
      if (k === 'studentId' && values.studentId && !/^\d{8,10}$/.test(values.studentId)) return '학번은 숫자 8~10자리로 적어 주세요';
    }
    return '';
  }

  return { sectionsFor, titleOf, descOf, section, wire, collect, check };
})();
