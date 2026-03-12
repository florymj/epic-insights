import { useState, useEffect } from "react";
export default function StateTests({ api }) {
  const [data, setData] = useState(null);
  const [year, setYear] = useState(null);
  const [years, setYears] = useState([]);
  useEffect(() => { api("/api/filters/options").then(d=>{ setYears(d.test_years||[]); if(d.test_years?.[0]) setYear(d.test_years[0]); }); }, []);
  useEffect(() => { if(year) api("/api/dashboard/state_tests?yearid="+year).then(setData); }, [year]);
  if (!data) return <div style={{color:"#556688",padding:"2rem"}}>Loading...</div>;
  const COLORS = {ELA:"#c8d4f0",Math:"#F5A623",Science:"#00A99D"};
  const bySubj = {};
  data.by_subject?.forEach(r=>{ if(!bySubj[r.subject]) bySubj[r.subject]=[]; bySubj[r.subject].push(r); });
  const YR = {35:"2025-26",34:"2024-25",33:"2023-24",32:"2022-23"};
  return (
    <div>
      <div className="page-header"><h1>State Test Results</h1><p>FAY students only - pass rates by subject and grade</p></div>
      <div style={{display:"flex",gap:8,marginBottom:"1.2rem"}}>
        {years.map(y=><span key={y} className={"chip"+(year===y?" active":"")} onClick={()=>setYear(y)}>{YR[y]||y}</span>)}
      </div>
      <div className="grid-3" style={{marginBottom:"1.5rem"}}>
        {Object.entries(bySubj).map(([subj,rows])=>{
          const r = rows[0];
          return (
            <div key={subj} className="card">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"0.8rem"}}>
                <span style={{fontFamily:"Sora,sans-serif",fontWeight:700}}>{subj}</span>
                <span className="badge badge-teal">FAY Only</span>
              </div>
              <div style={{fontSize:"2.5rem",fontFamily:"Sora,sans-serif",fontWeight:800,color:COLORS[subj]}}>{r?.pass_rate}%</div>
              <div style={{fontSize:"0.75rem",color:"#556688",marginTop:4}}>{r?.students_tested?.toLocaleString()} students</div>
              <div style={{fontSize:"0.75rem",color:"#F5A623",marginTop:2}}>{r?.bubble_count} bubble (OPI 290-299)</div>
              <div className="bar-bg" style={{height:10,borderRadius:5,marginTop:"0.8rem"}}>
                <div className="bar-fill" style={{width:(r?.pass_rate||0)+"%",background:COLORS[subj],height:"100%",borderRadius:5}} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="card">
        <div className="section-title">Pass Rates by Grade Level</div>
        <div className="table-header" style={{gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr 1fr 1fr"}}>
          <span>Grade</span><span>ELA Tested</span><span>ELA%</span><span>Math Tested</span><span>Math%</span><span>Sci Tested</span><span>Sci%</span>
        </div>
        {Array.from(new Set(data.by_grade?.map(r=>r.grade_level))).sort((a,b)=>a-b).map(g=>{
          const ela=data.by_grade?.find(r=>r.grade_level===g&&r.subject==="ELA");
          const math=data.by_grade?.find(r=>r.grade_level===g&&r.subject==="Math");
          const sci=data.by_grade?.find(r=>r.grade_level===g&&r.subject==="Science");
          const pct=v=>v?<span style={{color:v>=50?"#43a047":v>=30?"#F5A623":"#e53935",fontWeight:700}}>{v}%</span>:<span style={{color:"#556688"}}>--</span>;
          return (
            <div key={g} className="table-row" style={{gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr 1fr 1fr"}}>
              <span style={{fontFamily:"Sora,sans-serif",fontWeight:700}}>Grade {g}</span>
              <span>{ela?.students_tested||"--"}</span>{pct(ela?.pass_rate)}
              <span>{math?.students_tested||"--"}</span>{pct(math?.pass_rate)}
              <span>{sci?.students_tested||"--"}</span>{pct(sci?.pass_rate)}
            </div>
          );
        })}
      </div>
    </div>
  );
}