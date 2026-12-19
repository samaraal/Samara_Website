// career-mobile-otp v1.0.0 (18-12-2026) — Samara careers page: WhatsApp OTP check of the applicant's mobile.
// Sends a 6-digit code from the ERP's WhatsApp number (Meta AUTHENTICATION template, copy-code button),
// verifies it, and after the application is saved marks career_applications.mobile_verified = true.
// Applicants who can't receive the code can still apply; HR then sees "Mobile not verified".
// Uses existing secrets WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_BUSINESS_ACCOUNT_ID.
// Optional: WHATSAPP_GRAPH_API_VERSION (default v25.0), CAREER_OTP_TEMPLATE (default samara_otp_code),
// CAREER_OTP_PEPPER (default: derived from the service-role key). Needs SQL 584. Deploy with Verify JWT OFF.
// Actions: send_otp, verify_otp, mark_application (public); setup_template, template_status (service role only).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED = ["https://samaraassistedliving.com", "https://www.samaraassistedliving.com", "https://samaraal.github.io", "http://localhost", "http://127.0.0.1"];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.some((o) => origin === o || origin.startsWith(o + ":")) ? origin : ALLOWED[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const enc = new TextEncoder();
const sha256 = async (v: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(v)))].map((x) => x.toString(16).padStart(2, "0")).join("");
const sixDigits = () => String((crypto.getRandomValues(new Uint32Array(1))[0] % 900000) + 100000);
function mobile91(v: unknown) {
  const d = String(v || "").replace(/\D/g, "");
  const ten = d.length === 12 && d.startsWith("91") ? d.slice(2) : d;
  if (!/^[6-9]\d{9}$/.test(ten)) throw new Error("bad_mobile");
  return "91" + ten;
}
const env = (k: string, d = "") => Deno.env.get(k) || d;
const GRAPH = () => `https://graph.facebook.com/${env("WHATSAPP_GRAPH_API_VERSION", "v25.0")}`;
const TEMPLATE = () => env("CAREER_OTP_TEMPLATE", "samara_otp_code");

