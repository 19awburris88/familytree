import { useEffect, useState } from "react";
import { Baby, Camera, Heart, Flag } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const CATEGORY_CONFIG = {
  Birth:     { icon: Baby,   color: "#6733c4", bg: "#f0e9ff" },
  Gathering: { icon: Camera, color: "#2a9d8f", bg: "#e6f7f5" },
  Holiday:   { icon: Heart,  color: "#e64949", bg: "#fff0f0" },
  Milestone: { icon: Flag,   color: "#e07b39", bg: "#fff3eb" },
};

function Timeline() {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/api/timeline`)
      .then((r) => r.json())
      .then(setEvents);
  }, []);

  // Group events by decade for visual separation
  const decades = events.reduce((acc, event) => {
    const decade = Math.floor(event.year / 10) * 10;
    (acc[decade] = acc[decade] || []).push(event);
    return acc;
  }, {});

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Family Timeline</h2>
          <p>Every chapter of the Burris story, in order.</p>
        </div>
      </div>

      <div className="timeline-wrap">
        {Object.entries(decades).map(([decade, decadeEvents]) => (
          <div key={decade} className="decade-block">
            <div className="decade-label">{decade}s</div>
            <div className="timeline-events">
              {decadeEvents.map((event, i) => {
                const cfg = CATEGORY_CONFIG[event.category] || CATEGORY_CONFIG.Gathering;
                const Icon = cfg.icon;
                return (
                  <div key={i} className="timeline-event">
                    <div className="timeline-year">{event.year}</div>
                    <div className="timeline-dot-col">
                      <div
                        className="timeline-dot"
                        style={{ background: cfg.color, boxShadow: `0 0 0 4px ${cfg.bg}` }}
                      >
                        <Icon size={14} color="white" />
                      </div>
                      <div className="timeline-line-seg" />
                    </div>
                    <div className="timeline-card">
                      <span
                        className="category-badge"
                        style={{ background: cfg.bg, color: cfg.color }}
                      >
                        {event.category}
                      </span>
                      <p>{event.title}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export default Timeline;
