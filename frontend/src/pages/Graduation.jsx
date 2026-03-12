import { useState, useEffect } from "react";
export default function Graduation({ api }) {
  const [data, setData] = useState(null);
  const [mdi, setMdi] = useState("");
  const [mdis, setMdis] = useState([]);
  useEffect(() => { api("/api/filters/options").then(d=>setMdis(d.mdis||[])); }, []);
  useEffect(() => {
    const p = mdi ? "?mdi="+encodeURIComponent(mdi) : "";
    api("/api/dashboard/graduation"+p).then(setData);
  }, [mdi]);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading...</div>;
  const onTrack = data.by_track?.find(r=>r.graduation_track_status==="On Track")?.count||0;
  const offTrack = data.by_track?.find(r=>r.graduation_track_status==="Off Track")?.count||0;
  const core = data.by_plan?.find(r=>r.grad_plan_type==="CORE")?.count||0;
  const std = data.by_plan?.find(r=>r.grad_plan_type==="Standard")?.count||0;
  return (
    <div>
      <div className="page-header"><h1>Graduation Tracking</h1><p>Credits, cohorts, and grad plan analysis</p></div>
      <div style={{display:"flex",gap:8,marginBottom:"1.2rem",flexWrap:"wrap"}}>
        <span className={"chip"+(mdi===""?" active":"")} onClick={()=>setMdi("")}>All MDIs</span>
        {mdis.map(m=><span key={m} className={"chip"+(mdi===m?" active":"")} onClick={()=>setMdi(m)}>{m}</span>)}
      </div>
      <div className="grid-4" style={{marginBottom:"1.2rem"}}>
        <div className="kpi-card green"><div className="kpi-num">{onTrack.toLocaleString()}</div><div className="kpi-label">On Track</div></div>
        <div className="kpi-card red"><div className="kpi-num">{offTrack.toLocaleString()}</div><div className="kpi-label">Off Track</div></div>
        <div className="kpi-card gold"><div className="kpi-num">{core.toLocaleString()}</div><div className="kpi-label">CORE Plan</div></div>
        <div className="kpi-card"><div className="kpi-num">{std.toLocaleString()}</div><div className="kpi-label">Standard Plan</div></div>
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="section-title">Credits by Grade Level</div>
          <div className="table-header" style={{gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr"}}>
            <span>Grade</span><span>Students</span><span>Avg Credits</span><span>Expected</span><span>On Track</span>
          </div>
          {data.by_grade?.map((r,i)=>{
            const pct = Math.round(r.on_track/(r.total||1)*100);
            return (
              <div key={i} className="table-row" style={{gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr"}}>
                <span style={{fontFamily:"Sora,sans-serif",fontWeight:700}}>Grade {r.grade_level}</span>
                <span>{r.total}</span>
                <span style={{color:r.avg_credits>=r.expected_credits?"#43a047":"#F5A623"}}>{r.avg_credits}</span>
                <span style={{color:"#556688"}}>{r.expected_credits}</span>
                <span style={{color:pct>=70?"#43a047":"#e53935",fontWeight:700}}>{pct}%</span>
              </div>
            );
          })}
        </div>
        <div className="card">
          <div className="section-title">ILP Completion by MDI</div>
          {data.ilp_by_mdi?.map((r,i)=>(
            <div key={i} style={{marginBottom:"0.8rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:"0.82rem",fontWeight:600}}>{r.mdi}</span>
                <span style={{fontFamily:"Sora,sans-serif",fontWeight:700,color:r.ilp_pct>=80?"#43a047":r.ilp_pct>=50?"#F5A623":"#e53935"}}>{r.ilp_pct}%</span>
              </div>
              <div className="bar-bg" style={{height:8,borderRadius:4}}>
                <div className="bar-fill" style={{width:r.ilp_pct+"%",background:r.ilp_pct>=80?"#43a047":r.ilp_pct>=50?"#F5A623":"#e53935",height:"100%",borderRadius:4}} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}