async function sendCode(to: string, code: string) {
  const r = await fetch(`${GRAPH()}/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WHATSAPP_ACCESS_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to, type: "template",
      template: {
        name: TEMPLATE(), language: { code: "en" },
        components: [
          { type: "body", parameters: [{ type: "text", text: code }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
        ],
      },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error("career-otp send", JSON.stringify(j).slice(0, 500)); throw new Error("send_failed"); }
  return j;
}

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return out({ ok: false, error: "POST only" }, 405);
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(env("SUPABASE_URL"), serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const pepper = env("CAREER_OTP_PEPPER") || (await sha256("career-otp:" + serviceKey));
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  const action = String(body.action || "");
  const isService = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") === serviceKey;

  try {
    // ---------- one-time setup (service role only): create the AUTHENTICATION template ----------
    if (action === "setup_template" || action === "template_status") {
      if (!isService) return out({ ok: false, error: "service role only" }, 403);
      const waba = env("WHATSAPP_BUSINESS_ACCOUNT_ID");
      const auth = { Authorization: `Bearer ${env("WHATSAPP_ACCESS_TOKEN")}` };
      const list = await (await fetch(`${GRAPH()}/${waba}/message_templates?name=${TEMPLATE()}&fields=name,status,category,language,rejected_reason`, { headers: auth })).json();
      if (action === "template_status" || (list?.data || []).length) return out({ ok: true, existing: list?.data || [], error: list?.error?.message });
      const r = await fetch(`${GRAPH()}/${waba}/message_templates`, {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: TEMPLATE(), language: "en", category: "AUTHENTICATION",
          components: [
            { type: "BODY", add_security_recommendation: true },
            { type: "FOOTER", code_expiration_minutes: 10 },
            { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "Copy code" }] },
          ],
        }),
      });
      const j = await r.json();
      return out({ ok: r.ok, created: j }, r.ok ? 200 : 400);
    }

    // ---------- send a code ----------
    if (action === "send_otp") {
      const to = mobile91(body.mobile);
      const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { count } = await db.from("career_otp_challenges").select("id", { count: "exact", head: true }).eq("mobile", to).gte("created_at", since);
      if ((count || 0) >= 3) return out({ ok: false, error: "too_many" }, 429);
      const ipHash = await sha256((req.headers.get("x-forwarded-for") || "").split(",")[0].trim() + pepper);
      const { count: ipCount } = await db.from("career_otp_challenges").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
      if ((ipCount || 0) >= 10) return out({ ok: false, error: "too_many" }, 429);
      const code = sixDigits();
      const { data, error } = await db.from("career_otp_challenges")
        .insert({ mobile: to, otp_hash: await sha256(`${to}:${code}:${pepper}`), expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), ip_hash: ipHash })
        .select("id").single();
      if (error) throw error;
      await sendCode(to, code);
      return out({ ok: true, challenge_id: data.id, expires_in: 600 });
    }

    // ---------- check a code ----------
    if (action === "verify_otp") {
      const to = mobile91(body.mobile);
      const code = String(body.code || "").trim();
      if (!/^\d{6}$/.test(code)) return out({ ok: false, error: "bad_code" }, 400);
      const { data: c } = await db.from("career_otp_challenges").select("*").eq("id", String(body.challenge_id || "")).eq("mobile", to).maybeSingle();
      if (!c) return out({ ok: false, error: "not_found" }, 400);
      if (c.verified_at) return out({ ok: false, error: "used" }, 400);
      if (new Date(c.expires_at).getTime() < Date.now()) return out({ ok: false, error: "expired" }, 400);
      if ((c.attempts || 0) >= 5) return out({ ok: false, error: "too_many_attempts" }, 429);
      if ((await sha256(`${to}:${code}:${pepper}`)) !== c.otp_hash) {
        await db.from("career_otp_challenges").update({ attempts: (c.attempts || 0) + 1 }).eq("id", c.id);
        return out({ ok: false, error: "wrong_code" }, 400);
      }
      const token = crypto.randomUUID();
      await db.from("career_otp_challenges").update({ verified_at: new Date().toISOString(), verification_token: token }).eq("id", c.id);
      return out({ ok: true, verification_token: token });
    }

    // ---------- after the application is saved: mark its mobile as verified ----------
    if (action === "mark_application") {
      const to = mobile91(body.mobile);
      const appId = String(body.application_id || "").trim();
      const token = String(body.verification_token || "");
      if (!appId || !token) return out({ ok: false, error: "missing" }, 400);
      const { data: c } = await db.from("career_otp_challenges").select("id,verified_at,used_for_application")
        .eq("mobile", to).eq("verification_token", token).not("verified_at", "is", null).maybeSingle();
      if (!c) return out({ ok: false, error: "invalid_token" }, 400);
      if (c.used_for_application && c.used_for_application !== appId) return out({ ok: false, error: "used" }, 400);
      if (Date.now() - new Date(c.verified_at).getTime() > 7 * 24 * 3600 * 1000) return out({ ok: false, error: "expired" }, 400);
      const { data: apps } = await db.from("career_applications").select("id,mobile,created_at").eq("application_id", appId).limit(1);
      const app = apps?.[0];
      if (!app) return out({ ok: false, error: "application_not_found" }, 404);
      if (String(app.mobile || "").replace(/\D/g, "").slice(-10) !== to.slice(2)) return out({ ok: false, error: "mobile_mismatch" }, 400);
      if (Date.now() - new Date(app.created_at).getTime() > 2 * 3600 * 1000) return out({ ok: false, error: "too_late" }, 400);
      await db.from("career_applications").update({ mobile_verified: true, mobile_verified_at: c.verified_at, mobile_verified_via: "WhatsApp OTP" }).eq("id", app.id);
      await db.from("career_otp_challenges").update({ used_for_application: appId }).eq("id", c.id);
      return out({ ok: true });
    }
    return out({ ok: false, error: "unknown_action" }, 400);
  } catch (e) {
    const m = (e as Error)?.message || "error";
    console.error("career-mobile-otp", action, m);
    return out({ ok: false, error: m === "bad_mobile" || m === "send_failed" ? m : "server_error" }, m === "bad_mobile" ? 400 : 500);
  }
});
