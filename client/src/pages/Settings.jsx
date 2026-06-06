import { useState, useRef } from "react";
import { User, Palette, Bell, Shield, Download, Upload, Info, ChevronRight, Check, FileText } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function Settings() {
  const [saved, setSaved] = useState(false);
  const [familyName, setFamilyName] = useState("Burris");
  const [tagline, setTagline]       = useState("Our Roots. Our Story.");
  const [notifications, setNotifications] = useState({ birthdays: true, memories: true, updates: false });

  // GEDCOM import state
  const gedFileRef = useRef(null);
  const [gedFile, setGedFile]         = useState(null);
  const [gedPreview, setGedPreview]   = useState(null);
  const [gedStatus, setGedStatus]     = useState("idle"); // idle | previewing | importing | done | error
  const [gedResult, setGedResult]     = useState(null);
  const [gedError, setGedError]       = useState("");

  async function handleGedSelect(e) {
    const f = e.target.files[0];
    if (!f) return;
    setGedFile(f);
    setGedPreview(null);
    setGedResult(null);
    setGedError("");
    setGedStatus("previewing");
    try {
      const token = localStorage.getItem("fl_token");
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch(`${API_URL}/api/import/gedcom/preview`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Preview failed");
      setGedPreview(await res.json());
      setGedStatus("idle");
    } catch (err) {
      setGedError(err.message);
      setGedStatus("error");
    }
  }

  async function handleGedImport() {
    if (!gedFile) return;
    setGedStatus("importing");
    setGedError("");
    try {
      const token = localStorage.getItem("fl_token");
      const fd = new FormData();
      fd.append("file", gedFile);
      const res = await fetch(`${API_URL}/api/import/gedcom`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Import failed");
      setGedResult(await res.json());
      setGedStatus("done");
    } catch (err) {
      setGedError(err.message);
      setGedStatus("error");
    }
  }

  async function exportData() {
    const [members, memories, photos, documents] = await Promise.all([
      fetch(`${API_URL}/api/members`).then((r) => r.json()),
      fetch(`${API_URL}/api/memories`).then((r) => r.json()),
      fetch(`${API_URL}/api/gallery`).then((r) => r.json()),
      fetch(`${API_URL}/api/documents`).then((r) => r.json()),
    ]);
    const blob = new Blob(
      [JSON.stringify({ family: familyName, members, memories, photos, documents, exported: new Date().toISOString() }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${familyName.toLowerCase()}-legacy-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleSave() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Settings</h2>
          <p>Manage your family platform.</p>
        </div>
        <button className="primary-btn" onClick={handleSave}>
          {saved ? <><Check size={16} /> Saved</> : "Save Changes"}
        </button>
      </div>

      <div className="settings-layout">
        <SettingsSection icon={<User size={18} />} title="Family Identity">
          <label className="settings-label">Family Name</label>
          <input
            className="settings-input"
            value={familyName}
            onChange={(e) => setFamilyName(e.target.value)}
          />
          <label className="settings-label">Tagline</label>
          <input
            className="settings-input"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
          />
        </SettingsSection>

        <SettingsSection icon={<Bell size={18} />} title="Notifications">
          <Toggle
            label="Birthday Reminders"
            sub="Get notified 3 days before family birthdays"
            checked={notifications.birthdays}
            onChange={(v) => setNotifications((n) => ({ ...n, birthdays: v }))}
          />
          <Toggle
            label="New Memories"
            sub="Notify when someone adds a memory"
            checked={notifications.memories}
            onChange={(v) => setNotifications((n) => ({ ...n, memories: v }))}
          />
          <Toggle
            label="Platform Updates"
            sub="News about new features"
            checked={notifications.updates}
            onChange={(v) => setNotifications((n) => ({ ...n, updates: v }))}
          />
        </SettingsSection>

        <SettingsSection icon={<Palette size={18} />} title="Appearance">
          <p className="settings-desc">Theme customization coming soon.</p>
          <div className="color-swatches">
            {["#6733c4", "#3a86ff", "#2a9d8f", "#e64949", "#e07b39"].map((c) => (
              <div
                key={c}
                className="color-swatch"
                style={{ background: c, outline: c === "#6733c4" ? `3px solid ${c}` : "none", outlineOffset: 3 }}
              />
            ))}
          </div>
        </SettingsSection>

        <SettingsSection icon={<Shield size={18} />} title="Privacy">
          <SettingsRow label="Profile Visibility" value="Family Only" />
          <SettingsRow label="Memory Sharing" value="Family Only" />
          <SettingsRow label="Search Indexing" value="Disabled" />
          <p className="settings-desc" style={{ marginTop: 12 }}>
            Full privacy controls coming with authentication.
          </p>
        </SettingsSection>

        <SettingsSection icon={<Download size={18} />} title="Data">
          <p className="settings-desc">
            Export a full JSON snapshot of your family data — members, memories, photos, and documents.
          </p>
          <button className="secondary-btn" onClick={exportData}>
            <Download size={16} /> Export Family Data
          </button>
        </SettingsSection>

        <SettingsSection icon={<FileText size={18} />} title="Import GEDCOM">
          <p className="settings-desc">
            Import a family tree from Ancestry, FamilySearch, or any GEDCOM&nbsp;5.5 file.
            Existing members are matched by name + birth year and skipped automatically.
          </p>

          {/* File picker */}
          <div
            className="upload-drop gedcom-drop"
            onClick={() => gedFileRef.current?.click()}
          >
            {gedFile ? (
              <><FileText size={24} /><span>{gedFile.name}</span><small>{(gedFile.size / 1024).toFixed(0)} KB</small></>
            ) : (
              <><Upload size={24} /><span>Click to select a .ged file</span><small>Ancestry, FamilySearch, MyHeritage all supported</small></>
            )}
            <input
              ref={gedFileRef}
              type="file"
              accept=".ged,.gedcom"
              onChange={handleGedSelect}
              style={{ display: "none" }}
            />
          </div>

          {/* Preview */}
          {gedStatus === "previewing" && (
            <p className="settings-desc" style={{ color: "#6733c4" }}>Scanning file…</p>
          )}
          {gedPreview && gedStatus !== "done" && (
            <div className="gedcom-preview">
              <div className="gedcom-stat">
                <strong>{gedPreview.total_individuals}</strong>
                <span>Individuals</span>
              </div>
              <div className="gedcom-stat">
                <strong>{gedPreview.total_families}</strong>
                <span>Families</span>
              </div>
              <div className="gedcom-stat">
                <strong>{gedPreview.year_range[0] ?? "?"}</strong>
                <span>Earliest birth</span>
              </div>
              <div className="gedcom-stat">
                <strong>{gedPreview.year_range[1] ?? "?"}</strong>
                <span>Latest birth</span>
              </div>
              {gedPreview.surnames.length > 0 && (
                <p className="gedcom-surnames">
                  Surnames: {gedPreview.surnames.join(", ")}
                  {gedPreview.surnames.length === 20 ? "…" : ""}
                </p>
              )}
            </div>
          )}

          {/* Result */}
          {gedStatus === "done" && gedResult && (
            <div className="gedcom-result">
              <Check size={18} />
              <div>
                <strong>Import complete!</strong>
                <small>
                  {gedResult.imported} new members · {gedResult.skipped} matched existing ·{" "}
                  {gedResult.relationships} relationships added
                </small>
              </div>
            </div>
          )}

          {/* Error */}
          {gedError && (
            <p className="form-error">{gedError}</p>
          )}

          {/* Import button */}
          {gedPreview && gedStatus !== "done" && (
            <button
              className="primary-btn"
              onClick={handleGedImport}
              disabled={gedStatus === "importing"}
              style={{ marginTop: 4 }}
            >
              <Upload size={16} />
              {gedStatus === "importing" ? "Importing…" : `Import ${gedPreview.total_individuals} People`}
            </button>
          )}
        </SettingsSection>

        <SettingsSection icon={<Info size={18} />} title="About">
          <SettingsRow label="Platform" value="Family Legacy" />
          <SettingsRow label="Version"  value="0.1.0" />
          <SettingsRow label="Backend"  value="Python · FastAPI · SQLite" />
          <SettingsRow label="Frontend" value="React · Vite" />
        </SettingsSection>
      </div>
    </>
  );
}

function SettingsSection({ icon, title, children }) {
  return (
    <div className="settings-section">
      <div className="settings-section-title">
        {icon}
        <h3>{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Toggle({ label, sub, checked, onChange }) {
  return (
    <div className="toggle-row">
      <div>
        <strong>{label}</strong>
        {sub && <small>{sub}</small>}
      </div>
      <button
        className={`toggle ${checked ? "on" : ""}`}
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
      >
        <span className="toggle-thumb" />
      </button>
    </div>
  );
}

function SettingsRow({ label, value }) {
  return (
    <div className="settings-row">
      <span>{label}</span>
      <span className="settings-row-value">
        {value} <ChevronRight size={14} />
      </span>
    </div>
  );
}

export default Settings;
