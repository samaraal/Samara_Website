// career-cv-autofill v1.0.1 (18-12-2026)
// Reads an applicant's CV (PDF / image / Word .docx) on samaraassistedliving.com/careers.html
// and returns the application-form fields found in it, for the applicant to check before submitting.
// Uses the same GEMINI_API_KEY secret as the other Samara functions. Nothing is stored here.
// Deploy with "Verify JWT" OFF (public website, called with the publishable key).

import JSZip from "https://esm.sh/jszip@3.10.1";

const ALLOWED_ORIGINS = [
  "https://samaraassistedliving.com",
  "https://www.samaraassistedliving.com",
  "https://samaraal.github.io",
  "http://localhost",
  "http://127.0.0.1",
];
function cors(origin: string | null) {
  const ok = origin && ALLOWED_ORIGINS.some((o) => origin === o || origin.startsWith(o + ":"));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Vary": "Origin",
  };
}

const MAX_BYTES = 8 * 1024 * 1024;

const DEPARTMENTS: Record<string, string[]> = {
  "Nursing": ["Nurse Manager", "Nursing Supervisor", "Staff Nurse", "ANM"],
  "Caregiving": ["Senior Caregiver", "Caregiver", "Nursing Assistant"],
  "Medical": ["Duty Medical Officer – Part Time", "Visiting Doctor", "Medical Officer"],
  "Physiotherapy & Rehabilitation": ["Physiotherapist", "Rehabilitation Assistant"],
  "Housekeeping": ["Housekeeping Supervisor", "Housekeeping Staff", "Laundry Staff"],
  "Food & Kitchen": ["Dietician", "Cook", "Kitchen Assistant", "Food Service Assistant"],
  "Administration": ["Facility Administrator", "Manager", "Receptionist", "Administrative Assistant"],
  "HR": ["HR Manager", "HR Executive", "HR Assistant"],
  "Operations": ["Operations Manager", "Operations Executive", "Facility Coordinator"],
  "Accounts & Finance": ["Accountant", "Accounts Executive", "Accounts Assistant"],
  "Maintenance": ["Maintenance Supervisor", "Technician", "Electrician / Plumber"],
  "Security": ["Security Supervisor", "Security Guard"],
  "Transport": ["Driver", "Transport Coordinator"],
  "Marketing & Outreach": ["Marketing Executive", "Community Outreach Executive"],
};
const NURSING_DEPTS = ["ICU / Critical Care", "Emergency / Casualty", "Medical Ward", "Surgical Ward",
  "Operation Theatre", "Post-operative Care", "Geriatric / Elderly Care", "Palliative Care"];

const PROMPT = `You read a job applicant's CV / resume for Samara Assisted Living (a nursing care home in Chennai, Tamil Nadu, India).
Extract ONLY what is clearly written in the CV. Never guess or invent. Use "" (empty string) or [] when not found.
The CV may mix Tamil and English; return values in English (names as spelt in English in the CV).
Return JSON with exactly these keys:
{
 "name": applicant's full name without salutation,
 "gender": "Male" | "Female" | "Other" | "" (only if stated, or clearly implied by salutation Mr./Mrs./Ms./Miss or "Gender"/"Sex" field),
 "salutation": "Mr." | "Mrs." | "Ms." | "Miss" | "Dr." | "",
 "father_guardian_name": father's / mother's / guardian's / husband's name if written,
 "dob": date of birth as YYYY-MM-DD,
 "mobile": applicant's own 10-digit Indian mobile number (digits only, no +91),
 "email": applicant's email,
 "qualification": highest relevant qualification, short (e.g. "B.Sc Nursing", "GNM", "ANM", "BPT", "B.Com"),
 "last_institution": college / institute of the highest qualification,
 "course_details": course and year of passing, e.g. "B.Sc Nursing, 2025",
 "experience_level": "Fresher" | "Experienced" | "" (Experienced only if paid work experience is listed),
 "previous_workplace": most recent employer / hospital,
 "total_experience": total work experience, e.g. "3 years 6 months",
 "department": one of ${JSON.stringify(Object.keys(DEPARTMENTS))} or "" — the best fit for this applicant's profession,
 "designation": one of the designations for that department: ${JSON.stringify(DEPARTMENTS)} or "",
 "nursing_departments": list chosen only from ${JSON.stringify(NURSING_DEPTS)} for hospital areas the applicant worked in,
 "address": {"house_no":"","street_name":"","locality_area":"","village_town":"","taluk":"","district":"","state":"","pincode":"","landmark":""} — current / communication address,
 "permanent_address": same shape, only if a separate permanent / native address is written, else all "",
 "languages": list chosen from ["Tamil","English","Malayalam","Telugu","Hindi","Kannada"] if listed under languages known,
 "other_skills": short comma-separated list of key skills / certifications (max 200 characters),
 "driving": "Yes" if the CV mentions a driving licence or driving, else "",
 "blood_group": one of A+ A- B+ B- AB+ AB- O+ O- or ""
}
Do NOT return Aadhaar, PAN, passport or any ID numbers, salary, or marital details.`;

function b64(bytes: Uint8Array) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(s);
}

async function docxText(bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("This Word file could not be read.");
  return xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, 40000);
}

