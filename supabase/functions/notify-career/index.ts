// Hank 진로국 메일 알림 (Supabase Edge Function: notify-career)
// career_notices 표에 새 줄이 생기면(Database Webhook) 메일을 보내요.
//  - to_email 이 비어 있으면: 진로국 메일로 (새 가입·신고·관리자 신청·건의)
//  - to_email 이 있으면: 그 회원에게 (1:1 질문 받음, 내 질문에 답변, 내 분야 공개 질문)
// 필요한 비밀값(Edge Functions → Secrets):
//   GMAIL_USER          보내는 Gmail 주소 (가입 인증 메일에 쓰는 그 주소)
//   GMAIL_APP_PASSWORD  그 Gmail의 앱 비밀번호 16자리 (띄어쓰기 없이)
//   CAREER_EMAIL        알림을 받을 진로국 메일 주소
//   HANK_HOOK_SECRET    아무도 모르는 영어+숫자 20자 정도 (Webhook 헤더에도 똑같이 적어요)
import nodemailer from "npm:nodemailer@6.9.16";

const SITE = "https://hank-theta.vercel.app/admin.html";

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
  const text = toMember
    ? `${n.title}\n\n${n.body ?? ""}\n\nHank에서 확인하기: ${n.link ?? "https://hank-theta.vercel.app/home.html"}\n\n(이 메일은 Hank가 자동으로 보냈어요. 메일 알림은 Hank → 내 프로필에서 끌 수 있어요.)`
    : `${n.title}\n\n${n.body ?? ""}\n\n관리자 화면에서 확인해 주세요: ${SITE}\n(이 메일은 Hank가 자동으로 보냈어요)`;
  await mail.sendMail({
    from: `Hank 알림 <${user}>`,
    to: toMember ? n.to_email : Deno.env.get("CAREER_EMAIL"),
    subject: `[Hank] ${n.title}`,
    text,
  });
  return new Response("sent", { status: 200 });
});
