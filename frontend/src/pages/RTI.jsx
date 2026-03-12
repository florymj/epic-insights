import { useState, useEffect } from "react";
export default function RTI({ api }) {
  const [data, setData] = useState(null);
  useEffect(() => { api("/api/dashboard/rti").then(setData); }, []);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading...</div>;
  return (
    <div>
      <div className="page-header"><h1>RTI & Student Support</h1><p>Tier 2 and 3 students by MDI and grade</p></div>
      <div className="grid-2">
        <div className="card">
          <div className="section-title">RTI by MDI</div>
          <div className="table-header" style={{gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr"}}>
            <span>MDI</span><span>Total</span><span>ELA T3</span><span>ELA T2</span><span>Math</span>
          </div>
          {data.by_mdi?.map((r,i)=>(
            <div key={i} className="table-row" style={{gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr"}}>
              <span style={{fontWeight:600}}>{r.mdi}</span>
              <span style={{color:"#F5A623",fontWeight:700}}>{r.rti_total}</span>
              <span style={{color:"#e53935"}}>{r.ela_tier3}</span>
              <span style={{color:"#F5A623"}}>{r.ela_tier2}</span>
              <span>{(r.math_tier2||0)+(r.math_tier3||0)}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="section-title">RTI by Grade Level</div>
          {data.by_grade?.map((r,i)=>(
            <div key={i} style={{marginBottom:"0.8rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:"0.82rem",fontWeight:600}}>Grade {r.grade_level}</span>
                <span style={{fontSize:"0.82rem"}}><span style={{color:"#e53935"}}>ELA: {r.ela_rti}</span> | <span style={{color:"#F5A623"}}>Math: {r.math_rti}</span></span>
              </div>
              <div className="bar-bg" style={{height:8,borderRadius:4}}>
                <div style={{width:Math.min(100,r.rti_total*2)+"%",background:"#e53935",height:"100%",borderRadius:4}} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}