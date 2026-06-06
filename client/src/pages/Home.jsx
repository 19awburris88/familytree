import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Gift, Map, GitBranch, Users, Heart } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function useCountUp(target, duration = 1400) {
  const [count, setCount] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (!target || started.current) return;
    started.current = true;
    const startTime = Date.now();
    const tick = () => {
      const elapsed  = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased    = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return count;
}

function Home() {
  const [members,  setMembers]  = useState([]);
  const [memories, setMemories] = useState([]);
  const [stats,    setStats]    = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadData() {
      const [mRes, memRes, sRes] = await Promise.all([
        fetch(`${API_URL}/api/members`),
        fetch(`${API_URL}/api/memories`),
        fetch(`${API_URL}/api/stats`),
      ]);
      setMembers(await mRes.json());
      setMemories(await memRes.json());
      setStats(await sRes.json());
    }
    loadData();
  }, []);

  return (
    <>
      <section className="hero-grid a1">
        <div className="hero-copy">
          <h1>
            OUR ROOTS.
            <span>OUR STORY.</span>
          </h1>
          <p>
            The Burris family tree is more than names — it&apos;s our journey,
            our culture, and our legacy.
          </p>
          <div className="hero-actions">
            <button className="primary-btn" onClick={() => navigate("/tree")}>
              <GitBranch size={20} /> Explore Family Tree
            </button>
            <button className="secondary-btn" onClick={() => navigate("/members")}>
              <Users size={20} /> View Members
            </button>
          </div>
        </div>

        <div className="tree-card">
          <div className="tree-level top">
            {members.slice(0, 2).map((m) => <PersonNode key={m.id} member={m} />)}
          </div>
          <div className="line" />
          <div className="tree-level">
            {members.slice(2).map((m) => <PersonNode key={m.id} member={m} />)}
          </div>
          <p className="sticker">Generations of greatness</p>
        </div>
      </section>

      <section className="dashboard-grid">
        <Card title="Latest Memories" icon={<Camera />} onViewAll={() => navigate("/memories")}>
          <div className="memory-row">
            {memories.slice(0, 2).map((memory) => (
              <div className="memory-card" key={memory.id}>
                <div className="memory-image" />
                <strong>{memory.title}</strong>
                <small>{memory.date}</small>
                <span>♡ {memory.likes}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Upcoming Birthdays" icon={<Gift />} onViewAll={() => navigate("/members")}>
          <div className="birthday-list">
            {members.slice(0, 3).map((member) => (
              <div
                className="birthday"
                key={member.id}
                onClick={() => navigate(`/members/${member.id}`)}
                style={{ cursor: "pointer" }}
              >
                <div className="avatar">{member.name[0]}</div>
                <div>
                  <strong>{member.name}</strong>
                  <small>{member.birth_year}</small>
                </div>
                <Gift size={18} />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Where We From?" icon={<Map />}>
          <div className="map-box">
            <p>Indianapolis, IN</p>
            <span>A major part of our story begins here.</span>
          </div>
        </Card>
      </section>

      <section className="stats-row">
        <div className="fun-fact a4">
          <h3>Fun Fact</h3>
          <p>We got athletes, artists, entrepreneurs, and future leaders in our bloodline.</p>
        </div>
        <Stat icon={<Users />}    value={stats?.family_members ?? 0} label="Family Members" />
        <Stat icon={<GitBranch />} value={stats?.generations   ?? 0} label="Generations"    />
        <Stat icon={<Heart />}    value={stats?.memories       ?? 0} label="Memories"       />
        <Stat icon={<Map />}      value={stats?.locations      ?? 0} label="Locations"      />
        <div className="legacy-tag a5">Countless Legacies</div>
      </section>
    </>
  );
}

function PersonNode({ member }) {
  return (
    <div className="person-node">
      <div className="avatar">{member.name[0]}</div>
      <strong>{member.name}</strong>
      <small>{member.birth_year} —</small>
    </div>
  );
}

function Card({ title, icon, children, onViewAll }) {
  return (
    <div className="card">
      <div className="card-title">
        {icon}
        <h3>{title}</h3>
        {onViewAll && (
          <button className="view-all-btn" onClick={onViewAll}>View All</button>
        )}
      </div>
      {children}
    </div>
  );
}

function Stat({ icon, value, label }) {
  const animated = useCountUp(value);
  return (
    <div className="stat">
      {icon}
      <strong>{animated}</strong>
      <span>{label}</span>
    </div>
  );
}

export default Home;
