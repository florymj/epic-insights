"""
Epic Insights - Snowflake to Postgres Sync Script
Run each morning: python sync.py
Opens browser for Snowflake SSO login automatically.
"""

import snowflake.connector
import psycopg2
import psycopg2.extras
import os, sys, json
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

SNOWFLAKE_ACCOUNT   = os.getenv("SNOWFLAKE_ACCOUNT", "kpb82640.us-east-1")
SNOWFLAKE_USER      = os.getenv("SNOWFLAKE_USER", "mflory@epiccharterschools.org")
SNOWFLAKE_WAREHOUSE = os.getenv("SNOWFLAKE_WAREHOUSE", "PD_CUSTOMER_KPB82640_DSR_WH")
SNOWFLAKE_ROLE      = os.getenv("SNOWFLAKE_ROLE", "CIDBADMIN")
POSTGRES_URL        = os.getenv("DATABASE_URL")

QUERIES = {
    "student_snapshot": """
        SELECT student_number, student_name, first_name, last_name,
               grade_level, grade_level_display, gender, ethnicity, cohort_year,
               enroll_status, school, school_abbr, mdi,
               homeroom_teacher_name, teacher_email, asi_name, mdi_name,
               grad_plan, grad_plan_type, ilp_complete_date, fay_nfay,
               sped, sped_category, oaap, ell, rti_flag,
               ela_rti_alert, math_rti_alert, economicdisadvantage, homeless,
               current_cca, current_counselor, cumulative_gpa, simple_gpa,
               total_credits_earned, math_credits, english_credits,
               science_credits, social_studies_credits, expected_credits,
               graduation_track_status, total_ias, valid_ias, days_with_ia,
               last_ia_date, days_since_last_ia, ias_last_7_days, ias_last_30_days,
               ia_engagement_flag, total_meetings_scheduled, total_meetings_attended,
               last_meeting_date, ostp_ela_opi, ostp_ela_perf_level, ostp_ela_pass,
               ostp_ela_fay, ostp_math_opi, ostp_math_perf_level, ostp_math_pass,
               ostp_math_fay, ostp_science_opi, ostp_science_perf_level,
               ostp_science_pass, ostp_science_fay, ela_bubble, math_bubble,
               science_bubble, reading_sgp, math_sgp, math_growth_goal, reading_growth_goal
        FROM PD_EPICCHARTERSCHOOLUSOK_RW.PSSIS.EPIC_STUDENT_DASHBOARD_VW
    """,
    "ia_daily": """
        SELECT s.student_number, s.lastfirst AS student_name,
               ia.score_date,
               COUNT(ia.id) AS total_ias,
               SUM(CASE WHEN NVL(ia.status_flag,0)=0 THEN 1 ELSE 0 END) AS valid_ias,
               MAX(ia.course_name) AS primary_course
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_epic_instr_activities ia
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s ON s.dcid=ia.studentsdcid
        WHERE ia.yearid=35 AND s.enroll_status=0
          AND ia.score_date >= DATEADD(day,-180,CURRENT_DATE())
        GROUP BY s.student_number, s.lastfirst, ia.score_date
        ORDER BY ia.score_date DESC
    """,
    "state_tests": """
        SELECT r.student_number, s.lastfirst AS student_name, s.grade_level,
               r.test AS subject, r.yearid, r.perf_level, r.opi,
               r.fay, r.mdi, r.teacher,
               CASE WHEN r.perf_level IN ('Advanced','Proficient') THEN 1 ELSE 0 END AS passed,
               CASE WHEN r.opi BETWEEN 290 AND 299 THEN 1 ELSE 0 END AS is_bubble
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_state_asmt_results r
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s ON s.student_number=r.student_number
        WHERE r.perf_level IS NOT NULL
        ORDER BY r.yearid DESC, r.student_number
    """,
    "meetings_weekly": """
        SELECT s.student_number, s.lastfirst AS student_name,
               u.lastfirst AS teacher_name,
               DATE_TRUNC('week', TO_DATE(SUBSTR(m.begin_datetime_str,1,10),'YYYY-MM-DD')) AS week_start,
               m.mtg_category,
               COUNT(DISTINCT m.id) AS meetings_scheduled,
               SUM(CASE WHEN NVL(su.attendance,0)=1 THEN 1 ELSE 0 END) AS meetings_attended
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_epicmtg_student_signup su
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_epic_meetings m ON m.id=su.u_epic_meetingsid
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s ON s.dcid=su.studentsdcid
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.users u ON u.dcid=m.teacher_usersdcid
        WHERE NVL(m.deleted,0)=0 AND s.enroll_status=0 AND m.begin_datetime_str>='2025-07-01'
        GROUP BY 1,2,3,4,5 ORDER BY week_start DESC
    """,
    "benchmarks": """
        SELECT s.student_number, s.lastfirst AS student_name, s.grade_level,
               b.test_type, b.term, b.date_taken,
               CAST(b.current_sgp AS FLOAT) AS sgp,
               ext.ela_rti_tier, ext.math_rti_tier
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_epic_benchmarks b
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s ON s.dcid=b.studentsdcid
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_def_ext_students ext ON ext.studentsdcid=s.dcid
        WHERE b.yearid=35 AND s.enroll_status=0 ORDER BY b.date_taken DESC
    """,
    "ilp_tracking": """
        SELECT s.student_number, s.lastfirst AS student_name, s.grade_level,
               sch.name AS school,
               REGEXP_SUBSTR(sch.name,'-([^-]+)',1,1,'e') AS mdi,
               u.lastfirst AS teacher_name,
               ext.u_ilp_curriculum AS grad_plan,
               CASE WHEN UPPER(NVL(ext.u_ilp_curriculum,'')) LIKE '%CORE%' THEN 'CORE' ELSE 'Standard' END AS grad_plan_type,
               COALESCE(ext.u_curyear_ilp_origcompldt,ext.u_ilp_teachcertchange_dt,ext.u_ilp_completedt) AS ilp_complete_date,
               ext.u_ilp_complcert AS ilp_cert,
               CASE WHEN COALESCE(ext.u_curyear_ilp_origcompldt,ext.u_ilp_teachcertchange_dt,ext.u_ilp_completedt) IS NOT NULL THEN 1 ELSE 0 END AS ilp_complete,
               ext.u_fay_status AS fay_status
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s
        JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_def_ext_students ext ON ext.studentsdcid=s.dcid
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.schools sch ON sch.school_number=s.schoolid
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.users u ON u.teachernumber=RIGHT(s.home_room,5) AND u.groupvalue=5
        WHERE s.enroll_status=0 ORDER BY s.grade_level, s.lastfirst
    """,
    "truancy": """
        SELECT s.student_number, s.lastfirst AS student_name, s.grade_level,
               REGEXP_SUBSTR(sch.name,'-([^-]+)',1,1,'e') AS mdi,
               u.lastfirst AS teacher_name,
               MAX(ia.score_date) AS last_ia_date,
               DATEDIFF(day, MAX(ia.score_date), CURRENT_DATE()) AS days_since_ia,
               COUNT(DISTINCT ia.score_date) AS days_with_ia,
               CASE
                 WHEN MAX(ia.score_date) IS NULL THEN 'Never Active'
                 WHEN DATEDIFF(day,MAX(ia.score_date),CURRENT_DATE())>14 THEN 'Truant Risk'
                 WHEN DATEDIFF(day,MAX(ia.score_date),CURRENT_DATE())>7 THEN 'Watch'
                 ELSE 'Active'
               END AS truancy_flag
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_epic_instr_activities ia
          ON ia.studentsdcid=s.dcid AND ia.yearid=35 AND NVL(ia.status_flag,0)=0
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.schools sch ON sch.school_number=s.schoolid
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.users u ON u.teachernumber=RIGHT(s.home_room,5) AND u.groupvalue=5
        WHERE s.enroll_status=0
        GROUP BY s.student_number, s.lastfirst, s.grade_level, mdi, u.lastfirst
        ORDER BY days_since_ia DESC NULLS FIRST
    """,
    "post_secondary": """
        SELECT s.student_number, s.lastfirst AS student_name,
               s.grade_level, s.classof AS cohort_year,
               REGEXP_SUBSTR(sch.name,'-([^-]+)',1,1,'e') AS mdi,
               u.lastfirst AS teacher_name,
               ext.u_ilp_curriculum AS grad_plan,
               ext.u_currentcca AS current_cca,
               NVL(sg.dual_enroll_credits,0) AS dual_enroll_credits,
               NVL(sg.ap_credits,0) AS ap_credits,
               NVL(sg.total_ps_credits,0) AS total_ps_credits
        FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.students s
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.u_def_ext_students ext ON ext.studentsdcid=s.dcid
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.schools sch ON sch.school_number=s.schoolid
        LEFT JOIN PD_EPICCHARTERSCHOOLUSOK.PSSIS.users u ON u.teachernumber=RIGHT(s.home_room,5) AND u.groupvalue=5
        LEFT JOIN (
            SELECT studentid,
              SUM(CASE WHEN UPPER(course_name) LIKE '%DUAL%' OR UPPER(course_name) LIKE '%COLLEGE%' THEN NVL(earnedcrhrs,0) ELSE 0 END) AS dual_enroll_credits,
              SUM(CASE WHEN UPPER(course_name) LIKE '%AP %' THEN NVL(earnedcrhrs,0) ELSE 0 END) AS ap_credits,
              SUM(CASE WHEN UPPER(course_name) LIKE '%DUAL%' OR UPPER(course_name) LIKE '%COLLEGE%' OR UPPER(course_name) LIKE '%AP %' THEN NVL(earnedcrhrs,0) ELSE 0 END) AS total_ps_credits
            FROM PD_EPICCHARTERSCHOOLUSOK.PSSIS.storedgrades WHERE storecode='Y' GROUP BY studentid
        ) sg ON sg.studentid=s.id
        WHERE s.enroll_status=0 AND s.grade_level>=9
        ORDER BY s.grade_level DESC, s.lastfirst
    """,
}

