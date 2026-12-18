-- 종료일이 없는 1일 행사는 운영일이 지나면 마감한다.
BEGIN;

CREATE OR REPLACE FUNCTION auto_update_program_status()
RETURNS void AS $$
DECLARE
  -- 2026-08-29: CURRENT_DATE는 DB 세션 타임존(UTC) 기준이라 KST 00~09시에 어제 날짜 → KST 오늘로 고정.
  kst_today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
BEGIN
  -- 지원사업: 마감일 지난 건 → 마감
  UPDATE support_programs
  SET status = '마감'
  WHERE status != '마감'
    AND application_end < kst_today;

  -- 지원사업: 모집시작일 도래 + 마감일 전 → 모집중
  UPDATE support_programs
  SET status = '모집중'
  WHERE status = '모집예정'
    AND application_start <= kst_today
    AND application_end >= kst_today;

  -- 교육과정: 동일 로직
  UPDATE education_courses
  SET status = '마감'
  WHERE status != '마감'
    AND application_end < kst_today;

  UPDATE education_courses
  SET status = '모집중'
  WHERE status = '모집예정'
    AND application_start <= kst_today
    AND application_end >= kst_today;

  -- 행사: 접수 기간 기준 — 앱 deriveEventStatus 와 같은 규칙
  UPDATE farm_events
  SET status = CASE
      WHEN application_start IS NOT NULL AND kst_today < application_start THEN '접수예정'
      WHEN kst_today > COALESCE(application_end, date_end, date_start) THEN '마감'
      ELSE '접수중'
    END
  WHERE status IS DISTINCT FROM (CASE
      WHEN application_start IS NOT NULL AND kst_today < application_start THEN '접수예정'
      WHEN kst_today > COALESCE(application_end, date_end, date_start) THEN '마감'
      ELSE '접수중'
    END);
END;
$$ LANGUAGE plpgsql;

UPDATE farm_events
SET status = '마감'
WHERE application_end IS NULL AND date_end IS NULL
  AND date_start < (now() AT TIME ZONE 'Asia/Seoul')::date
  AND (application_start IS NULL OR application_start <= (now() AT TIME ZONE 'Asia/Seoul')::date)
  AND status IS DISTINCT FROM '마감';

COMMIT;
