/* ===== 질문·답변·신고 도우미 ===== */
function qRow(q) {
  const n = q.answers.filter((a) => !a.hidden).length;
  // 숨긴 질문: 내용 대신 안내만 (쓴 사람은 제목도 보여요)
  if (q.hidden) {
    const mine = q.owner && q.owner === (Hank.me() || {}).id;
    return `<li data-qid="${q.id}" data-tags="" class="reveal"><div class="q hidden-post"><span class="tag">#${Hank.esc(q.tag)}</span>
      <div class="body">${mine ? `<a class="title" href="question.html?id=${q.id}">${Hank.esc(q.title)}</a>` : '<span class="title muted">🚫 숨긴 질문</span>'}<div class="sub">${Hank.esc(Hank.hiddenText(q.reason))} · ${Hank.esc(q.when)}</div></div></div></li>`;
  }
  return `<li data-qid="${q.id}" data-tags="${n >= 2 ? 'many' : n === 0 ? 'none' : ''}" class="reveal"><div class="q"><span class="tag">#${Hank.esc(q.tag)}</span>
    <div class="body"><a class="title" href="question.html?id=${q.id}">${Hank.esc(q.title)}</a><div class="sub">${q.anon ? '익명' : Hank.esc(Hank.nick(q.author)) + (Hank.badgeOf(Hank.member(q.author)) ? ` <span class="who-badge">${Hank.esc(Hank.badgeOf(Hank.member(q.author)))}</span>` : '')} · ${Hank.esc(q.when)}</div></div>
    <span class="stat${n >= 2 ? ' hot' : ''}">${n ? `답변 ${n}` : '답변 기다리는 중'}</span></div></li>`;
}

// 신고 창 열기. 신고하면 진로국 관리자 페이지에 바로 떠요.
function openReport(info) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  dlg.innerHTML = `<form method="dialog" class="form">
    <h2>이 ${info.kind === 'question' ? '질문' : '답변'} 신고하기</h2>
    <p class="note">신고는 진로국에 바로 전달돼요. 신고한 사람은 상대에게 알려지지 않아요.</p>
    <blockquote>${Hank.esc(info.text)}</blockquote>
    <p class="note">신고하면 진로국이 확인할 때까지 이 글은 바로 가려져요.</p>
    <div class="field"><span class="field-label">신고 이유</span>${REPORT_REASONS.map((r, i) => `<label class="check"><input type="radio" name="reason" value="${Hank.esc(r)}"${i === 0 ? ' checked' : ''}> ${Hank.esc(r)}</label>`).join('')}</div>
    <label class="field">더 알려 줄 내용 (선택)<textarea name="detail" rows="3"></textarea></label>
    <div class="step-btns"><button type="button" class="btn line" value="cancel">취소</button><button class="btn" value="ok">신고하기</button></div>
  </form>`;
  document.body.appendChild(dlg);
  dlg.querySelector('button[value=cancel]').onclick = () => dlg.close();
  dlg.addEventListener('close', async () => {
    if (dlg.returnValue === 'ok') {
      const f = dlg.querySelector('form');
      try {
        await Hank.addReport({ ...info, reason: f.reason.value + (f.detail.value.trim() ? ' · ' + f.detail.value.trim() : ''), auto: false });
        showToast('신고가 진로국에 접수됐어요. 진로국이 확인할 때까지 이 답변은 가려져요');
        if (info.onDone) info.onDone();
      } catch (ex) { showToast(ex.message); }
    }
    dlg.remove();
  });
  dlg.showModal();
}
