const invalid = (status) => new Response(null, { status });
const prompts = {
  enhance:
    "Improve clarity, natural lighting, contrast and fine detail in this photo. Preserve the original subjects and composition.",
  variation:
    "Create a new artistic variation of this image. Keep the subject but change the lighting, viewpoint and composition.",
};
async function authorized(header, secret) {
  if (!secret || secret.length < 32 || !header) return false;
  const encode = new TextEncoder();
  const digest = async (s) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", encode.encode(s)));
  const [a, b] = await Promise.all([
    digest(header),
    digest("Bearer " + secret),
  ]);
  return a.reduce((diff, v, i) => diff | (v ^ b[i]), 0) === 0;
}
const worker = {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== "/image") return invalid(404);
    if (req.method !== "POST") return invalid(405);
    if (
      req.headers.has("origin") ||
      !(await authorized(
        req.headers.get("authorization"),
        env.AI_WORKER_SECRET,
      ))
    )
      return invalid(403);
    const size = Number(req.headers.get("content-length"));
    if (!size || size > 1500000) return invalid(413);
    const data = await req.formData().catch(() => null);
    if (!data) return invalid(400);
    const tool = data.get("tool"),
      prompt = data.get("prompt"),
      image = data.get("image");
    if (
      !["generate", "edit", "enhance", "variation"].includes(tool) ||
      typeof prompt !== "string" ||
      prompt.length > 1800 ||
      (!prompts[tool] && !prompt.trim())
    )
      return invalid(400);
    try {
      let output;
      if (tool === "generate") {
        if (image) return invalid(400);
        output = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
          prompt,
          steps: 4,
        });
      } else {
        if (
          !(image instanceof File) ||
          image.type !== "image/png" ||
          image.size < 24 ||
          image.size > 1300000
        )
          return invalid(400);
        const bytes = new DataView(await image.slice(0, 24).arrayBuffer());
        const w = bytes.getUint32(16),
          h = bytes.getUint32(20);
        if (
          bytes.getUint32(0) !== 0x89504e47 ||
          bytes.getUint32(4) !== 0x0d0a1a0a ||
          bytes.getUint32(12) !== 0x49484452 ||
          !w ||
          !h ||
          Math.max(w, h) > 500
        )
          return invalid(400);
        const form = new FormData();
        form.append("prompt", prompts[tool] || prompt);
        form.append("input_image_0", image, "reference.png");
        for (const [k, v] of [
          ["width", w],
          ["height", h],
        ])
          form.append(
            k,
            String(Math.max(256, Math.round((64 * v) / Math.max(w, h)) * 16)),
          );
        const multipart = new Response(form);
        output = await env.AI.run("@cf/black-forest-labs/flux-2-klein-9b", {
          multipart: {
            body: multipart.body,
            contentType: multipart.headers.get("content-type"),
          },
        });
      }
      if (typeof output?.image !== "string" || output.image.length > 16000000)
        return invalid(502);
      const bytes = Uint8Array.from(atob(output.image), (c) => c.charCodeAt(0));
      const magic = new DataView(bytes.buffer).getUint32(0);
      const type =
        magic >>> 8 === 0xffd8ff
          ? "image/jpeg"
          : magic === 0x89504e47
            ? "image/png"
            : magic === 0x52494646 &&
                String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
              ? "image/webp"
              : null;
      if (!type || bytes.length < 24) return invalid(502);
      return new Response(bytes, {
        headers: {
          "Content-Type": type,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (e) {
      return invalid(
        /429|quota|rate limit|capacity exceeded/i.test(String(e)) ? 429 : 502,
      );
    }
  },
};
export default worker;
