import { useState, useEffect } from "react";
export default function Home({ navigate, api }) {
  const [kpis, setKpis] = useState(null);
  useEffect(() => { api("/api/kpis").then(setKpis).catch(()=>{}); }, []);
  const K = kpis || {};
  const cards = [
    { label: "Active Students", value: K.active_students?.toLocaleString()||"--", color: "", page: "students" },
    { label: "No IA (7 Days)", value: K.no_ia_7_days?.toLocaleString()||"--", color: "red", page: "attendance" },
    { label: "CORE Grad Plan", value: K.core_grad_plan?.toLocaleString()||"--", color: "gold", page: "graduation" },
    { label: "Off Track", value: K.off_track?.toLocaleString()||"--", color: "red", page: "graduation" },
    { label: "ILP Complete", value: K.ilp_complete?.toLocaleString()||"--", color: "teal", page: "ilp" },
    { label: "RTI Students", value: K.rti_students?.toLocaleString()||"--", color: "gold", page: "rti" },
    { label: "Avg GPA", value: K.avg_gpa||"--", color: "green", page: "students" },
  ];
  const quick = [
    ["No IAs this week","attendance"],["4-year cohort off track","graduation"],
    ["State test pass rates","state_tests"],["RTI by MDI","rti"],
    ["ILP completion","ilp"],["Post-secondary participation","post_sec"],
  ];
  return (
    <div>
      <div className="page-header">
        <h1>Epic Charter Schools</h1>
        <p>Student Intelligence Platform</p>
      </div>
      <div className="section-title">Key Metrics</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:"0.8rem",marginBottom:"1.5rem"}}>
        {cards.map((c,i) => (
          <div key={i} className={"kpi-card "+c.color} onClick={()=>navigate(c.page)} style={{cursor:"pointer"}}>
            <div className="kpi-num">{c.value}</div>
            <div className="kpi-label">{c.label}</div>
          </div>
        ))}
      </div>
      <div className="grid-2">
        <div>
          <div className="section-title">Quick Access</div>
          <div className="card" style={{padding:"0.4rem"}}>
            {quick.map(([label,page],i) => (
              <button key={i} onClick={()=>navigate(page)} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",background:"none",border:"none",borderBottom:i<quick.length-1?"1px solid #111827":"none",color:"#c8d4f0",cursor:"pointer",width:"100%",textAlign:"left",fontSize:"0.85rem",fontFamily:"DM Sans,sans-serif"}}
                onMouseEnter={e=>e.currentTarget.style.background="rgba(59,86,145,0.2)"}
                onMouseLeave={e=>e.currentTarget.style.background="none"}>
                <span style={{color:"#F5A623",fontWeight:700}}>{">"}</span>{label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="section-title">Graduation Focus</div>
          <div style={{display:"flex",flexDirection:"column",gap:"0.6rem"}}>
            {[
              {label:"CORE Grad Plan",pct:K.core_grad_plan&&K.active_students?Math.round(K.core_grad_plan/K.active_students*100):0,color:"#F5A623",note:"of HS on CORE"},
              {label:"ILP Completion",pct:K.ilp_complete&&K.active_students?Math.round(K.ilp_complete/K.active_students*100):0,color:"#00A99D",note:"completed"},
              {label:"On Track",pct:K.off_track&&K.active_students?100-Math.round(K.off_track/K.active_students*100):0,color:"#43a047",note:"on track"},
            ].map((item,i) => (
              <div key={i} className="card" style={{padding:"0.9rem 1.1rem"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                  <span style={{fontSize:"0.82rem",fontWeight:600}}>{item.label}</span>
                  <span style={{fontFamily:"Sora,sans-serif",fontWeight:800,color:item.color}}>{item.pct}%</span>
                </div>
                <div className="bar-bg" style={{height:8,borderRadius:4}}>
                  <div className="bar-fill" style={{width:item.pct+"%",background:item.color,height:"100%",borderRadius:4}} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}