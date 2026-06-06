import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ZoomIn, ZoomOut, Maximize2, GitBranch, LayoutGrid, List, Network } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const NODE_W = 175;
const NODE_H = 84;
const H_GAP  = 90;
const V_GAP  = 130;
const PAD_X  = 90;
const PAD_Y  = 50;

const AVATAR_PALETTE = ["#6733c4", "#7c3aed", "#5b21b6", "#8b5cf6", "#4f46e5", "#9333ea"];

function avatarColor(id) {
  return AVATAR_PALETTE[id % AVATAR_PALETTE.length];
}

function initials(name = "") {
  return name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function computeLayout(members) {
  if (!members.length) return { positions: {}, canvasW: 600, canvasH: 400 };
  const byGen = {};
  members.forEach((m) => {
    if (!byGen[m.generation]) byGen[m.generation] = [];
    byGen[m.generation].push(m);
  });
  const sortedGens = Object.keys(byGen).map(Number).sort((a, b) => a - b);
  const maxPerRow  = Math.max(...Object.values(byGen).map((g) => g.length));
  const canvasW    = maxPerRow * NODE_W + (maxPerRow - 1) * H_GAP + 2 * PAD_X;
  const canvasH    = sortedGens.length * NODE_H + (sortedGens.length - 1) * V_GAP + 2 * PAD_Y;
  const positions  = {};
  sortedGens.forEach((gen, genIdx) => {
    const gm   = byGen[gen];
    const rowW = gm.length * NODE_W + (gm.length - 1) * H_GAP;
    const startX = (canvasW - rowW) / 2;
    gm.forEach((m, mIdx) => {
      positions[m.id] = { x: startX + mIdx * (NODE_W + H_GAP), y: PAD_Y + genIdx * (NODE_H + V_GAP) };
    });
  });
  return { positions, canvasW, canvasH };
}

// ── Tree (canvas) view ──────────────────────────────────────────────────────

function TreeView({ tree }) {
  const [transform, setTransform] = useState({ x: 60, y: 40, scale: 1 });
  const containerRef = useRef(null);
  const isDragging   = useRef(false);
  const lastMouse    = useRef({ x: 0, y: 0 });
  const navigate     = useNavigate();

  useEffect(() => {
    if (!tree.members.length || !containerRef.current) return;
    const { canvasW } = computeLayout(tree.members);
    const rect = containerRef.current.getBoundingClientRect();
    setTransform({ x: Math.max(PAD_X, (rect.width - canvasW) / 2), y: PAD_Y, scale: 1 });
  }, [tree.members.length]);

  const onMouseDown = useCallback((e) => {
    if (e.target.closest(".tree-node")) return;
    isDragging.current = true;
    lastMouse.current  = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }, []);

  const onMouseMove = useCallback((e) => {
    if (!isDragging.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
  }, []);

  const stopDrag = useCallback(() => { isDragging.current = false; }, []);

  const onWheel = useCallback((e) => {
    e.preventDefault();
    const rect   = containerRef.current.getBoundingClientRect();
    const mx     = e.clientX - rect.left;
    const my     = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setTransform((t) => {
      const newScale = Math.min(2.8, Math.max(0.3, t.scale * factor));
      return {
        x: mx - (mx - t.x) * (newScale / t.scale),
        y: my - (my - t.y) * (newScale / t.scale),
        scale: newScale,
      };
    });
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  const resetView = useCallback(() => {
    if (!containerRef.current) return;
    const { canvasW } = computeLayout(tree.members);
    const rect = containerRef.current.getBoundingClientRect();
    setTransform({ x: Math.max(PAD_X, (rect.width - canvasW) / 2), y: PAD_Y, scale: 1 });
  }, [tree.members]);

  const { positions, canvasW, canvasH } = computeLayout(tree.members);

  return (
    <>
      <div className="tree-view-controls">
        <button className="icon-btn" title="Zoom in"  onClick={() => setTransform((t) => ({ ...t, scale: Math.min(2.8, t.scale * 1.2) }))}><ZoomIn  size={18} /></button>
        <button className="icon-btn" title="Zoom out" onClick={() => setTransform((t) => ({ ...t, scale: Math.max(0.3, t.scale * 0.83) }))}><ZoomOut size={18} /></button>
        <button className="icon-btn" title="Reset view" onClick={resetView}><Maximize2 size={18} /></button>
      </div>

      <div
        ref={containerRef}
        className="tree-canvas"
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
      >
        <div
          className="tree-stage"
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: "0 0",
            width: canvasW,
            height: canvasH,
            position: "relative",
          }}
        >
          <svg width={canvasW} height={canvasH} style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none", overflow: "visible" }}>
            <defs>
              <linearGradient id="lineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#c4aff0" />
                <stop offset="100%" stopColor="#e8e0f8" />
              </linearGradient>
            </defs>
            {tree.edges.map(({ child_id, parent_id }, i) => {
              const p = positions[parent_id];
              const c = positions[child_id];
              if (!p || !c) return null;
              const px = p.x + NODE_W / 2, py = p.y + NODE_H;
              const cx = c.x + NODE_W / 2, cy = c.y;
              const midY = (py + cy) / 2;
              return <path key={i} d={`M${px},${py} C${px},${midY} ${cx},${midY} ${cx},${cy}`} stroke="url(#lineGrad)" strokeWidth={2.5} fill="none" />;
            })}
          </svg>

          {tree.members.map((m, idx) => {
            const pos = positions[m.id];
            if (!pos) return null;
            return (
              <div key={m.id} className="tree-node" style={{ left: pos.x, top: pos.y, width: NODE_W, height: NODE_H }} onClick={() => navigate(`/members/${m.id}`)}>
                <div className="tree-node-avatar" style={{ background: avatarColor(idx) }}>{m.name[0]}</div>
                <div className="tree-node-info">
                  <strong>{m.name.split(" ").slice(0, 2).join(" ")}</strong>
                  <small>{m.role}</small>
                  <span>{m.birth_year} —</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ── Grid view ───────────────────────────────────────────────────────────────

function GridView({ tree }) {
  const navigate = useNavigate();
  const byGen = {};
  tree.members.forEach((m) => {
    const g = m.generation ?? 0;
    if (!byGen[g]) byGen[g] = [];
    byGen[g].push(m);
  });
  const gens = Object.keys(byGen).map(Number).sort((a, b) => a - b);

  return (
    <div className="tree-grid-view">
      {gens.map((gen) => (
        <div key={gen} className="tree-grid-gen">
          <div className="tree-grid-gen-label">
            <GitBranch size={14} />
            Generation {gen}
            <span className="tree-grid-count">{byGen[gen].length}</span>
          </div>
          <div className="tree-grid-row">
            {byGen[gen].map((m, idx) => (
              <div key={m.id} className="tree-grid-card" onClick={() => navigate(`/members/${m.id}`)}>
                <div className="tree-grid-avatar" style={{ background: avatarColor(m.id) }}>
                  {initials(m.name)}
                </div>
                <div className="tree-grid-name">{m.name.split(" ").slice(0, 2).join(" ")}</div>
                {m.birth_year && <div className="tree-grid-year">b. {m.birth_year}</div>}
                {m.location   && <div className="tree-grid-loc">{m.location}</div>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── List view ───────────────────────────────────────────────────────────────

function ListView({ tree }) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState({});
  const byGen = {};
  tree.members.forEach((m) => {
    const g = m.generation ?? 0;
    if (!byGen[g]) byGen[g] = [];
    byGen[g].push(m);
  });
  const gens = Object.keys(byGen).map(Number).sort((a, b) => a - b);

  function toggle(gen) {
    setCollapsed((c) => ({ ...c, [gen]: !c[gen] }));
  }

  return (
    <div className="tree-list-view">
      {gens.map((gen) => (
        <div key={gen} className="tree-list-section">
          <button className="tree-list-header" onClick={() => toggle(gen)}>
            <div className="tree-list-header-left">
              <GitBranch size={15} />
              <span>Generation {gen}</span>
              <span className="tree-grid-count">{byGen[gen].length} members</span>
            </div>
            <span className="tree-list-chevron">{collapsed[gen] ? "›" : "˅"}</span>
          </button>

          {!collapsed[gen] && (
            <div className="tree-list-rows">
              {byGen[gen].map((m) => (
                <div key={m.id} className="tree-list-row" onClick={() => navigate(`/members/${m.id}`)}>
                  <div className="tree-list-avatar" style={{ background: avatarColor(m.id) }}>
                    {initials(m.name)}
                  </div>
                  <div className="tree-list-info">
                    <strong>{m.name}</strong>
                    {m.role && <span className="tree-list-role">{m.role}</span>}
                  </div>
                  <div className="tree-list-meta">
                    {m.birth_year && <span>b. {m.birth_year}{m.death_year ? ` – ${m.death_year}` : ""}</span>}
                    {m.location   && <span>{m.location}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

function FamilyTree() {
  const [tree, setTree] = useState({ members: [], edges: [] });
  const [view, setView] = useState("tree"); // "tree" | "grid" | "list"

  useEffect(() => {
    fetch(`${API_URL}/api/tree`).then((r) => r.json()).then(setTree);
  }, []);

  const gens = [...new Set(tree.members.map((m) => m.generation))].sort((a, b) => a - b);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Family Tree</h2>
          <p>{tree.members.length} members across {gens.length} generations</p>
        </div>
        <div className="tree-view-toggle">
          <button className={`view-toggle-btn${view === "tree" ? " active" : ""}`} onClick={() => setView("tree")} title="Canvas tree">
            <Network size={16} /> Tree
          </button>
          <button className={`view-toggle-btn${view === "grid" ? " active" : ""}`} onClick={() => setView("grid")} title="Grid by generation">
            <LayoutGrid size={16} /> Grid
          </button>
          <button className={`view-toggle-btn${view === "list" ? " active" : ""}`} onClick={() => setView("list")} title="List by generation">
            <List size={16} /> List
          </button>
        </div>
      </div>

      {view === "tree" && <TreeView tree={tree} />}
      {view === "grid" && <GridView tree={tree} />}
      {view === "list" && <ListView tree={tree} />}

      {view === "tree" && (
        <div className="gen-legend">
          {gens.map((gen) => (
            <div key={gen} className="gen-legend-item">
              <GitBranch size={14} />
              <span>Generation {gen}</span>
              <strong>{tree.members.filter((m) => m.generation === gen).length} members</strong>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default FamilyTree;
