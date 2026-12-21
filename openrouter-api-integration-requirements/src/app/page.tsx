"use client";
import {
  Star,
  History,
  LayoutGrid,
  Moon,
  Sun,
  Search,
  List,
  X,
  Sparkles,
  ChevronRight,
  Download,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { categories, tools, Tool } from "./catalog";
import Workspace from "./workspace";
const tabs = [
  ["All Tools", LayoutGrid],
  ["Favorites", Star],
  ["Recent", History],
] as const;
export default function Home() {
  const [tab, T] = useState(0),
    [cat, C] = useState(0),
    [q, Q] = useState(""),
    [list, L] = useState(false),
    [dark, D] = useState(false),
    [fav, F] = useState<string[]>([]),
    [recent, R] = useState<string[]>([]),
    [active, A] = useState<Tool>(),
    [profile, P] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k" && !dialog.current?.open) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    const frame = requestAnimationFrame(() => {
      try {
        F(JSON.parse(localStorage.favorites || "[]"));
        R(JSON.parse(localStorage.recent || "[]"));
        D(localStorage.dark === "true");
        L(localStorage.list === "true");
      } catch {}
    });
    window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
    };
  }, []);
  function save(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
  function nav(i: number) {
    T(i);
    C(0);
    Q("");
  }
  function open(tool: Tool) {
    const r = [tool[0], ...recent.filter((x) => x !== tool[0])];
    R(r);
    save("recent", r);
    A(tool);
    dialog.current?.showModal();
  }
  function star(id: string) {
    const f = fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id];
    F(f);
    save("favorites", f);
  }
  const shown = (
    tab === 2 ? recent.flatMap((id) => tools.filter((t) => t[0] === id)) : tools
  ).filter(
    (t) =>
      (tab !== 1 || fav.includes(t[0])) &&
      (!cat || (cat === 1 ? t[6] !== "local" : cat === t[5])) &&
      `${t[1]} ${t[2]}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <div className="bar wrap">
          <button className="brand" onClick={() => nav(0)}>
            <svg
              width="37"
              height="38"
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden
            >
              <path fill="#275cff" d="M1 6Q1 4 4 4H36Q40 4 38 8L34 15H8Z" />
              <path d="M9 17L31 17L21 36Q20 38 18 35Z" fill="#3065ff" />
              <path fill="#86bbff" d="M9 17H21L15 28Z" />
              <path d="M23 4H36Q40 4 38 8L34 15H17Z" fill="#5289ff" />
            </svg>
            Toolverse <b>AI</b>
          </button>
          <nav>
            {tabs.map(([name, I], i) => (
              <button
                key={name}
                className={tab === i ? "selected" : ""}
                onClick={() => nav(i)}
              >
                <I />
                {name}
              </button>
            ))}
          </nav>
          <div className="settings">
            <button
              aria-label="Toggle theme"
              onClick={() => {
                D(!dark);
                save("dark", !dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <i />
            <button
              className="avatar"
              aria-label="Workspace settings"
              onClick={() => {
                P(true);
                dialog.current?.showModal();
              }}
            >
              TV
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="torus" />
          <div className="cube" />
          {["a", "b", "c", "d", "e", "f"].map((x) => (
            <span key={x} className={"shine " + x} />
          ))}
          <h1>
            All your tools, <em>one place.</em>
          </h1>
          <p>AI-powered and everyday tools to simplify your workflow.</p>
          <label className="search">
            <Search />
            <input
              ref={input}
              type="search"
              value={q}
              onChange={(e) => Q(e.target.value)}
              placeholder="Search tools..."
              aria-label="Search tools"
              onKeyDown={(e) => {
                if (e.key === "Enter" && shown[0]) open(shown[0]);
              }}
            />
            {q ? (
              <button aria-label="Clear search" onClick={() => Q("")}>
                <X />
              </button>
            ) : (
              <kbd>⌘ K</kbd>
            )}
          </label>
        </section>
        <div className="categories">
          {categories.map(([name, I], i) => (
            <button
              key={name}
              className={cat === i ? "chosen" : ""}
              onClick={() => C(i)}
            >
              <I />
              {name}
            </button>
          ))}
        </div>
        <div className="heading">
          <h2>
            {q ? "Search results" : tab ? tabs[tab][0] : categories[cat][0]}
          </h2>
          <small>{shown.length}</small>
          <div className="views">
            {[LayoutGrid, List].map((Icon, i) => (
              <button
                key={i}
                aria-label={i ? "List view" : "Grid view"}
                className={list === !!i ? "on" : ""}
                onClick={() => {
                  L(!!i);
                  save("list", !!i);
                }}
              >
                <Icon />
              </button>
            ))}
          </div>
        </div>
        <div className={list ? "cards rows" : "cards"}>
          {shown.map((tool) => {
            const [id, title, desc, Icon, color, , ,] = tool;
            return (
              <article key={id}>
                <button className="card" onClick={() => open(tool)}>
                  <span className={"tile " + color}>
                    <Icon />
                  </span>
                  <div>
                    <h3>
                      {title}
                      {tool[6] !== "local" && (
                        <span className="badge">
                          <Sparkles />
                          AI
                        </span>
                      )}
                    </h3>
                    <p>{desc}</p>
                  </div>
                  <ChevronRight className="arrow" />
                </button>
                <button
                  aria-label={"Favorite " + title}
                  aria-pressed={fav.includes(id)}
                  className="star"
                  onClick={() => star(id)}
                >
                  <Star />
                </button>
              </article>
            );
          })}
        </div>
        {!shown.length && (
          <section className="empty">
            <p>
              {q || cat
                ? "No matching tools."
                : tab === 1
                  ? "Star a tool to save it here."
                  : "Open a tool to see it here."}
            </p>
            <button className="primary" onClick={() => nav(0)}>
              Browse all tools
            </button>
          </section>
        )}
        <footer>
          Toolverse AI
          {process.env.NEXT_PUBLIC_ARCHIVE_AVAILABLE === "yes" && (
            <a href="/toolverse.zip" download>
              <Download />
              Source ZIP
            </a>
          )}
        </footer>
      </main>
      <dialog
        ref={dialog}
        onClose={() => {
          A(undefined);
          P(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className="panel">
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          {profile && (
            <>
              <h2>Your workspace</h2>
              <p>Favorites and recent tools are saved in this browser.</p>
              <button
                className="primary"
                onClick={() => {
                  R([]);
                  save("recent", []);
                }}
                disabled={!recent.length}
              >
                Clear recent tools ({recent.length})
              </button>
            </>
          )}
          {active && <Workspace tool={active} />}
        </div>
      </dialog>
    </div>
  );
}
