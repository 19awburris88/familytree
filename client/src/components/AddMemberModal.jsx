import { useState } from "react";
import { UserPlus } from "lucide-react";
import Modal from "./Modal";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function AddMemberModal({ onClose, onAdded }) {
  const [form, setForm] = useState({
    name: "", birth_year: "", role: "", generation: "3", location: "", gender: "M",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) { setError("Name is required"); return; }
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("fl_token");
      const payload = {
        ...form,
        birth_year: form.birth_year ? Number(form.birth_year) : null,
        generation: form.generation ? Number(form.generation) : null,
      };
      const res = await fetch(`${API_URL}/api/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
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
    <Modal title="Add Family Member" onClose={onClose}>
      <form onSubmit={submit} className="modal-form">
        {error && <p className="form-error">{error}</p>}

        <div className="form-grid-2">
          <div className="form-field">
            <label>Full Name *</label>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Marcus Burris"
              autoFocus
            />
          </div>
          <div className="form-field">
            <label>Birth Year</label>
            <input
              type="number"
              value={form.birth_year}
              onChange={(e) => set("birth_year", e.target.value)}
              placeholder="e.g. 2005"
              min="1900"
              max="2030"
            />
          </div>
          <div className="form-field">
            <label>Role</label>
            <input
              value={form.role}
              onChange={(e) => set("role", e.target.value)}
              placeholder="e.g. Son, Aunt, Cousin"
            />
          </div>
          <div className="form-field">
            <label>Generation</label>
            <select value={form.generation} onChange={(e) => set("generation", e.target.value)}>
              <option value="1">Generation 1</option>
              <option value="2">Generation 2</option>
              <option value="3">Generation 3</option>
              <option value="4">Generation 4</option>
            </select>
          </div>
        </div>

        <div className="form-field">
          <label>Location</label>
          <input
            value={form.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder="e.g. Chicago, IL"
          />
        </div>

        <div className="form-field">
          <label>Gender</label>
          <div className="radio-group">
            {[["M", "Male"], ["F", "Female"], ["O", "Other"]].map(([val, label]) => (
              <label key={val} className="radio-option">
                <input
                  type="radio"
                  name="gender"
                  value={val}
                  checked={form.gender === val}
                  onChange={() => set("gender", val)}
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <button className="primary-btn modal-submit" type="submit" disabled={loading}>
          <UserPlus size={18} /> {loading ? "Saving…" : "Add Member"}
        </button>
      </form>
    </Modal>
  );
}

export default AddMemberModal;
