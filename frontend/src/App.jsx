import { useState, useEffect, useCallback } from "react";
import Home from "./pages/Home";
import Attendance from "./pages/Attendance";
import Graduation from "./pages/Graduation";
import StateTests from "./pages/StateTests";
import RTI from "./pages/RTI";
import Students from "./pages/Students";
import StudentDetail from "./pages/StudentDetail";
import ILP from "./pages/ILP";
import PostSecondary from "./pages/PostSecondary";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const api = async (path) => {
  const res = await fetch(`${API}${path}`);
  return res.json();
};

const NAV = [
  { id: "home",          label: "Overview",       icon: "◈" },
  { id: "attendance",    label: "Attendance",      icon: "◎" },
  { id: "graduation",    label: "Graduation",      icon: "◉" },
  { id: "state_tests",   label: "State Tests",     icon: "◆" },
  { id: "rti",           label: "RTI Support",     icon: "◇" },
  { id: "ilp",           label: "ILP / Enrollment",icon: "◈" },
  { id: "post_sec",      label: "Post-Secondary",  icon: "◉" },
  { id: "students",      label: "Students",        icon: "◎" },
];

export default function App() {
  const [page, setPage] = useState("home");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [health, setHealth] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api("/api/health").then(setHealth).catch(() => {});
  }, []);

  const navigate = useCallback((p, student = null) => {
    setPage(p);
    setSelectedStudent(student);
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, []);

  const syncDate = health?.last_sync
    ? new Date(health.last_sync).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "Not synced";

  const pages = { home: Home, attendance: Attendance, graduation: Graduation,
    state_tests: StateTests, rti: RTI, ilp: ILP, post_sec: PostSecondary, students: Students };
  const PageComponent = selectedStudent ? StudentDetail : (pages[page] || Home);

  return (
    <div style={{ minHeight: "100vh", background: "#0f1623", color: "#e8edf5", fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:wght@400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #1a2235; }
        ::-webkit-scrollbar-thumb { background: #2d4070; border-radius: 4px; }
        .nav-item { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-radius: 10px;
          cursor: pointer; font-size: 0.85rem; font-weight: 500; color: #8899bb; transition: all 0.15s;
          border: none; background: none; width: 100%; text-align: left; }
        .nav-item:hover { background: rgba(59,86,145,0.3); color: #c8d4f0; }
        .nav-item.active { background: rgba(245,166,35,0.15); color: #F5A623; font-weight: 600; }
        .nav-icon { font-size: 1rem; width: 20px; text-align: center; }
        .card { background: #1a2235; border-radius: 14px; padding: 1.4rem; border: 1px solid #1e2d4a; }
        .kpi-card { background: #1a2235; border-radius: 14px; padding: 1.2rem 1.4rem;
          border: 1px solid #1e2d4a; border-top: 3px solid #1B2F5E; text-align: center; }
        .kpi-card.gold { border-top-color: #F5A623; }
        .kpi-card.teal { border-top-color: #00A99D; }
        .kpi-card.red  { border-top-color: #e53935; }
        .kpi-card.green { border-top-color: #43a047; }
        .kpi-num { font-family: 'Sora', sans-serif; font-size: 2rem; font-weight: 800; color: #e8edf5; }
        .kpi-label { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #556688; margin-top: 4px; }
        .section-title { font-family: 'Sora', sans-serif; font-size: 0.7rem; font-weight: 700;
          text-transform: uppercase; letter-spacing: 0.12em; color: #556688;
          padding-bottom: 8px; border-bottom: 1px solid #1e2d4a; margin-bottom: 1rem; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 20px; font-size: 0.7rem; font-weight: 700; }
        .badge-gold { background: rgba(245,166,35,0.15); color: #F5A623; }
        .badge-teal { background: rgba(0,169,157,0.15); color: #00A99D; }
        .badge-red  { background: rgba(229,57,53,0.15); color: #e53935; }
        .badge-navy { background: rgba(27,47,94,0.5); color: #7090cc; }
        .badge-green { background: rgba(67,160,71,0.15); color: #43a047; }
        .btn { padding: 8px 18px; border-radius: 8px; font-weight: 600; font-size: 0.82rem;
          cursor: pointer; border: none; transition: all 0.15s; }
        .btn-primary { background: #1B2F5E; color: white; }
        .btn-primary:hover { background: #243f7a; }
        .btn-gold { background: #F5A623; color: #1B2F5E; }
        .btn-gold:hover { background: #e09a1a; }
        .input { background: #111827; border: 1px solid #1e2d4a; border-radius: 8px;
          padding: 8px 12px; color: #e8edf5; font-size: 0.85rem; outline: none; width: 100%; }
        .input:focus { border-color: #3b5691; }
        .table-row { display: grid; padding: 10px 12px; border-bottom: 1px solid #111827;
          font-size: 0.82rem; align-items: center; }
        .table-row:hover { background: rgba(59,86,145,0.1); cursor: pointer; }
        .table-header { display: grid; padding: 8px 12px; font-size: 0.68rem; font-weight: 700;
          text-transform: uppercase; letter-spacing: 0.08em; color: #556688; }
        .bar-wrap { display: flex; align-items: center; gap: 8px; }
        .bar-bg { flex: 1; height: 8px; background: #111827; border-radius: 4px; overflow: hidden; }
        .bar-fill { height: 100%; border-radius: 4px; transition: width 0.5s; }
        .chip { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px;
          border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer;
          border: 1px solid #1e2d4a; background: #111827; color: #8899bb; transition: all 0.15s; }
        .chip.active { background: #1B2F5E; color: #c8d4f0; border-color: #3b5691; }
        .page-header { margin-bottom: 1.5rem; }
        .page-header h1 { font-family: 'Sora', sans-serif; font-size: 1.4rem; font-weight: 800; color: #e8edf5; }
        .page-header p { color: #556688; font-size: 0.85rem; margin-top: 4px; }
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
        .grid-3 { display: grid; grid-template-columns: repeat(3,1fr); gap: 1rem; }
        .grid-4 { display: grid; grid-template-columns: repeat(4,1fr); gap: 1rem; }
        @media (max-width: 768px) {
          .grid-2,.grid-3,.grid-4 { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* Sidebar */}
      <div style={{ display: "flex", minHeight: "100vh" }}>
        <div style={{ width: 220, background: "#0d1520", padding: "1.2rem 0.8rem",
          position: "fixed", top: 0, left: 0, height: "100vh", overflowY: "auto",
          borderRight: "1px solid #1e2d4a", zIndex: 100,
          display: menuOpen || window.innerWidth > 768 ? "flex" : "none",
          flexDirection: "column", gap: 4 }}>
          <div style={{ padding: "0 8px 16px", borderBottom: "1px solid #1e2d4a", marginBottom: 8 }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: "1rem", color: "#e8edf5" }}>
              Epic Insights
            </div>
            <div style={{ fontSize: "0.7rem", color: "#556688", marginTop: 2 }}>
              Synced: {syncDate}
            </div>
          </div>
          {NAV.map(n => (
            <button key={n.id} className={`nav-item ${page === n.id && !selectedStudent ? "active" : ""}`}
              onClick={() => navigate(n.id)}>
              <span className="nav-icon">{n.icon}</span>
              {n.label}
            </button>
          ))}
        </div>

        {/* Main */}
        <div style={{ marginLeft: 220, flex: 1, padding: "1.5rem", minHeight: "100vh" }}>
          {/* Mobile header */}
          <div style={{ display: "none", alignItems: "center", justifyContent: "space-between",
            marginBottom: "1rem", background: "#0d1520", padding: "12px 16px",
            borderRadius: 10, border: "1px solid #1e2d4a" }}
            className="mobile-header">
            <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800 }}>Epic Insights</span>
            <button onClick={() => setMenuOpen(!menuOpen)} style={{ background: "none", border: "none",
              color: "#e8edf5", fontSize: "1.2rem", cursor: "pointer" }}>
              {menuOpen ? "x" : "="}
            </button>
          </div>

          <PageComponent
            navigate={navigate}
            studentNumber={selectedStudent}
            api={api}
          />
        </div>
      </div>
    </div>
  );
}
