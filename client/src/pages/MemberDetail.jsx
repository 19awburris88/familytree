import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, MapPin, Calendar, GitBranch, Users, Loader, Camera } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const REL_LABEL = {
  child_of: "Parent",
  spouse:   "Spouse",
};

function MemberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [member,     setMember]     = useState(null);
  const [relatives,  setRelatives]  = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [relTarget,  setRelTarget]  = useState("");
  const [relResult,  setRelResult]  = useState(null);
  const [relLoading, setRelLoading] = useState(false);
  const [uploading,  setUploading]  = useState(false);
  const photoInputRef = useRef(null);

  useEffect(() => {
    setMember(null);
    setRelatives([]);
    setRelResult(null);
    setRelTarget("");

    Promise.all([
      fetch(`${API_URL}/api/members/${id}`).then((r) => r.json()),
      fetch(`${API_URL}/api/members/${id}/relatives`).then((r) => r.json()),
      fetch(`${API_URL}/api/members`).then((r) => r.json()),
    ]).then(([m, rels, all]) => {
      setMember(m);
      setRelatives(rels);
      setAllMembers(all.filter((x) => x.id !== Number(id)));
    });
  }, [id]);

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const token = localStorage.getItem("token");
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(`${API_URL}/api/members/${id}/photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setMember(updated);
    } catch {
      alert("Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleRelationship() {
    if (!relTarget) return;
    setRelLoading(true);
    setRelResult(null);
    const res = await fetch(`${API_URL}/api/relationship?from_id=${id}&to_id=${relTarget}`);
    const data = await res.json();
    setRelResult(data);
    setRelLoading(false);
  }

  if (!member) {
    return (
      <div className="detail-loading">
        <Loader size={28} className="spin" /> Loading…
      </div>
    );
  }

  return (
    <>
      <button className="back-btn" onClick={() => navigate("/members")}>
        <ArrowLeft size={18} /> Back to Members
      </button>

      <div className="detail-hero">
        <div className="detail-avatar-wrap" onClick={() => photoInputRef.current?.click()}>
          {member.photo_url ? (
            <img
              src={`${API_URL}${member.photo_url}`}
              alt={member.name}
              className="detail-avatar-photo"
            />
          ) : (
            <div className="detail-avatar">{member.name[0]}</div>
          )}
          <div className="detail-avatar-overlay">
            {uploading ? <Loader size={18} className="spin" /> : <Camera size={18} />}
          </div>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handlePhotoUpload}
          />
        </div>

        <div className="detail-info">
          <div className="gen-badge" style={{ position: "static", marginBottom: 8 }}>
            Gen {member.generation}
          </div>
          <h2>{member.name}</h2>
          <p className="detail-role">{member.role}</p>
          <div className="detail-meta">
            {member.location  && <span><MapPin size={15} /> {member.location}</span>}
            {member.birth_year && <span><Calendar size={15} /> Born {member.birth_year}</span>}
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <section className="detail-section">
          <h3><Users size={18} /> Family Connections</h3>
          {relatives.length === 0 ? (
            <p className="empty-msg">No relationships recorded yet.</p>
          ) : (
            <div className="relatives-list">
              {relatives.map((rel) => (
                <div key={rel.id} className="relative-card" onClick={() => navigate(`/members/${rel.id}`)}>
                  <div className="rel-avatar">{rel.name[0]}</div>
                  <div>
                    <strong>{rel.name}</strong>
                    <small>{rel.role}</small>
                  </div>
                  <span className="rel-type-badge">{REL_LABEL[rel.rel_type] ?? rel.rel_type}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="detail-section">
          <h3><GitBranch size={18} /> Relationship Finder</h3>
          <p className="section-desc">
            How is {member.name.split(" ")[0]} related to someone else?
          </p>
          <div className="rel-finder">
            <select
              value={relTarget}
              onChange={(e) => { setRelTarget(e.target.value); setRelResult(null); }}
            >
              <option value="">Select a family member…</option>
              {allMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <button
              className="primary-btn"
              onClick={handleRelationship}
              disabled={!relTarget || relLoading}
            >
              {relLoading ? "…" : "Calculate"}
            </button>
          </div>

          {relResult && (
            <div className="rel-result">
              <strong>{relResult.relationship}</strong>
              {relResult.path?.length > 1 && (
                <div className="rel-path">
                  {relResult.path.map((name, i) => (
                    <span key={i}>
                      {name}
                      {i < relResult.path.length - 1 && <span className="path-arrow"> → </span>}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export default MemberDetail;
