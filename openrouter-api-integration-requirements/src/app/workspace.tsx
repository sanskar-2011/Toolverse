"use client";
import { useState, useEffect, FormEvent } from "react";
import { Download } from "lucide-react";
import type { Tool } from "./catalog";
import { picture, transform } from "./process";
const choices: Record<string, string[]> = {
  convert: ["PNG", "JPEG", "WebP"],
  case: ["Uppercase", "Lowercase", "Title Case"],
  base64: ["Encode", "Decode"],
  url: ["Encode", "Decode"],
};
const labels: Record<string, string> = {
  timestamp: "Unix timestamp (seconds)",
  random: "Minimum",
  percent: "Percentage",
  length: "Meters",
  color: "HEX color",
  write: "What should we write?",
  edit: "Describe your edits",
  generate: "Describe your image",
};
export default function Workspace({ tool }: { tool: Tool }) {
  const [id, title, desc, Icon, color, category, kind] = tool;
  const image = category === 2,
    upload = image && id !== "generate",
    remote = kind === "text" || kind === "cloud",
    numeric = ["timestamp", "percent", "random", "length"].includes(id);
  const [option, O] = useState(choices[id]?.[0] ?? "75"),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [output, U] = useState(""),
    [link, L] = useState(""),
    [ext, X] = useState(""),
    [status, S] = useState(remote ? "Checking configuration…" : "");
  useEffect(() => {
    if (remote)
      fetch("/api/ai")
        .then((r) => r.json())
        .then((v) =>
          S(
            v[kind]
              ? ""
              : `Unavailable: ${kind === "text" ? "OpenRouter credentials are" : "the Cloudflare Worker connection is"} not configured. ${kind === "text" ? "Local text tools" : "Local image tools"} still work.`,
          ),
        )
        .catch(() => S("Could not reach the AI service."));
  }, [remote, kind]);
  useEffect(
    () => () => {
      if (link) URL.revokeObjectURL(link);
    },
    [link],
  );
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const raw = String(form.get("input") ?? "");
    B(true);
    E("");
    U("");
    L("");
    try {
      let blob: Blob | undefined;
      if (upload)
        blob = await picture(
          form.get("file") as File,
          id,
          option,
          Number(form.get("width")),
          Number(form.get("height")),
        );
      if (remote) {
        const body = new FormData();
        body.set("tool", id);
        body.set("prompt", raw);
        if (blob) body.set("image", blob, "reference.png");
        const res = await fetch("/api/ai", {
          method: "POST",
          body,
          signal: AbortSignal.timeout(65000),
        });
        if (!res.ok)
          throw Error(
            (await res.json().catch(() => null))?.error ||
              "AI service failed. Please try later.",
          );
        if (image) blob = await res.blob();
        else U((await res.json()).text);
      } else if (!image)
        U(transform(id, raw, option, String(form.get("second") ?? "1")));
      if (blob) {
        X(blob.type.split("/")[1]);
        L(URL.createObjectURL(blob));
        U(
          `${(blob.size / 1024).toFixed(1)} KB · ${blob.type.split("/")[1].toUpperCase()}`,
        );
      }
    } catch (e) {
      E(e instanceof Error ? e.message : "Processing failed.");
    } finally {
      B(false);
    }
  }
  return (
    <>
      <span className={"tile " + color}>
        <Icon />
      </span>
      <h2>{title}</h2>
      <p>
        {desc}{" "}
        {kind === "neural"
          ? "2× RDN · 512 × 512 maximum input."
          : kind === "cloud"
            ? "Processed by Cloudflare. Reference images are reduced to 500 px."
            : kind === "text"
              ? "Text is sent to a free OpenRouter model."
              : "Runs in this browser."}
      </p>
      {status && <p className="notice">{status}</p>}
      <form className="grid gap-4" onSubmit={run}>
        {upload && (
          <label>
            Reference image · up to 10 MB
            <input
              type="file"
              name="file"
              required
              accept="image/png,image/jpeg,image/webp"
            />
          </label>
        )}
        {(!upload || id === "edit") && (
          <label>
            {labels[id] || "Input text"}
            {numeric || id === "color" ? (
              <input
                name="input"
                type={numeric ? "number" : "text"}
                step="any"
                required
                placeholder={id === "color" ? "#285DFF" : ""}
              />
            ) : (
              <textarea
                required
                name="input"
                rows={5}
                maxLength={kind === "cloud" ? 1800 : remote ? 10000 : 200000}
                placeholder="Type or paste here…"
              />
            )}
          </label>
        )}
        {(id === "random" || id === "percent") && (
          <label>
            {id === "random" ? "Maximum" : "Of value"}
            <input type="number" step="any" name="second" required />
          </label>
        )}
        {choices[id] && (
          <label>
            Output
            <select value={option} onChange={(e) => O(e.target.value)}>
              {choices[id].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {id === "compress" && (
          <label>
            WebP quality · {option}%
            <input
              type="range"
              min="10"
              max="95"
              value={option}
              onChange={(e) => O(e.target.value)}
            />
          </label>
        )}
        {id === "resize" &&
          ["width", "height"].map((x) => (
            <label key={x}>
              Output {x} (px)
              <input
                required
                type="number"
                name={x}
                min={1}
                max={4096}
                defaultValue="512"
              />
            </label>
          ))}
        <button disabled={busy || !!status} className="primary">
          {busy
            ? "Processing…"
            : image
              ? `${id === "variation" ? "Create variation" : id === "convert" ? "Convert" : id[0].toUpperCase() + id.slice(1)}${id === "variation" ? "" : " image"}`
              : id === "write"
                ? "Generate text"
                : id === "summarize"
                  ? "Summarize"
                  : "Run tool"}
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {link && (
        <div
          style={{
            backgroundImage: `url(${link})`,
            height: 260,
            backgroundSize: "contain",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
          role="img"
          aria-label="Result"
        />
      )}
      {output && (
        <>
          <pre>{output}</pre>
          <a
            download={`toolverse-${id}.${link ? ext : "txt"}`}
            className="primary"
            href={
              link ||
              `data:text/plain;charset=utf-8,${encodeURIComponent(output)}`
            }
          >
            <Download />
            Download result
          </a>
        </>
      )}
    </>
  );
}
