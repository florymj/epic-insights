import { useState, useEffect } from "react";
export default function ILP({ api }) {
  const [data, setData] = useState(null);
  useEffect(() => { api("/api/dashboard/ilp").then(setData); }, []);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading...</div>;
  return (
    <div>
      <div className="page-header"><h1>ILP & Enrollment</h1><p>ILP completion and grad plan by MDI</p></div>
      <div className="card">
        <div className="section-title">ILP Completion by MDI</div>
        <div className="table-header" style={{gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr"}}>
          <span>MDI</span><span>Total</span><span>Complete</span><span>% Done</span><span>CORE Plan</span>
        </div>
        {data?.map((r,i)=>(
          <div key={i} className="table-row" style={{gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr"}}>
            <span style={{fontWeight:600}}>{r.mdi}</span>
            <span>{r.total}</span>
            <span style={{color:"#43a047"}}>{r.complete}</span>
            <span style={{fontFamily:"Sora,sans-serif",fontWeight:700,color:r.pct_complete>=80?"#43a047":r.pct_complete>=50?"#F5A623":"#e53935"}}>{r.pct_complete}%</span>
            <span style={{color:r.core_count>10?"#e53935":"#556688"}}>{r.core_count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}