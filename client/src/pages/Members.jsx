import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Calendar, UserPlus } from "lucide-react";
import AddMemberModal from "../components/AddMemberModal";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function Members() {
  const [members, setMembers]   = useState([]);
  const [filter, setFilter]     = useState("all");
  const [showAdd, setShowAdd]   = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetch(`${API_URL}/api/members`)
      .then((r) => r.json())
      .then(setMembers);
  }, []);

  function handleAdded(newMember) {
    setMembers((prev) => [...prev, newMember]);
  }

  const generations = [...new Set(members.map((m) => m.generation))].sort((a, b) => a - b);
  const filtered =
    filter === "all" ? members : members.filter((m) => m.generation === Number(filter));

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Family Members</h2>
          <p>Meet the Burris family across every generation.</p>
        </div>
        <button className="primary-btn" onClick={() => setShowAdd(true)}>
          <UserPlus size={18} /> Add Member
        </button>
      </div>

      <div className="filter-tabs">
        <button
          className={filter === "all" ? "tab active" : "tab"}
          onClick={() => setFilter("all")}
        >
          All
        </button>
        {generations.map((gen) => (
          <button
            key={gen}
            className={filter === String(gen) ? "tab active" : "tab"}
            onClick={() => setFilter(String(gen))}
          >
            Gen {gen}
          </button>
        ))}
      </div>

      <div className="members-grid">
        {filtered.map((member) => (
          <MemberCard
            key={member.id}
            member={member}
            onClick={() => navigate(`/members/${member.id}`)}
          />
        ))}
      </div>

      {showAdd && (
        <AddMemberModal onClose={() => setShowAdd(false)} onAdded={handleAdded} />
      )}
    </>
  );
}

function MemberCard({ member, onClick }) {
  return (
    <div className="member-card" onClick={onClick} style={{ cursor: "pointer" }}>
      <div className="gen-badge">Gen {member.generation}</div>
      <div className="member-avatar">{member.name[0]}</div>
      <strong className="member-name">{member.name}</strong>
      <span className="member-role">{member.role}</span>
      <div className="member-meta">
        <span><MapPin size={14} /> {member.location}</span>
        <span><Calendar size={14} /> Born {member.birth_year}</span>
      </div>
    </div>
  );
}

export default Members;