PG_TABLES = {
    "student_snapshot": """CREATE TABLE IF NOT EXISTS student_snapshot (
        student_number BIGINT PRIMARY KEY, student_name TEXT, first_name TEXT, last_name TEXT,
        grade_level INT, grade_level_display TEXT, gender TEXT, ethnicity TEXT, cohort_year INT,
        enroll_status TEXT, school TEXT, school_abbr TEXT, mdi TEXT,
        homeroom_teacher_name TEXT, teacher_email TEXT, asi_name TEXT, mdi_name TEXT,
        grad_plan TEXT, grad_plan_type TEXT, ilp_complete_date DATE, fay_nfay TEXT,
        sped TEXT, sped_category TEXT, oaap TEXT, ell TEXT, rti_flag TEXT,
        ela_rti_alert TEXT, math_rti_alert TEXT, economicdisadvantage TEXT, homeless TEXT,
        current_cca TEXT, current_counselor TEXT, cumulative_gpa FLOAT, simple_gpa FLOAT,
        total_credits_earned FLOAT, math_credits FLOAT, english_credits FLOAT,
        science_credits FLOAT, social_studies_credits FLOAT, expected_credits INT,
        graduation_track_status TEXT, total_ias INT, valid_ias INT, days_with_ia INT,
        last_ia_date DATE, days_since_last_ia INT, ias_last_7_days INT, ias_last_30_days INT,
        ia_engagement_flag TEXT, total_meetings_scheduled INT, total_meetings_attended INT,
        last_meeting_date DATE, ostp_ela_opi FLOAT, ostp_ela_perf_level TEXT,
        ostp_ela_pass INT, ostp_ela_fay TEXT, ostp_math_opi FLOAT, ostp_math_perf_level TEXT,
        ostp_math_pass INT, ostp_math_fay TEXT, ostp_science_opi FLOAT,
        ostp_science_perf_level TEXT, ostp_science_pass INT, ostp_science_fay TEXT,
        ela_bubble INT, math_bubble INT, science_bubble INT,
        reading_sgp FLOAT, math_sgp FLOAT, math_growth_goal TEXT, reading_growth_goal TEXT,
        synced_at TIMESTAMP DEFAULT NOW())""",
    "ia_daily": """CREATE TABLE IF NOT EXISTS ia_daily (
        id SERIAL PRIMARY KEY, student_number BIGINT, student_name TEXT,
        score_date DATE, total_ias INT, valid_ias INT, primary_course TEXT,
        synced_at TIMESTAMP DEFAULT NOW())""",
    "state_tests": """CREATE TABLE IF NOT EXISTS state_tests (
        id SERIAL PRIMARY KEY, student_number BIGINT, student_name TEXT, grade_level INT,
        subject TEXT, yearid INT, perf_level TEXT, opi FLOAT, fay TEXT, mdi TEXT,
        teacher TEXT, passed INT, is_bubble INT, synced_at TIMESTAMP DEFAULT NOW())""",
    "meetings_weekly": """CREATE TABLE IF NOT EXISTS meetings_weekly (
        id SERIAL PRIMARY KEY, student_number BIGINT, student_name TEXT, teacher_name TEXT,
        week_start DATE, mtg_category TEXT, meetings_scheduled INT, meetings_attended INT,
        synced_at TIMESTAMP DEFAULT NOW())""",
    "benchmarks": """CREATE TABLE IF NOT EXISTS benchmarks (
        id SERIAL PRIMARY KEY, student_number BIGINT, student_name TEXT, grade_level INT,
        test_type TEXT, term TEXT, date_taken DATE, sgp FLOAT,
        ela_rti_tier TEXT, math_rti_tier TEXT, synced_at TIMESTAMP DEFAULT NOW())""",
    "ilp_tracking": """CREATE TABLE IF NOT EXISTS ilp_tracking (
        student_number BIGINT PRIMARY KEY, student_name TEXT, grade_level INT,
        school TEXT, mdi TEXT, teacher_name TEXT, grad_plan TEXT, grad_plan_type TEXT,
        ilp_complete_date DATE, ilp_cert TEXT, ilp_complete INT, fay_status TEXT,
        synced_at TIMESTAMP DEFAULT NOW())""",
    "truancy": """CREATE TABLE IF NOT EXISTS truancy (
        student_number BIGINT PRIMARY KEY, student_name TEXT, grade_level INT,
        mdi TEXT, teacher_name TEXT, last_ia_date DATE, days_since_ia INT,
        days_with_ia INT, truancy_flag TEXT, synced_at TIMESTAMP DEFAULT NOW())""",
    "post_secondary": """CREATE TABLE IF NOT EXISTS post_secondary (
        student_number BIGINT PRIMARY KEY, student_name TEXT, grade_level INT,
        cohort_year INT, mdi TEXT, teacher_name TEXT, grad_plan TEXT, current_cca TEXT,
        dual_enroll_credits FLOAT, ap_credits FLOAT, total_ps_credits FLOAT,
        synced_at TIMESTAMP DEFAULT NOW())""",
    "sync_log": """CREATE TABLE IF NOT EXISTS sync_log (
        id SERIAL PRIMARY KEY, synced_at TIMESTAMP DEFAULT NOW(),
        tables_synced TEXT[], row_counts JSONB, status TEXT, error_message TEXT)""",
}

