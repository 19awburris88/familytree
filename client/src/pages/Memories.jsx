import { useEffect, useState } from "react";
import { Heart, Camera, Tag } from "lucide-react";
import AddMemoryModal from "../components/AddMemoryModal";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const CATEGORY_COLORS = {
  Gathering: "#6733c4",
  Holiday:   "#e64949",
  Milestone: "#2a9d8f",
};

const CATEGORY_IMAGES = {
  Gathering: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=80",
  Holiday:   "https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=1200&q=80",
  Milestone: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80",
  default:   "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1200&q=80",
};

function Memories() {
  const [memories, setMemories] = useState([]);
  const [showAdd, setShowAdd]   = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/memories`)
      .then((r) => r.json())
      .then(setMemories);
  }, []);

  function handleAdded(newMemory) {
    setMemories((prev) => [newMemory, ...prev]);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Family Memories</h2>
          <p>Every story, moment, and milestone that matters.</p>
        </div>
        <button className="primary-btn" onClick={() => setShowAdd(true)}>
          <Camera size={18} /> Add Memory
        </button>
      </div>

      <div className="feed">
        {memories.map((memory) => (
          <MemoryCard key={memory.id} memory={memory} />
        ))}
      </div>

      {showAdd && (
        <AddMemoryModal onClose={() => setShowAdd(false)} onAdded={handleAdded} />
      )}
    </>
  );
}

function MemoryCard({ memory }) {
  const [liked, setLiked] = useState(false);
  const color = CATEGORY_COLORS[memory.category] || "#6733c4";
  const img   = CATEGORY_IMAGES[memory.category] || CATEGORY_IMAGES.default;

  return (
    <div className="feed-card">
      <div
        className="feed-image"
        style={{
          backgroundImage: `linear-gradient(rgba(0,0,0,0.18), rgba(0,0,0,0.05)), url(${img})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="feed-body">
        <div className="feed-meta">
          <span className="category-badge" style={{ background: color + "18", color }}>
            <Tag size={12} /> {memory.category}
          </span>
          <small>{memory.date}</small>
        </div>
        <h3>{memory.title}</h3>
        <button
          className={`like-btn${liked ? " liked" : ""}`}
          onClick={() => setLiked((l) => !l)}
        >
          <Heart size={16} fill={liked ? "#e64949" : "none"} color={liked ? "#e64949" : "currentColor"} />
          {memory.likes + (liked ? 1 : 0)}
        </button>
      </div>
    </div>
  );
}

export default Memories;
