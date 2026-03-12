import { useState, useEffect, useRef } from "react";
export default function Students({ navigate, api }) {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [mdi, setMdi] = useState("");
  const [grade, setGrade] = useState("");
  const [flag, setFlag] = useState("");
  const [mdis, setMdis] = useState([]);
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  useEffect(() => { api("/api/filters/options").then(d=>{ setMdis(d.mdis||[]); setGrades(d.grades||[]); }); }, []);
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLoading(true);
      let url = "/api/students?limit=100";
      if(search) url += "&search="+encodeURIComponent(search);
      if(mdi) url += "&mdi="+encodeURIComponent(mdi);
      if(grade) url += "&grade="+grade;
      if(flag) url += "&flag="+flag;
      api(url).then(d=>{ setStudents(d); setLoading(false); });
    }, 300);
  }, [search, mdi, grade, flag]);
  const FLAGS = [{id:"",label:"All"},{id:"no_ia",label:"No IA 7d"},{id:"core",label:"CORE"},{id:"off_track",label:"Off Track"},{id:"rti",label:"RTI"},{id:"truant",label:"Truant"},{id:"no_ilp",label:"No ILP"}];
  return (
    <div>
      <div className="page-header"><h1>Student Search</h1><p>Search and filter all active students</p></div>
      <div style={{display:"flex",gap:8,marginBottom:"0.8rem",flexWrap:"wrap"}}>
        <input className="input" style={{maxWidth:280}} placeholder="Name or student number..." value={search} onChange={e=>setSearch(e.target.value)} />
        <select className="input" style={{maxWidth:160,background:"#111827"}} value={mdi} onChange={e=>setMdi(e.target.value)}>
          <option value="">All MDIs</option>
          {mdis.map(m=><option key={m} value={m}>{m}</option>)}
        </select>
        <select className="input" style={{maxWidth:120,background:"#111827"}} value={grade} onChange={e=>setGrade(e.target.value)}>
          <option value="">All Grades</option>
          {grades.map(g=><option key={g} value={g}>Grade {g}</option>)}
        </select>
      </div>
      <div style={{display:"flex",gap:6,marginBottom:"1rem",flexWrap:"wrap"}}>
        {FLAGS.map(f=><span key={f.id} className={"chip"+(flag===f.id?" active":"")} onClick={()=>setFlag(f.id)}>{f.label}</span>)}
      </div>
      {loading?<div style={{color:"#556688",padding:"1rem"}}>Searching...</div>:(
        <div className="card" style={{padding:0,overflow:"hidden"}}>
          <div className="table-header" style={{gridTemplateColumns:"2fr 1fr 1fr 2fr 1fr 1fr 1fr"}}>
            <span>Student</span><span>Grade</span><span>MDI</span><span>Teacher</span><span>ILP</span><span>IA 7d</span><span>Track</span>
          </div>
          {students.map((s,i)=>(
            <div key={i} className="table-row" style={{gridTemplateColumns:"2fr 1fr 1fr 2fr 1fr 1fr 1fr"}} onClick={()=>navigate("students",s.student_number)}>
              <div>
                <div style={{fontWeight:600,fontSize:"0.85rem"}}>{s.student_name}</div>
                <div style={{fontSize:"0.7rem",color:"#556688"}}>{s.student_number}</div>
              </div>
              <span>{s.grade_level_display}</span>
              <span style={{fontSize:"0.78rem"}}>{s.mdi}</span>
              <span style={{fontSize:"0.78rem"}}>{s.homeroom_teacher_name?.split(",")[0]}</span>
              <span>{s.ilp_complete_date?<span className="badge badge-teal">Done</span>:<span className="badge badge-red">No</span>}</span>
              <span style={{color:s.ias_last_7_days===0?"#e53935":"#43a047",fontWeight:700}}>{s.ias_last_7_days}</span>
              <span>{s.graduation_track_status==="On Track"?<span className="badge badge-green">On Track</span>:s.graduation_track_status==="Off Track"?<span className="badge badge-red">Off Track</span>:"--"}</span>
            </div>
          ))}
          {students.length===0&&<div style={{padding:"2rem",textAlign:"center",color:"#556688"}}>No students found</div>}
        </div>
      )}
    </div>
  );
}