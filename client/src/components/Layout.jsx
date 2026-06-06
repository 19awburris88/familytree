import { useState, useEffect, useRef, useCallback } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  Home, GitBranch, Users, Heart, Clock, Image,
  Folder, Star, Settings, Search, Plus, Bell, LogOut,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import AddMemoryModal from "./AddMemoryModal";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showAddMemory, setShowAddMemory] = useState(false);

  // Search
  const [query,   setQuery]   = useState("");
  const [results, setResults] = useState([]);
  const [open,    setOpen]    = useState(false);
  const searchRef  = useRef(null);
  const debounceId = useRef(null);

  const doSearch = useCallback((q) => {
    if (!q.trim()) { setResults([]); setOpen(false); return; }
    const token = localStorage.getItem("token");
    fetch(`${API_URL}/api/members?q=${encodeURIComponent(q)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.json())
      .then((data) => { setResults(data.slice(0, 8)); setOpen(true); })
      .catch(() => {});
  }, []);

  function handleSearchChange(e) {
    const q = e.target.value;
    setQuery(q);
    clearTimeout(debounceId.current);
    debounceId.current = setTimeout(() => doSearch(q), 280);
  }

  function handleResultClick(id) {
    setQuery("");
    setResults([]);
    setOpen(false);
    navigate(`/members/${id}`);
  }

  // Close dropdown on outside click
  useEffect(() => {
    function onClickOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const initials = user?.name
    ? user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()
    : "?";

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <span>Burris</span>
          <small>LEGACY</small>
        </div>

        <nav>
          <NavLink to="/" end><Home size={20} /> Home</NavLink>
          <NavLink to="/tree"><GitBranch size={20} /> Family Tree</NavLink>
          <NavLink to="/members"><Users size={20} /> Members</NavLink>
          <NavLink to="/memories"><Heart size={20} /> Memories</NavLink>
          <NavLink to="/timeline" end><Clock size={20} /> Timeline</NavLink>
          <NavLink to="/gallery"><Image size={20} /> Gallery</NavLink>
          <NavLink to="/documents"><Folder size={20} /> Documents</NavLink>
          <NavLink to="/fun-facts"><Star size={20} /> Fun Facts</NavLink>
          <NavLink to="/settings"><Settings size={20} /> Settings</NavLink>
        </nav>

        <div className="sidebar-user">
          <div className="avatar">{initials}</div>
          <div className="sidebar-user-info">
            <strong>{user?.name}</strong>
            <small>{user?.email}</small>
          </div>
          <button className="logout-icon-btn" onClick={handleLogout} title="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div className="search" ref={searchRef}>
            <Search size={20} />
            <input
              placeholder="Search members, stories, and more…"
              value={query}
              onChange={handleSearchChange}
              onFocus={() => results.length && setOpen(true)}
              onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            />
            {open && results.length > 0 && (
              <div className="search-dropdown">
                {results.map((m) => (
                  <div key={m.id} className="search-result" onMouseDown={() => handleResultClick(m.id)}>
                    <div className="search-result-avatar">
                      {m.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                    </div>
                    <div className="search-result-info">
                      <strong>{m.name}</strong>
                      <small>{[m.role, m.location].filter(Boolean).join(" · ")}</small>
                    </div>
                    {m.birth_year && <span className="search-result-year">{m.birth_year}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
          <button className="primary-btn" onClick={() => setShowAddMemory(true)}>
            <Plus size={20} /> Add Memory
          </button>
          <Bell />
          <div className="profile">{initials}</div>
        </header>

        <Outlet />

        <footer className="site-footer">
          <span>© {new Date().getFullYear()} Burris Legacy — All rights reserved</span>
          <div className="footer-brand">
            <span className="footer-dot" />
            Created by <strong>&nbsp;More Smoke Dev</strong>
          </div>
        </footer>
      </main>

      {showAddMemory && (
        <AddMemoryModal onClose={() => setShowAddMemory(false)} onAdded={() => {}} />
      )}
    </div>
  );
}

export default Layout;