async function callGemini(parts: unknown[]) {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new Error("CV reader is not configured.");
  // Same model order as pharmacy-bill-scan (newest first, older as fallback).
  const models = [Deno.env.get("CV_GEMINI_MODEL"), "gemini-3.8-flash", "gemini-3.5-flash", "gemini-2.5-flash"].filter(Boolean) as string[];
  const errors: string[] = [];
  for (const model of [...new Set(models)]) {
    const thinking = /^gemini-2\./.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: "low" };
    for (const withThinking of [true, false]) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0,
              maxOutputTokens: 4000,
              ...(withThinking ? { thinkingConfig: thinking } : {}),
            },
          }),
        },
      );
      if (!r.ok) {
        const txt = (await r.text()).slice(0, 300);
        console.error("cv-gemini", model, r.status, txt);
        errors.push(`${model} ${r.status}`);
        if (r.status === 400 && withThinking) continue; // retry the same model without thinking settings
        break; // 404 / 429 / 5xx -> next model
      }
      const j = await r.json();
      const t = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
      try { return JSON.parse(t.replace(/^```json|```$/g, "").trim()); } catch { errors.push(`${model} unreadable`); break; }
    }
  }
  throw new Error("The CV could not be read just now (" + errors.join(", ") + ").");
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const arr = (v: unknown, allowed: string[]) =>
  Array.isArray(v) ? [...new Set(v.map((x) => str(x)).filter((x) => allowed.includes(x)))] : [];

function clean(x: any) {
  const addr = (a: any) => {
    const o: Record<string, string> = {};
    for (const k of ["house_no", "street_name", "locality_area", "village_town", "taluk", "district", "state", "pincode", "landmark"]) o[k] = str(a?.[k], 120);
    o.pincode = o.pincode.replace(/\D/g, "").slice(0, 6);
    return o;
  };
  const dept = Object.keys(DEPARTMENTS).includes(str(x?.department)) ? str(x.department) : "";
  const desig = dept && DEPARTMENTS[dept].includes(str(x?.designation)) ? str(x.designation) : "";
  const mobile = str(x?.mobile).replace(/\D/g, "").slice(-10);
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(str(x?.dob)) ? str(x.dob) : "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(x?.email)) ? str(x.email).toLowerCase() : "";
  return {
    name: str(x?.name, 100),
    gender: ["Male", "Female", "Other"].includes(str(x?.gender)) ? str(x.gender) : "",
    salutation: ["Mr.", "Mrs.", "Ms.", "Miss", "Dr."].includes(str(x?.salutation)) ? str(x.salutation) : "",
    father_guardian_name: str(x?.father_guardian_name, 100),
    dob,
    mobile: /^[6-9]\d{9}$/.test(mobile) ? mobile : "",
    email,
    qualification: str(x?.qualification, 100),
    last_institution: str(x?.last_institution, 150),
    course_details: str(x?.course_details, 150),
    experience_level: ["Fresher", "Experienced"].includes(str(x?.experience_level)) ? str(x.experience_level) : "",
    previous_workplace: str(x?.previous_workplace, 150),
    total_experience: str(x?.total_experience, 60),
    department: dept,
    designation: desig,
    nursing_departments: arr(x?.nursing_departments, NURSING_DEPTS),
    address: addr(x?.address),
    permanent_address: addr(x?.permanent_address),
    languages: arr(x?.languages, ["Tamil", "English", "Malayalam", "Telugu", "Hindi", "Kannada"]),
    other_skills: str(x?.other_skills, 250),
    driving: str(x?.driving) === "Yes" ? "Yes" : "",
    blood_group: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(str(x?.blood_group)) ? str(x.blood_group) : "",
  };
}

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers });
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Please choose your CV file.");
    if (file.size > MAX_BYTES) throw new Error("CV is larger than 8 MB — please upload a smaller file.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const name = (file.name || "").toLowerCase();
    let type = file.type || "";
    if (!type && name.endsWith(".pdf")) type = "application/pdf";

    let parts: unknown[];
    if (name.endsWith(".docx") || type.includes("officedocument.wordprocessingml")) {
      parts = [{ text: PROMPT + "\n\nCV TEXT:\n" + (await docxText(bytes)) }];
    } else if (type === "application/pdf" || /^image\/(jpeg|png|webp|heic|heif)$/.test(type)) {
      parts = [{ inlineData: { mimeType: type, data: b64(bytes) } }, { text: PROMPT }];
    } else if (name.endsWith(".doc")) {
      throw new Error("Old Word (.doc) files can't be read for auto-fill. Upload a PDF / .docx / photo of the CV, or fill the form yourself.");
    } else {
      throw new Error("Please upload the CV as PDF, Word (.docx) or a photo.");
    }

    const data = clean(await callGemini(parts));
    const found = Object.entries(data).filter(([, v]) =>
      Array.isArray(v) ? v.length : typeof v === "object" ? Object.values(v as object).some(Boolean) : !!v).length;
    return new Response(JSON.stringify({ ok: true, found, data }), { headers });
  } catch (e) {
    console.error("career-cv-autofill", String(e));
    return new Response(JSON.stringify({ ok: false, error: (e as Error).message || "CV could not be read." }), { status: 200, headers });
  }
});
