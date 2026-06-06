import { useEffect, useState } from "react";
import { Camera, Upload, X } from "lucide-react";
import Modal from "../components/Modal";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function resolveUrl(url) {
  if (!url) return "";
  return url.startsWith("http") ? url : `${API_URL}${url}`;
}

const ALL = "All";

function Gallery() {
  const [photos, setPhotos]     = useState([]);
  const [filter, setFilter]     = useState(ALL);
  const [lightbox, setLightbox] = useState(null);
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/gallery`).then((r) => r.json()).then(setPhotos);
  }, []);

  function handleUploaded(newPhoto) {
    setPhotos((prev) => [newPhoto, ...prev]);
  }

  const categories = [ALL, ...new Set(photos.map((p) => p.category))];
  const visible    = filter === ALL ? photos : photos.filter((p) => p.category === filter);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Gallery</h2>
          <p>Every picture tells our story.</p>
        </div>
        <button className="primary-btn" onClick={() => setShowUpload(true)}>
          <Upload size={18} /> Upload Photo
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

      <div className="gallery-grid">
        {visible.map((photo) => (
          <div
            key={photo.id}
            className="gallery-card"
            onClick={() => setLightbox(photo)}
          >
            <img src={resolveUrl(photo.url)} alt={photo.title} loading="lazy" />
            <div className="gallery-overlay">
              <strong>{photo.title}</strong>
              <small>{photo.date}</small>
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lightbox-close" onClick={() => setLightbox(null)}>
            <X size={22} />
          </button>
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <img src={resolveUrl(lightbox.url)} alt={lightbox.title} />
            <div className="lightbox-info">
              <strong>{lightbox.title}</strong>
              <span className="category-badge" style={{ background: "#f0e9ff", color: "#6733c4" }}>
                <Camera size={12} /> {lightbox.category}
              </span>
              <small>{lightbox.date}</small>
              {lightbox.description && <p>{lightbox.description}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Upload modal */}
      {showUpload && (
        <UploadPhotoModal onClose={() => setShowUpload(false)} onUploaded={handleUploaded} />
      )}
    </>
  );
}

function UploadPhotoModal({ onClose, onUploaded }) {
  const [form, setForm]   = useState({ title: "", category: "Gatherings", date: "", description: "" });
  const [file, setFile]   = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [progress, setProgress] = useState(0);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function onFileChange(e) {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) { setError("Title is required"); return; }
    if (!file) { setError("Please select a photo"); return; }
    setLoading(true);
    setError("");
    setProgress(10);
    try {
      const token = localStorage.getItem("fl_token");
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("category", form.category);
      fd.append("date", form.date);
      fd.append("description", form.description);
      fd.append("file", file);
      setProgress(40);
      const res = await fetch(`${API_URL}/api/gallery/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      setProgress(90);
      if (!res.ok) throw new Error((await res.json()).detail || "Upload failed");
      setProgress(100);
      onUploaded(await res.json());
      onClose();
    } catch (err) {
      setError(err.message);
      setLoading(false);
      setProgress(0);
    }
  }

  return (
    <Modal title="Upload Photo" onClose={onClose} wide>
      <form onSubmit={submit} className="modal-form">
        {error && <p className="form-error">{error}</p>}

        <div
          className="upload-drop"
          onClick={() => document.getElementById("photo-file-input").click()}
        >
          {preview ? (
            <img src={preview} alt="preview" className="upload-preview" />
          ) : (
            <>
              <Upload size={32} />
              <span>Click to select a photo</span>
              <small>JPG, PNG, or WebP — any size</small>
            </>
          )}
          <input
            id="photo-file-input"
            type="file"
            accept="image/*"
            onChange={onFileChange}
            style={{ display: "none" }}
          />
        </div>

        {loading && progress > 0 && (
          <div className="upload-progress">
            <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
          </div>
        )}

        <div className="form-grid-2">
          <div className="form-field">
            <label>Title *</label>
            <input
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. Summer Cookout"
            />
          </div>
          <div className="form-field">
            <label>Category</label>
            <select value={form.category} onChange={(e) => set("category", e.target.value)}>
              <option>Gatherings</option>
              <option>Portraits</option>
              <option>Holidays</option>
              <option>Milestones</option>
              <option>General</option>
            </select>
          </div>
          <div className="form-field">
            <label>Date</label>
            <input
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
              placeholder="e.g. Jul 4, 2025"
            />
          </div>
          <div className="form-field">
            <label>Caption</label>
            <input
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Optional description"
            />
          </div>
        </div>

        <button className="primary-btn modal-submit" type="submit" disabled={loading}>
          <Upload size={18} /> {loading ? "Uploading…" : "Upload Photo"}
        </button>
      </form>
    </Modal>
  );
}

export default Gallery;
