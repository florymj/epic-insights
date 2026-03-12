import { useState, useEffect } from "react";
export default function PostSecondary({ api }) {
  const [data, setData] = useState(null);
  useEffect(() => { api("/api/dashboard/post_secondary").then(setData); }, []);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading...</div>;
  return (
    <div>
      <div className="page-header"><h1>Post-Secondary Participation</h1><p>Dual enrollment and AP participation</p></div>
      <div className="grid-2">
        <div className="card">
          <div className="section-title">By Grade Level</div>
          <div className="table-header" style={{gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr"}}>
            <span>Grade</span><span>Students</span><span>Dual</span><span>AP</span><span>Avg PS Cr</span>
          </div>
          {data.by_grade?.map((r,i)=>(
            <div key={i} className="table-row" style={{gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr"}}>
              <span style={{fontFamily:"Sora,sans-serif",fontWeight:700}}>Grade {r.grade_level}</span>
              <span>{r.total}</span>
              <span style={{color:"#00A99D"}}>{r.dual_enroll_count}</span>
              <span style={{color:"#F5A623"}}>{r.ap_count}</span>
              <span>{r.avg_ps_credits}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="section-title">Participation by MDI</div>
          {data.by_mdi?.map((r,i)=>(
            <div key={i} style={{marginBottom:"0.8rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:"0.82rem",fontWeight:600}}>{r.mdi}</span>
                <span style={{fontFamily:"Sora,sans-serif",fontWeight:700,color:"#00A99D"}}>{r.participation_pct}%</span>
              </div>
              <div className="bar-bg" style={{height:8,borderRadius:4}}>
                <div style={{width:(r.participation_pct||0)+"%",background:"#00A99D",height:"100%",borderRadius:4}} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}