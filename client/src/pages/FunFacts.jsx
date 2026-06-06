import { useEffect, useState } from "react";
import { Clock, Crown, Star, Map, Globe, Heart, Trophy, Dumbbell, BookOpen, Briefcase, Music } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const ICON_MAP = {
  clock:  Clock,
  crown:  Crown,
  star:   Star,
  map:    Map,
  globe:  Globe,
  heart:  Heart,
};

const ACHIEVEMENTS = [
  {
    icon: Trophy,
    color: "#e07b39",
    bg: "#fff3eb",
    title: "Athletes",
    body: "Competitive sports have run through the Burris bloodline for generations — from pickup courts in Indianapolis to organized leagues in Dallas.",
  },
  {
    icon: Briefcase,
    color: "#2a9d8f",
    bg: "#e6f7f5",
    title: "Entrepreneurs",
    body: "Family members have started and operated businesses, carrying an independent spirit across generations.",
  },
  {
    icon: BookOpen,
    color: "#6733c4",
    bg: "#f0e9ff",
    title: "Educators",
    body: "The Burris family values education deeply, with members who have dedicated themselves to learning and teaching.",
  },
  {
    icon: Dumbbell,
    color: "#3a86ff",
    bg: "#eaf1ff",
    title: "Fitness",
    body: "Taking care of the body is a family tradition — staying active, staying sharp.",
  },
  {
    icon: Music,
    color: "#e64949",
    bg: "#fff0f0",
    title: "Culture & Arts",
    body: "Music, style, and creative expression have always had a place in the Burris household.",
  },
];

function FunFacts() {
  const [stats, setStats] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/api/fun-facts`).then((r) => r.json()).then(setStats);
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Fun Facts</h2>
          <p>By the numbers and beyond — what makes the Burris family unique.</p>
        </div>
      </div>

      <div className="facts-grid">
        {stats.map((stat, i) => {
          const Icon = ICON_MAP[stat.icon] || Star;
          return (
            <div key={i} className="fact-card">
              <div className="fact-icon">
                <Icon size={22} />
              </div>
              <div className="fact-value">{stat.value}</div>
              <div className="fact-label">{stat.label}</div>
              {stat.sub && <div className="fact-sub">{stat.sub}</div>}
            </div>
          );
        })}
      </div>

      <div className="achievements-header">
        <h3>Family Achievements</h3>
        <p>The Burris name carries a legacy of excellence across many fields.</p>
      </div>

      <div className="achievements-grid">
        {ACHIEVEMENTS.map((a, i) => {
          const Icon = a.icon;
          return (
            <div key={i} className="achievement-card">
              <div className="achievement-icon" style={{ background: a.bg, color: a.color }}>
                <Icon size={24} />
              </div>
              <strong>{a.title}</strong>
              <p>{a.body}</p>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default FunFacts;
