from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
import psycopg2
import psycopg2.extras
import os
from datetime import datetime

app = FastAPI(title="Epic Insights API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

def db():
    return psycopg2.connect(os.environ["DATABASE_URL"])

def q(sql, params=None):
    conn = db()
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(sql, params or [])
        rows = cur.fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.get("/api/health")
def health():
    try:
        rows = q("SELECT synced_at, status, row_counts FROM sync_log ORDER BY synced_at DESC LIMIT 1")
        last = rows[0] if rows else {}
        return {"status": "ok", "last_sync": last.get("synced_at"), "sync_status": last.get("status"), "counts": last.get("row_counts")}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/api/kpis")
def kpis():
    rows = q("""
        SELECT
            COUNT(*) FILTER (WHERE enroll_status='Currently Enrolled') AS active_students,
            COUNT(*) FILTER (WHERE enroll_status='Currently Enrolled' AND ias_last_7_days=0) AS no_ia_7_days,
            COUNT(*) FILTER (WHERE enroll_status='Currently Enrolled' AND grad_plan_type='CORE' AND grade_level>=9) AS core_grad_plan,
            COUNT(*) FILTER (WHERE enroll_status='Currently Enrolled' AND graduation_track_status='Off Track') AS off_track,
            COUNT(*) FILTER (WHERE enroll_status='Currently Enrolled' AND ilp_complete_date IS NOT NULL) AS ilp_complete,
            COUNT(*) FILTER (WHERE enroll_status='Currently Enrolled' AND rti_flag='Yes') AS rti_students,
            ROUND(AVG(cumulative_gpa) FILTER (WHERE enroll_status='Currently Enrolled')::numeric, 2) AS avg_gpa
        FROM student_snapshot
    """)
    return rows[0] if rows else {}

@app.get("/api/students")
def students(
    search: str = Query(None),
    mdi: str = Query(None),
    grade: int = Query(None),
    teacher: str = Query(None),
    flag: str = Query(None),
    limit: int = Query(100)
):
    conditions = ["enroll_status = 'Currently Enrolled'"]
    params = []
    if search:
        conditions.append("(LOWER(student_name) LIKE %s OR student_number::text LIKE %s)")
        params += [f"%{search.lower()}%", f"%{search}%"]
    if mdi:
        conditions.append("mdi = %s")
        params.append(mdi)
    if grade is not None:
        conditions.append("grade_level = %s")
        params.append(grade)
    if teacher:
        conditions.append("LOWER(homeroom_teacher_name) LIKE %s")
        params.append(f"%{teacher.lower()}%")
    if flag == "no_ia":
        conditions.append("ias_last_7_days = 0")
    elif flag == "core":
        conditions.append("grad_plan_type = 'CORE'")
    elif flag == "off_track":
        conditions.append("graduation_track_status = 'Off Track'")
    elif flag == "rti":
        conditions.append("rti_flag = 'Yes'")
    elif flag == "truant":
        conditions.append("days_since_last_ia > 14")
    elif flag == "no_ilp":
        conditions.append("ilp_complete_date IS NULL AND grade_level >= 9")
    where = " AND ".join(conditions)
    return q(f"SELECT * FROM student_snapshot WHERE {where} ORDER BY student_name LIMIT %s", params + [limit])

@app.get("/api/students/{student_number}")
def student_detail(student_number: int):
    snap = q("SELECT * FROM student_snapshot WHERE student_number = %s", [student_number])
    ia = q("SELECT score_date, valid_ias FROM ia_daily WHERE student_number = %s ORDER BY score_date DESC LIMIT 30", [student_number])
    tests = q("SELECT subject, yearid, perf_level, opi, passed, fay FROM state_tests WHERE student_number = %s ORDER BY yearid DESC", [student_number])
    meetings = q("SELECT week_start, mtg_category, meetings_scheduled, meetings_attended FROM meetings_weekly WHERE student_number = %s ORDER BY week_start DESC LIMIT 10", [student_number])
    bench = q("SELECT test_type, term, date_taken, sgp FROM benchmarks WHERE student_number = %s ORDER BY date_taken DESC LIMIT 10", [student_number])
    return {
        "profile": snap[0] if snap else {},
        "ia_history": ia,
        "state_tests": tests,
        "meetings": meetings,
        "benchmarks": bench
    }

@app.get("/api/dashboard/attendance")
def attendance(mdi: str = Query(None), grade: int = Query(None)):
    filters = "WHERE enroll_status = 'Currently Enrolled'"
    params = []
    if mdi: filters += " AND mdi = %s"; params.append(mdi)
    if grade is not None: filters += " AND grade_level = %s"; params.append(grade)
    by_flag = q(f"SELECT ia_engagement_flag, COUNT(*) AS count FROM student_snapshot {filters} GROUP BY ia_engagement_flag ORDER BY count DESC", params)
    by_teacher = q(f"""
        SELECT homeroom_teacher_name AS teacher,
               COUNT(*) AS total,
               COUNT(*) FILTER (WHERE ias_last_7_days=0) AS no_ia_7d,
               ROUND(AVG(ias_last_30_days)::numeric,1) AS avg_ias_30d
        FROM student_snapshot {filters}
        GROUP BY homeroom_teacher_name ORDER BY no_ia_7d DESC LIMIT 25
    """, params)
    by_mdi = q(f"""
        SELECT mdi, COUNT(*) AS total,
               COUNT(*) FILTER (WHERE ias_last_7_days=0) AS no_ia_7d,
               ROUND(100.0*COUNT(*) FILTER (WHERE ias_last_7_days>0)/NULLIF(COUNT(*),0),1) AS engaged_pct
        FROM student_snapshot {filters}
        GROUP BY mdi ORDER BY no_ia_7d DESC
    """, params)
    return {"by_flag": by_flag, "by_teacher": by_teacher, "by_mdi": by_mdi}

@app.get("/api/dashboard/graduation")
def graduation(mdi: str = Query(None)):
    filters = "WHERE enroll_status = 'Currently Enrolled' AND grade_level >= 9"
    params = []
    if mdi: filters += " AND mdi = %s"; params.append(mdi)
    by_track = q(f"SELECT graduation_track_status, COUNT(*) AS count FROM student_snapshot {filters} GROUP BY graduation_track_status", params)
    by_plan = q(f"SELECT grad_plan_type, COUNT(*) AS count FROM student_snapshot {filters} GROUP BY grad_plan_type", params)
    by_grade = q(f"""
        SELECT grade_level,
               COUNT(*) AS total,
               COUNT(*) FILTER (WHERE graduation_track_status='On Track') AS on_track,
               COUNT(*) FILTER (WHERE graduation_track_status='Off Track') AS off_track,
               ROUND(AVG(total_credits_earned)::numeric,1) AS avg_credits,
               MAX(expected_credits) AS expected_credits
        FROM student_snapshot {filters}
        GROUP BY grade_level ORDER BY grade_level
    """, params)
    ilp = q(f"""
        SELECT mdi,
               COUNT(*) AS total,
               COUNT(*) FILTER (WHERE ilp_complete_date IS NOT NULL) AS ilp_done,
               ROUND(100.0*COUNT(*) FILTER (WHERE ilp_complete_date IS NOT NULL)/NULLIF(COUNT(*),0),1) AS ilp_pct
        FROM student_snapshot {filters}
        GROUP BY mdi ORDER BY ilp_pct ASC
    """, params)
    return {"by_track": by_track, "by_plan": by_plan, "by_grade": by_grade, "ilp_by_mdi": ilp}

@app.get("/api/dashboard/state_tests")
def state_tests(yearid: int = Query(None), mdi: str = Query(None)):
    filters = "WHERE fay = '1' OR fay = 'Y' OR fay::text = '1'"
    params = []
    if yearid: filters += " AND yearid = %s"; params.append(yearid)
    if mdi: filters += " AND mdi = %s"; params.append(mdi)
    by_subject = q(f"""
        SELECT subject, yearid,
               COUNT(DISTINCT student_number) AS students_tested,
               ROUND(100.0*SUM(passed)/NULLIF(COUNT(*),0),1) AS pass_rate,
               ROUND(AVG(opi)::numeric,1) AS avg_opi,
               COUNT(*) FILTER (WHERE is_bubble=1) AS bubble_count
        FROM state_tests {filters}
        GROUP BY subject, yearid ORDER BY yearid DESC, subject
    """, params)
    by_grade = q(f"""
        SELECT grade_level, subject,
               COUNT(DISTINCT student_number) AS students_tested,
               ROUND(100.0*SUM(passed)/NULLIF(COUNT(*),0),1) AS pass_rate
        FROM state_tests {filters}
        GROUP BY grade_level, subject ORDER BY grade_level, subject
    """, params)
    return {"by_subject": by_subject, "by_grade": by_grade}

@app.get("/api/dashboard/rti")
def rti(mdi: str = Query(None)):
    filters = "WHERE enroll_status = 'Currently Enrolled' AND rti_flag = 'Yes'"
    params = []
    if mdi: filters += " AND mdi = %s"; params.append(mdi)
    by_mdi = q(f"""
        SELECT mdi,
               COUNT(*) AS rti_total,
               COUNT(*) FILTER (WHERE ela_rti_alert='Tier 3') AS ela_tier3,
               COUNT(*) FILTER (WHERE ela_rti_alert='Tier 2') AS ela_tier2,
               COUNT(*) FILTER (WHERE math_rti_alert='Tier 3') AS math_tier3,
               COUNT(*) FILTER (WHERE math_rti_alert='Tier 2') AS math_tier2
        FROM student_snapshot {filters}
        GROUP BY mdi ORDER BY rti_total DESC
    """, params)
    by_grade = q(f"""
        SELECT grade_level,
               COUNT(*) AS rti_total,
               COUNT(*) FILTER (WHERE ela_rti_alert IN ('Tier 2','Tier 3')) AS ela_rti,
               COUNT(*) FILTER (WHERE math_rti_alert IN ('Tier 2','Tier 3')) AS math_rti
        FROM student_snapshot {filters}
        GROUP BY grade_level ORDER BY grade_level
    """, params)
    return {"by_mdi": by_mdi, "by_grade": by_grade}

@app.get("/api/dashboard/benchmarks")
def benchmarks_dash(grade: int = Query(None)):
    filters = "WHERE 1=1"
    params = []
    if grade is not None: filters += " AND grade_level = %s"; params.append(grade)
    by_grade = q(f"""
        SELECT grade_level,
               ROUND(AVG(sgp) FILTER (WHERE LOWER(test_type) LIKE '%read%')::numeric,1) AS avg_reading_sgp,
               ROUND(AVG(sgp) FILTER (WHERE LOWER(test_type) LIKE '%math%')::numeric,1) AS avg_math_sgp
        FROM benchmarks {filters}
        GROUP BY grade_level ORDER BY grade_level
    """, params)
    return {"by_grade": by_grade}

@app.get("/api/dashboard/ilp")
def ilp_dash():
    return q("""
        SELECT mdi,
               COUNT(*) AS total,
               COUNT(*) FILTER (WHERE ilp_complete=1) AS complete,
               ROUND(100.0*COUNT(*) FILTER (WHERE ilp_complete=1)/NULLIF(COUNT(*),0),1) AS pct_complete,
               COUNT(*) FILTER (WHERE grad_plan_type='CORE') AS core_count
        FROM ilp_tracking
        GROUP BY mdi ORDER BY pct_complete ASC
    """)

@app.get("/api/dashboard/truancy")
def truancy_dash():
    by_flag = q("SELECT truancy_flag, COUNT(*) AS count FROM truancy GROUP BY truancy_flag ORDER BY count DESC")
    by_mdi = q("""
        SELECT mdi, COUNT(*) FILTER (WHERE truancy_flag='Truant Risk') AS truant_risk,
               COUNT(*) FILTER (WHERE truancy_flag='Watch') AS watch,
               COUNT(*) FILTER (WHERE truancy_flag='Active') AS active
        FROM truancy GROUP BY mdi ORDER BY truant_risk DESC
    """)
    return {"by_flag": by_flag, "by_mdi": by_mdi}

@app.get("/api/dashboard/post_secondary")
def post_secondary_dash():
    by_grade = q("""
        SELECT grade_level,
               COUNT(*) AS total,
               COUNT(*) FILTER (WHERE dual_enroll_credits > 0) AS dual_enroll_count,
               COUNT(*) FILTER (WHERE ap_credits > 0) AS ap_count,
               ROUND(AVG(total_ps_credits)::numeric,2) AS avg_ps_credits
        FROM post_secondary GROUP BY grade_level ORDER BY grade_level
    """)
    by_mdi = q("""
        SELECT mdi, COUNT(*) AS total,
               COUNT(*) FILTER (WHERE total_ps_credits > 0) AS ps_participants,
               ROUND(100.0*COUNT(*) FILTER (WHERE total_ps_credits>0)/NULLIF(COUNT(*),0),1) AS participation_pct
        FROM post_secondary GROUP BY mdi ORDER BY participation_pct DESC
    """)
    return {"by_grade": by_grade, "by_mdi": by_mdi}

@app.get("/api/filters/options")
def filter_options():
    mdis = q("SELECT DISTINCT mdi FROM student_snapshot WHERE mdi IS NOT NULL AND enroll_status='Currently Enrolled' ORDER BY mdi")
    teachers = q("SELECT DISTINCT homeroom_teacher_name AS teacher FROM student_snapshot WHERE homeroom_teacher_name IS NOT NULL AND enroll_status='Currently Enrolled' ORDER BY homeroom_teacher_name LIMIT 200")
    grades = q("SELECT DISTINCT grade_level FROM student_snapshot WHERE enroll_status='Currently Enrolled' ORDER BY grade_level")
    years = q("SELECT DISTINCT yearid FROM state_tests ORDER BY yearid DESC")
    return {
        "mdis": [r["mdi"] for r in mdis],
        "teachers": [r["teacher"] for r in teachers],
        "grades": [r["grade_level"] for r in grades],
        "test_years": [r["yearid"] for r in years],
    }
