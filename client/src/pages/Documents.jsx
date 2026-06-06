import { useEffect, useState } from "react";
import { Upload, FileText, BookOpen, Scale, GraduationCap, Folder, UtensilsCrossed } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const CATEGORY_CONFIG = {
  Recipe:    { icon: UtensilsCrossed, color: "#e07b39", bg: "#fff3eb" },
  Legal:     { icon: Scale,           color: "#2a9d8f", bg: "#e6f7f5" },
  History:   { icon: BookOpen,        color: "#6733c4", bg: "#f0e9ff" },
  Education: { icon: GraduationCap,   color: "#3a86ff", bg: "#eaf1ff" },
  General:   { icon: Folder,          color: "#8a8497", bg: "#f4f3f8" },
};

const ALL = "All";

function Documents() {
  const [docs, setDocs]     = useState([]);
  const [filter, setFilter] = useState(ALL);

  useEffect(() => {
    fetch(`${API_URL}/api/documents`).then((r) => r.json()).then(setDocs);
  }, []);

  const categories = [ALL, ...new Set(docs.map((d) => d.category))];
  const visible = filter === ALL ? docs : docs.filter((d) => d.category === filter);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Documents</h2>
          <p>The family vault — recipes, records, and history.</p>
        </div>
        <button className="primary-btn">
          <Upload size={18} /> Add Document
        </button>
      </div>

      <div className="filter-tabs">
        {categories.map((cat) => (
          <button
            key={cat}
            className={filter === cat ? "tab active" : "tab"}
            onClick={() => setFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="doc-list">
        {visible.map((doc) => {
          const cfg = CATEGORY_CONFIG[doc.category] || CATEGORY_CONFIG.General;
          const Icon = cfg.icon;
          return (
            <div key={doc.id} className="doc-card">
              <div className="doc-icon" style={{ background: cfg.bg, color: cfg.color }}>
                <Icon size={22} />
              </div>
              <div className="doc-body">
                <strong>{doc.title}</strong>
                <p>{doc.description}</p>
                <div className="doc-meta">
                  <span
                    className="category-badge"
                    style={{ background: cfg.bg, color: cfg.color }}
                  >
                    {doc.category}
                  </span>
                  {doc.date && <small>{doc.date}</small>}
                  {doc.added_by && <small>Added by {doc.added_by}</small>}
                </div>
              </div>
              <button className="doc-btn">
                <FileText size={16} /> View
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default Documents;
