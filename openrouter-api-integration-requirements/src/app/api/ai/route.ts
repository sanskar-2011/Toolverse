import { config, cloudAI, fail, textAI } from "./providers";
export const maxDuration = 60;
export function GET() {
  const { keys, worker } = config();
  return Response.json(
    { text: !!keys.length, cloud: !!worker },
    { headers: { "Cache-Control": "no-store" } },
  );
}
const limits = new Map<string, number[]>();
export async function POST(req: Request) {
  const h = req.headers,
    origin = h.get("origin");
  if (
    origin &&
    origin !== "https://" + h.get("host") &&
    origin !== "http://" + h.get("host")
  )
    return fail(403, "Origin not allowed.");
  const size = Number(h.get("content-length"));
  if (!size || size > 1500000) return fail(413, "Invalid request size.");
  if (!h.get("content-type")?.startsWith("multipart/form-data"))
    return fail(415, "Expected multipart data.");
  const ip = h.get("x-real-ip") || "local",
    now = Date.now();
  const recent = (limits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= 10)
    return fail(429, "Too many requests. Wait one minute.");
  if (limits.size > 10000) limits.clear();
  limits.set(ip, [...recent, now]);
  const form = await req.formData().catch(() => null);
  if (!form) return fail(400, "Invalid form data.");
  const tool = form.get("tool"),
    raw = form.get("prompt"),
    image = form.get("image");
  if (
    typeof tool !== "string" ||
    typeof raw !== "string" ||
    ![
      "write",
      "summarize",
      "generate",
      "edit",
      "enhance",
      "variation",
    ].includes(tool)
  )
    return fail(400, "Unknown or missing tool.");
  const prompt = raw.trim(),
    text = ["write", "summarize"].includes(tool),
    upload = !text && tool !== "generate";
  if (
    (!prompt && !["enhance", "variation"].includes(tool)) ||
    prompt.length > (text ? 10000 : 1800)
  )
    return fail(400, "Invalid prompt length.");
  if (
    upload
      ? !(
          image instanceof File &&
          image.type === "image/png" &&
          image.size >= 24 &&
          image.size <= 1300000
        )
      : image !== null
  )
    return fail(400, "Invalid reference image.");
  return text
    ? textAI(tool, prompt, config().keys)
    : cloudAI(tool, prompt, image as File | null);
}
