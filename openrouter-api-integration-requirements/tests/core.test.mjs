import { test } from "node:test";
import assert from "node:assert/strict";
import { transform } from "../src/app/process.ts";
import { compatible, textAI, cloudAI } from "../src/app/api/ai/providers.ts";
import worker from "../worker/index.mjs";
import { readFileSync } from "node:fs";
const cases = [
  ["json", '{"a":1}', "", "", '{\n  "a": 1\n}'],
  ["count", "two words", "", "", "2 words\n9 characters\n1 min read"],
  ["case", "hELLo", "Title Case", "", "Hello"],
  ["clean", "hello   world", "", "", "hello world"],
  ["percent", "15", "", "200", "30"],
  ["random", "12", "", "12", "12"],
  ["length", "1", "", "1", "100 cm\n0.001 km\n3.2808 ft\n0.000621 mi"],
  ["timestamp", "0", "", "1", "1970-01-01T00:00:00.000Z"],
  ["color", "#ff0000", "", "", "rgb(255, 0, 0)\nhsl(0, 100%, 50%)"],
];
for (const [id, a, b, c, value] of cases)
  test(id, () => assert.equal(transform(id, a, b, c), value));
for (const id of ["base64", "url"])
  test(id, () =>
    assert.equal(
      transform(id, transform(id, "❤/a", "Encode", ""), "Decode", ""),
      "❤/a",
    ),
  );
test("invalid inputs", () => {
  for (const id of ["color", "json", "random", "timestamp"])
    assert.throws(() => transform(id, "bad", "", "1"));
});
const model = {
  id: "a:free",
  pricing: { prompt: "0", completion: "0" },
  architecture: { input_modalities: ["text"], output_modalities: ["text"] },
};
test("skip incompatible or paid models", () => {
  assert.ok(compatible(model));
  for (const m of [
    { ...model, id: "paid" },
    { ...model, architecture: {} },
    { ...model, pricing: { prompt: "2" } },
    { ...model, endpoints: [] },
  ])
    assert.ok(!compatible(m));
});
for (const status of [401, 402, 429, 503, 200, 0])
  test(`mock OpenRouter fallback ${status}`, async (t) => {
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, init) => {
      if (url.endsWith("models"))
        return Response.json({ data: [model, { ...model, id: "b:free" }] });
      calls.push([init.headers.Authorization, JSON.parse(init.body).model]);
      if (calls.length === 1) {
        if (!status) throw Error("offline");
        return new Response("bad", { status });
      }
      return Response.json({ choices: [{ message: { content: "ok" } }] });
    });
    const res = await textAI("write", "test", ["first", "second"]);
    assert.equal((await res.json()).text, "ok");
    assert.equal(calls.length, 2);
    assert.deepEqual(
      calls[1],
      [401, 402, 429].includes(status)
        ? ["Bearer second", "a:free"]
        : ["Bearer first", "b:free"],
    );
  });
test("mock quota exhausted: once per key", async (t) => {
  let count = 0;
  t.mock.method(globalThis, "fetch", async () => {
    count++;
    return new Response(null, { status: 429 });
  });
  assert.equal((await textAI("write", "test", ["one", "two"])).status, 429);
  assert.equal(count, 2);
});
test("worker rejects unauthorized or browser request", async () => {
  for (const headers of [{}, { origin: "https://other.example" }])
    assert.equal(
      (
        await worker.fetch(
          new Request("https://worker.example/image", {
            method: "POST",
            headers,
          }),
          {},
        )
      ).status,
      403,
    );
});
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a7sAAAAASUVORK5CYII=",
  "base64",
);
for (const tool of ["generate", "edit", "variation", "enhance"])
  test(`mock Next to Worker binding ${tool}`, async (t) => {
    const secret = crypto.randomUUID();
    process.env.AI_WORKER_URL = "https://worker.example/image";
    process.env.AI_WORKER_SECRET = secret;
    const expected = readFileSync("public/cube.webp");
    const AI = {
      run: async (name, params) => {
        if (tool === "generate") {
          assert.ok(name.endsWith("flux-1-schnell"));
          assert.equal(params.prompt, "test");
        } else {
          assert.ok(name.endsWith("flux-2-klein-9b"));
          const form = await new Response(params.multipart.body, {
            headers: { "content-type": params.multipart.contentType },
          }).formData();
          assert.equal(form.get("input_image_0").size, png.length);
        }
        return { image: expected.toString("base64") };
      },
    };
    t.mock.method(globalThis, "fetch", async (url, init) => {
      const req = new Request(url, init);
      req.headers.set(
        "content-length",
        String((await req.clone().arrayBuffer()).byteLength),
      );
      return worker.fetch(req, { AI, AI_WORKER_SECRET: secret });
    });
    const res = await cloudAI(
      tool,
      "test",
      tool === "generate"
        ? null
        : new File([png], "file.png", { type: "image/png" }),
    );
    assert.equal(res.status, 200);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), expected);
  });