def connect_sf():
    print("Connecting to Snowflake - browser will open for SSO login...")
    conn = snowflake.connector.connect(
        account=SNOWFLAKE_ACCOUNT, user=SNOWFLAKE_USER,
        authenticator="externalbrowser",
        warehouse=SNOWFLAKE_WAREHOUSE, role=SNOWFLAKE_ROLE,
    )
    print("Snowflake connected!")
    return conn

def connect_pg():
    if not POSTGRES_URL:
        print("ERROR: DATABASE_URL not set in .env file")
        sys.exit(1)
    return psycopg2.connect(POSTGRES_URL)

def setup_pg(pg):
    with pg.cursor() as cur:
        for ddl in PG_TABLES.values():
            cur.execute(ddl)
    pg.commit()

def sync_table(sf, pg, name, sql):
    print(f"  {name}...", end=" ", flush=True)
    try:
        cur = sf.cursor()
        cur.execute(sql)
        rows = cur.fetchall()
        cols = [d[0].lower() for d in cur.description]
        with pg.cursor() as c:
            c.execute(f"TRUNCATE TABLE {name}")
            if rows:
                placeholders = ",".join(["%s"] * len(cols))
                psycopg2.extras.execute_batch(
                    c, f"INSERT INTO {name} ({','.join(cols)}) VALUES ({placeholders})",
                    rows, page_size=500)
        pg.commit()
        print(f"{len(rows):,} rows OK")
        return len(rows)
    except Exception as e:
        pg.rollback()
        print(f"FAILED: {e}")
        return -1

def main():
    print("="*50)
    print(f"Epic Insights Sync - {datetime.now().strftime('%Y-%m-%d %I:%M %p')}")
    print("="*50)
    sf = connect_sf()
    pg = connect_pg()
    setup_pg(pg)
    counts = {}
    for name, sql in QUERIES.items():
        counts[name] = sync_table(sf, pg, name, sql)
    errors = [k for k,v in counts.items() if v < 0]
    with pg.cursor() as c:
        c.execute("INSERT INTO sync_log (tables_synced,row_counts,status,error_message) VALUES (%s,%s,%s,%s)",
                  (list(QUERIES.keys()), json.dumps(counts), "error" if errors else "success",
                   str(errors) if errors else None))
    pg.commit()
    sf.close(); pg.close()
    print("="*50)
    print("Done!" if not errors else f"Completed with errors: {errors}")
    print("="*50)

if __name__ == "__main__":
    main()
