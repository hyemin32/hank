// Hank 메일 알림 (Supabase Edge Function: notify-career)
// career_notices 표에 새 줄이 생기면(Database Webhook) 메일을 보내요.
//  - to_email 이 비어 있으면: 진로국 메일로 (새 가입·신고·관리자 신청·건의)
//  - to_email 이 있으면: 그 회원에게 (1:1 질문 받음, 내 질문에 답변, 내 분야 공개 질문)
// 필요한 비밀값(Edge Functions → Secrets):
//   GMAIL_USER          보내는 Gmail 주소 (가입 인증 메일에 쓰는 그 주소)
//   GMAIL_APP_PASSWORD  그 Gmail의 앱 비밀번호 16자리 (띄어쓰기 없이)
//   CAREER_EMAIL        알림을 받을 진로국 메일 주소
//   HANK_HOOK_SECRET    아무도 모르는 영어+숫자 20자 정도 (Webhook 헤더에도 똑같이 적어요)
//
// 스팸함으로 덜 가도록:
//   - 글자판(text)과 꾸민 판(HTML)을 같이 보내요. 링크는 하나만 넣어요.
//   - 신고 알림에는 신고된 글 내용(욕설 등)을 넣지 않아요. 내용은 관리자 화면에서 봐요.
//   - 받는 사람이 답장하면 보내는 Gmail로 가요(Reply-To). 수신 거부 헤더(List-Unsubscribe)도 넣어요.
import nodemailer from "npm:nodemailer@6.9.16";

const HOME = "https://hank-theta.vercel.app";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

Deno.serve(async (req) => {
  if (req.headers.get("x-hank-secret") !== Deno.env.get("HANK_HOOK_SECRET")) {
    return new Response("not allowed", { status: 401 });
  }
  const payload = await req.json().catch(() => ({}));
  const n = payload.record ?? payload;               // Webhook은 { record: 새 줄 } 모양으로 보내요
  if (!n || !n.title) return new Response("nothing to send", { status: 200 });

  const user = Deno.env.get("GMAIL_USER")!;
  const mail = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,                                         // Supabase는 25·587번을 막아서 465번을 써요
    secure: true,
    auth: { user, pass: (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s/g, "") },
  });

  const toMember = !!n.to_email;
  let body = String(n.body ?? "");
  if (n.kind === "report") {
    // 신고된 글 내용은 빼고 이유만 (욕설이 메일에 들어가면 스팸으로 분류되기 쉬워요)
    body = body.split("\n").filter((l) => !l.startsWith("내용:")).join("\n") +
      "\n신고된 글 내용은 관리자 화면 → 신고 탭에서 확인해 주세요.";
  }
  const link = toMember ? (n.link || `${HOME}/home.html`) : `${HOME}/admin.html`;
  const linkLabel = toMember ? "Hank에서 확인하기" : "관리자 화면 열기";
  const footer = toMember
    ? "Hank(행정학과 진로 네트워크)에 가입하셔서 받는 알림이에요. 메일 알림은 Hank → 내 프로필 → 메일 알림에서 끌 수 있어요."
    : "Hank(행정학과 진로 네트워크) 진로국 알림이에요.";

  const text = `${n.title}\n\n${body}\n\n${linkLabel}: ${link}\n\n${footer}`;
  const html = `<!doctype html><html lang="ko"><body style="margin:0;padding:24px;background:#FFF8EE;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#2B1E17">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #F1E3D3;border-radius:12px;padding:24px">
<p style="margin:0 0 4px;font-size:13px;color:#8C2F39">Hank 알림</p>
<h1 style="margin:0 0 16px;font-size:19px">${esc(n.title)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;white-space:pre-line">${esc(body)}</p>
<p style="margin:0 0 20px"><a href="${esc(link)}" style="display:inline-block;background:#EE6A24;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:14px">${linkLabel}</a></p>
<p style="margin:0;font-size:12px;color:#7a6a5f;line-height:1.5">${esc(footer)}</p>
</div></body></html>`;

  await mail.sendMail({
    from: { name: "Hank 알림", address: user },
    to: toMember ? n.to_email : Deno.env.get("CAREER_EMAIL"),
    replyTo: user,
    subject: `[Hank] ${n.title}`,
    text,
    html,
    headers: {
      "List-Unsubscribe": `<mailto:${user}?subject=unsubscribe>`,
      "X-Entity-Ref-ID": `hank-${n.id ?? Date.now()}`,   // 같은 제목 메일이 한 덩어리로 묶이지 않게
    },
  });
  return new Response("sent", { status: 200 });
});
