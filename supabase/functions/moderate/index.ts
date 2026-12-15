// Hank 부적절한 글 거르기 (Supabase Edge Function: moderate)
// 새 질문·답변이 올라오면(Database Webhook) Gemini AI가 읽고, 부적절하면 숨긴 뒤 진로국에 자동 신고해요.
// 필요한 비밀값(Edge Functions → Secrets):
//   GEMINI_API_KEY    Google AI Studio에서 만든 API 키 (절대 사이트 코드나 채팅에 올리지 마세요)
//   HANK_HOOK_SECRET  메일 알림에 쓰는 것과 같은 값 (Webhook 헤더 x-hank-secret 에도 같은 값)
//   GEMINI_MODEL      (선택) 쓸 모델 이름. 비워 두면 gemini-flash-lite-latest
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase가 자동으로 넣어 줘요.
// Gemini가 고장 나거나 무료 한도를 넘으면 그냥 넘어가요. (금지어 목록 거르기는 데이터베이스에서 계속 돼요)
import { createClient } from "npm:@supabase/supabase-js@2";

const PROMPT = `너는 대학교 행정학과 선후배 진로 커뮤니티 "Hank"의 게시글 검수자야.
아래 글이 다음 중 하나에 해당하면 flagged=true 로 판단해:
- 욕설, 비속어(초성·변형 표기 포함), 모욕, 비하, 혐오 표현
- 특정인을 향한 괴롭힘, 위협, 성적인 표현
- 실제 연락처가 들어 있는 내용: 전화번호, 이메일 주소, 카카오톡 ID, 오픈채팅·SNS 링크나 계정 이름
- 연락처를 '분명하게' 달라고 하거나 Hank 밖(카톡, 전화, DM, 오픈채팅 등)으로 옮겨서 따로 연락하자고 '분명하게' 말하는 내용
- 광고, 홍보, 스팸, 외부 링크로 유도
다음은 반드시 flagged=false 야 (헷갈리면 false 로 판단해):
- 진로·취업·공부에 대한 평범한 질문과 답변, 솔직한 조언이나 반대 의견
- "같이 해요", "같이 하실래요?", "같이 공부해요", "스터디 해요", "힘내요" 처럼 함께하자고 권하거나 응원하는 말 (연락처나 Hank 밖 연락 수단을 말하지 않았다면 괜찮아요)
- "ㅠㅠ", "ㅋㅋ" 같은 감정 표현, 가벼운 농담, 맞춤법이 틀린 글
- 회사·기관·시험·자격증 이름을 말하는 것
확실하게 위의 부적절한 경우에 해당할 때만 flagged=true 로 판단해.
reason 은 진로국이 보기 쉽게 한국어 한 문장으로 짧게 적어.

글:
"""
{{TEXT}}
"""`;

async function askGemini(text: string): Promise<{ flagged: boolean; category: string; reason: string }> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY 없음");
  const models = [Deno.env.get("GEMINI_MODEL"), "gemini-flash-lite-latest", "gemini-flash-latest"].filter(Boolean) as string[];
  let lastErr = "";
  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: PROMPT.replace("{{TEXT}}", text.slice(0, 4000)) }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              flagged: { type: "BOOLEAN" },
              category: { type: "STRING", enum: ["욕설·비하", "괴롭힘·성적", "연락처", "광고·스팸", "없음"] },
              reason: { type: "STRING" },
            },
            required: ["flagged", "category", "reason"],
          },
        },
      }),
    });
    if (res.status === 404) { lastErr = `${model} 없음`; continue; }        // 모델 이름이 바뀌었으면 다음 모델로
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const out = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!out) {
      // Gemini 자체 안전 필터가 막은 글이면 부적절한 글로 봐요
      if (data?.promptFeedback?.blockReason) return { flagged: true, category: "욕설·비하", reason: "AI 안전 필터가 막은 표현이에요" };
      throw new Error("Gemini 응답이 비어 있어요");
    }
    return JSON.parse(out);
  }
  throw new Error(lastErr || "쓸 수 있는 Gemini 모델이 없어요");
}

// deno-lint-ignore no-explicit-any
async function check(table: string, r: any): Promise<string> {
  const text = table === "questions" ? `${r.title ?? ""}\n${r.body ?? ""}` : `${r.body ?? ""}`;
  let verdict;
  try {
    verdict = await askGemini(text);
  } catch (e) {
    console.error("Gemini 검사 실패, 금지어 목록만 적용:", e);
    return "gemini failed";
  }
  console.log(table, r.id, verdict);
  if (!verdict.flagged) return "ok";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { error } = await sb.rpc("ai_flag", { p_table: table, p_id: r.id, p_reason: `${verdict.category} · ${verdict.reason}` });
  if (error) { console.error("숨기기 실패:", error); return "flag failed"; }
  return "flagged";
}

Deno.serve(async (req) => {
  if (req.headers.get("x-hank-secret") !== Deno.env.get("HANK_HOOK_SECRET")) {
    return new Response("not allowed", { status: 401 });
  }
  const payload = await req.json().catch(() => ({}));
  const table = payload.table as string;
  const r = payload.record;
  if (!r || !["answers", "questions"].includes(table)) return new Response("skip");
  if (r.hidden) return new Response("already hidden");                     // 금지어로 이미 숨긴 글

  // Webhook은 오래 기다려 주지 않아서, 먼저 "받았어요"라고 답하고 검사는 뒤에서 이어 가요
  const work = check(table, r);
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) { rt.waitUntil(work); return new Response("checking"); }
  return new Response(await work);
});
