export function transform(
  id: string,
  raw: string,
  option: string,
  second: string,
) {
  const text = raw.trim(),
    n = Number(text),
    b = Number(second);
  if (!text) throw Error("Enter an input first.");
  if (
    ["timestamp", "random", "percent", "length"].includes(id) &&
    (!Number.isFinite(n) || !Number.isFinite(b) || !second)
  )
    throw Error("Enter valid numbers.");
  switch (id) {
    case "json":
      try {
        return JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        throw Error("Invalid JSON. Check quotes, commas, and brackets.");
      }
    case "count": {
      const words = text.split(/\s+/).length;
      return `${words} words\n${[...raw].length} characters\n${Math.ceil(words / 200)} min read`;
    }
    case "case":
      return option === "Uppercase"
        ? raw.toUpperCase()
        : option === "Lowercase"
          ? raw.toLowerCase()
          : raw.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
    case "clean":
      return text.replace(/\s+/g, " ");
    case "base64":
      try {
        return option === "Encode"
          ? btoa(
              Array.from(new TextEncoder().encode(raw), (c) =>
                String.fromCharCode(c),
              ).join(""),
            )
          : new TextDecoder("utf-8", { fatal: true }).decode(
              Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
            );
      } catch {
        throw Error("Invalid Base64 or UTF-8.");
      }
    case "url":
      return option === "Encode"
        ? encodeURIComponent(raw)
        : decodeURIComponent(raw);
    case "timestamp":
      return new Date(n * 1000).toISOString();
    case "random":
      if (
        !Number.isSafeInteger(n) ||
        !Number.isSafeInteger(b) ||
        b < n ||
        !Number.isSafeInteger(b - n + 1)
      )
        throw Error("Enter an integer range with minimum ≤ maximum.");
      return String(n + Math.floor(Math.random() * (b - n + 1)));
    case "percent":
      return String((n * b) / 100);
    case "length":
      return `${n * 100} cm\n${n / 1000} km\n${(n / 0.3048).toFixed(4)} ft\n${(n / 1609.344).toFixed(6)} mi`;
    case "color": {
      if (!/^#?[\da-f]{6}$/i.test(text))
        throw Error("Use six hex digits, for example #285DFF.");
      const rgb = text
        .replace("#", "")
        .match(/../g)!
        .map((v) => parseInt(v, 16));
      const [r, g, bl] = rgb.map((x) => x / 255),
        hi = Math.max(r, g, bl),
        lo = Math.min(r, g, bl),
        d = hi - lo,
        l = (hi + lo) / 2;
      const hue = !d
        ? 0
        : hi === r
          ? (g - bl) / d
          : hi === g
            ? 2 + (bl - r) / d
            : 4 + (r - g) / d;
      return `rgb(${rgb.join(", ")})\nhsl(${Math.round((hue * 60 + 360) % 360)}, ${Math.round(d ? (100 * d) / (1 - Math.abs(2 * l - 1)) : 0)}%, ${Math.round(l * 100)}%)`;
    }
    default:
      throw Error("Unknown tool.");
  }
}
export async function picture(
  file: File,
  id: string,
  option: string,
  w: number,
  h: number,
) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error("Choose a JPEG, PNG or WebP up to 10 MB.");
  const img = await createImageBitmap(file).catch(() => {
    throw Error("The image could not be read.");
  });
  try {
    const { width, height } = img;
    if (width * height > 20000000)
      throw Error("Choose an image below 20 megapixels.");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    if (id === "upscale") {
      if (Math.max(width, height) > 512)
        throw Error("Choose an image up to 512 × 512 for local inference.");
      const tf = await import("@tensorflow/tfjs");
      if (tf.getBackend() !== "wasm") {
        const wasm = await import("@tensorflow/tfjs-backend-wasm");
        tf.env().set("WASM_HAS_MULTITHREAD_SUPPORT", false);
        wasm.setWasmPaths("/model/");
        if (!(await tf.setBackend("wasm"))) await tf.setBackend("cpu");
      }
      await tf.ready();
      const model = await tf.loadLayersModel("/model/model.json");
      try {
        canvas.width = width * 2;
        canvas.height = height * 2;
        const source = document.createElement("canvas"),
          tile = document.createElement("canvas");
        // Discard overlapping margins to keep convolution boundaries outside each final tile.
        const step = 128,
          pad = 12;
        for (let y = 0; y < height; y += step)
          for (let x = 0; x < width; x += step) {
            const left = Math.max(0, x - pad),
              top = Math.max(0, y - pad);
            source.width = Math.min(width, x + step + pad) - left;
            source.height = Math.min(height, y + step + pad) - top;
            source.getContext("2d")!.drawImage(img, -left, -top);
            const pixels = tf.tidy(() => {
              const out = model.predict(
                tf.browser.fromPixels(source).toFloat().expandDims(0),
              ) as import("@tensorflow/tfjs").Tensor;
              return out
                .squeeze([0])
                .clipByValue(0, 255)
                .round()
                .toInt() as import("@tensorflow/tfjs").Tensor3D;
            });
            try {
              await tf.browser.toPixels(pixels, tile);
            } finally {
              pixels.dispose();
            }
            const tw = Math.min(step, width - x) * 2,
              th = Math.min(step, height - y) * 2;
            ctx.drawImage(
              tile,
              (x - left) * 2,
              (y - top) * 2,
              tw,
              th,
              x * 2,
              y * 2,
              tw,
              th,
            );
            await tf.nextFrame();
          }
      } finally {
        model.dispose();
      }
    } else {
      const ratio = Math.min(1, 500 / Math.max(width, height));
      const local = ["compress", "resize", "convert"].includes(id);
      canvas.width =
        id === "resize"
          ? w
          : local
            ? width
            : Math.max(1, Math.round(width * ratio));
      canvas.height =
        id === "resize"
          ? h
          : local
            ? height
            : Math.max(1, Math.round(height * ratio));
      if (
        !canvas.width ||
        !canvas.height ||
        canvas.width * canvas.height > 20000000
      )
        throw Error("Invalid output size.");
      if (option === "JPEG") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    const mime =
      id === "compress"
        ? "image/webp"
        : id === "convert"
          ? "image/" + option.toLowerCase()
          : "image/png";
    const result = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Image export failed."))),
        mime,
        id === "compress" ? Number(option) / 100 : 0.94,
      ),
    );
    if (result.type !== mime)
      throw Error("Your browser cannot export that format.");
    return result;
  } finally {
    img.close();
  }
}
