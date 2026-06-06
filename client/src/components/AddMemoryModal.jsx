import { useState } from "react";
import { Camera } from "lucide-react";
import Modal from "./Modal";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function AddMemoryModal({ onClose, onAdded }) {
  const [form, setForm] = useState({ title: "", date: "", category: "Gathering" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) { setError("Title is required"); return; }
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("fl_token");
      const res = await fetch(`${API_URL}/api/memories`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to save");
      onAdded(await res.json());
      onClose();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Modal title="Add Memory" onClose={onClose}>
      <form onSubmit={submit} className="modal-form">
        {error && <p className="form-error">{error}</p>}

        <div className="form-field">
          <label>Title *</label>
          <input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Family Cookout '25"
            autoFocus
          />
        </div>

        <div className="form-field">
          <label>Date</label>
          <input
            value={form.date}
            onChange={(e) => set("date", e.target.value)}
            placeholder="e.g. May 26, 2025"
          />
        </div>

        <div className="form-field">
          <label>Category</label>
          <select value={form.category} onChange={(e) => set("category", e.target.value)}>
            <option>Gathering</option>
            <option>Holiday</option>
            <option>Milestone</option>
            <option>General</option>
          </select>
        </div>

        <button className="primary-btn modal-submit" type="submit" disabled={loading}>
          <Camera size={18} /> {loading ? "Saving…" : "Save Memory"}
        </button>
      </form>
    </Modal>
  );
}

export default AddMemoryModal;
