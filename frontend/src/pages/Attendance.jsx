import { useState, useEffect } from "react";
export default function Attendance({ navigate, api }) {
  const [data, setData] = useState(null);
  const [mdi, setMdi] = useState("");
  const [mdis, setMdis] = useState([]);
  useEffect(() => { api("/api/filters/options").then(d=>setMdis(d.mdis||[])); }, []);
  useEffect(() => {
    const p = mdi ? "?mdi="+encodeURIComponent(mdi) : "";
    api("/api/dashboard/attendance"+p).then(setData);
  }, [mdi]);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading...</div>;
  const total = data.by_flag?.reduce((s,r)=>s+r.count,0)||1;
  const colors = {"No IAs - 7 Days":"#e53935","At Risk":"#F5A623","Active":"#43a047"};
  return (
    <div>
      <div className="page-header"><h1>IA Engagement</h1><p>Virtual attendance via Instructional Activities</p></div>
      <div style={{display:"flex",gap:8,marginBottom:"1.2rem",flexWrap:"wrap"}}>
        <span className={"chip"+(mdi===""?" active":"")} onClick={()=>setMdi("")}>All MDIs</span>
        {mdis.map(m=><span key={m} className={"chip"+(mdi===m?" active":"")} onClick={()=>setMdi(m)}>{m}</span>)}
      </div>
      <div className="grid-3" style={{marginBottom:"1.2rem"}}>
        {data.by_flag?.map((r,i)=>(
          <div key={i} className="kpi-card" style={{borderTopColor:colors[r.ia_engagement_flag]||"#1B2F5E"}}>
            <div className="kpi-num">{r.count?.toLocaleString()}</div>
            <div className="kpi-label">{r.ia_engagement_flag}</div>
            <div style={{fontSize:"0.72rem",color:"#556688",marginTop:4}}>{Math.round(r.count/total*100)}% of active</div>
          </div>
        ))}
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="section-title">No IA Last 7 Days by Teacher</div>
          <div className="table-header" style={{gridTemplateColumns:"2fr 1fr 1fr 1fr"}}>
            <span>Teacher</span><span>Students</span><span>No IA 7d</span><span>Avg/30d</span>
          </div>
          {data.by_teacher?.slice(0,15).map((r,i)=>(
            <div key={i} className="table-row" style={{gridTemplateColumns:"2fr 1fr 1fr 1fr"}}>
              <span style={{fontWeight:500}}>{r.teacher}</span>
              <span>{r.total}</span>
              <span style={{color:r.no_ia_7d>5?"#e53935":r.no_ia_7d>0?"#F5A623":"#43a047",fontWeight:700}}>{r.no_ia_7d}</span>
              <span>{r.avg_ias_30d}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="section-title">Engagement by MDI</div>
          {data.by_mdi?.map((r,i)=>(
            <div key={i} style={{marginBottom:"0.8rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:"0.82rem",fontWeight:600}}>{r.mdi}</span>
                <span style={{fontSize:"0.82rem",color:"#556688"}}>{r.no_ia_7d} no-IA</span>
              </div>
              <div className="bar-bg" style={{height:8,borderRadius:4}}>
                <div className="bar-fill" style={{width:(r.engaged_pct||0)+"%",background:r.engaged_pct>80?"#43a047":r.engaged_pct>60?"#F5A623":"#e53935",height:"100%",borderRadius:4}} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}