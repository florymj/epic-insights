import { useState, useEffect } from "react";
export default function StudentDetail({ studentNumber, navigate, api }) {
  const [data, setData] = useState(null);
  useEffect(() => { if(studentNumber) api("/api/students/"+studentNumber).then(setData); }, [studentNumber]);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading student profile...</div>;
  const s = data.profile||{};
  const COLORS = {ELA:"#c8d4f0",Math:"#F5A623",Science:"#00A99D"};
  return (
    <div>
      <button onClick={()=>navigate("students")} style={{background:"none",border:"1px solid #1e2d4a",color:"#8899bb",padding:"6px 14px",borderRadius:8,cursor:"pointer",marginBottom:"1rem",fontSize:"0.82rem"}}>
        {"<"} Back to Students
      </button>
      <div style={{display:"flex",alignItems:"flex-start",gap:"1rem",marginBottom:"1.5rem"}}>
        <div style={{width:56,height:56,background:"#1B2F5E",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Sora,sans-serif",fontWeight:800,fontSize:"1.2rem",color:"#F5A623",flexShrink:0}}>
          {s.first_name?.[0]}{s.last_name?.[0]}
        </div>
        <div>
          <h1 style={{fontFamily:"Sora,sans-serif",fontWeight:800,fontSize:"1.4rem",color:"#e8edf5"}}>{s.student_name}</h1>
          <div style={{color:"#556688",fontSize:"0.82rem",marginTop:2}}>Grade {s.grade_level_display} | {s.school} | {s.mdi} | #{s.student_number}</div>
          <div style={{display:"flex",gap:6,marginTop:6,flexWrap:"wrap"}}>
            {s.sped&&s.sped!=="none"&&<span className="badge badge-gold">{s.sped}</span>}
            {(s.ell==="Y")&&<span className="badge badge-teal">ELL</span>}
            {s.rti_flag==="Yes"&&<span className="badge badge-red">RTI</span>}
            {s.grad_plan_type==="CORE"&&<span className="badge badge-gold">CORE Plan</span>}
            {s.graduation_track_status&&<span className={"badge "+(s.graduation_track_status==="On Track"?"badge-green":"badge-red")}>{s.graduation_track_status}</span>}
          </div>
        </div>
      </div>
      <div className="grid-3" style={{marginBottom:"1.2rem"}}>
        <div className="card"><div className="kpi-num">{s.ias_last_7_days ?? "--"}</div><div className="kpi-label">IAs Last 7 Days</div></div>
        <div className="card"><div className="kpi-num">{s.days_since_last_ia ?? "--"}</div><div className="kpi-label">Days Since Last IA</div></div>
        <div className="card"><div className="kpi-num">{s.cumulative_gpa ?? "--"}</div><div className="kpi-label">Cumulative GPA</div></div>
        <div className="card"><div className="kpi-num">{s.total_credits_earned ?? "--"}</div><div className="kpi-label">Credits Earned</div></div>
        <div className="card"><div className="kpi-num">{s.total_meetings_attended ?? "--"}</div><div className="kpi-label">Meetings Attended</div></div>
        <div className="card"><div className="kpi-num">{s.ilp_complete_date?"Done":"No"}</div><div className="kpi-label">ILP Complete</div></div>
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="section-title">State Test History</div>
          {data.state_tests?.length===0&&<div style={{color:"#556688",fontSize:"0.82rem"}}>No records found</div>}
          {data.state_tests?.map((t,i)=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:i<data.state_tests.length-1?"1px solid #111827":"none"}}>
              <div>
                <span style={{fontWeight:600,color:COLORS[t.subject]||"#e8edf5"}}>{t.subject}</span>
                <span style={{fontSize:"0.75rem",color:"#556688",marginLeft:8}}>YID {t.yearid}</span>
                {(t.fay==="1"||t.fay==="Y")&&<span className="badge badge-teal" style={{marginLeft:6}}>FAY</span>}
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontWeight:700,color:t.passed?"#43a047":"#e53935"}}>{t.perf_level}</div>
                <div style={{fontSize:"0.72rem",color:"#556688"}}>OPI: {t.opi}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="section-title">Recent IA Activity</div>
          {data.ia_history?.length===0&&<div style={{color:"#556688",fontSize:"0.82rem"}}>No recent activity</div>}
          {data.ia_history?.slice(0,14).map((r,i)=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:i<13?"1px solid #111827":"none",fontSize:"0.82rem"}}>
              <span style={{color:"#8899bb"}}>{r.score_date}</span>
              <span style={{fontWeight:600,color:r.valid_ias>0?"#43a047":"#e53935"}}>{r.valid_ias} IAs</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}