-- gvenzl/oracle-xe가 DB를 처음 만들 때 한 번만 실행한다. SYS로 접속된 상태이고 APP_USER(hr)는 이미 만들어져 있다.
-- HR 스키마에 db/schema.sql(테이블)과 db/seed.sql(초기 데이터)을 넣는다.
-- 처음부터 다시 만들려면 `docker compose down -v`로 볼륨을 지우고 다시 띄운다 (데이터가 모두 지워진다).
SET DEFINE OFF
SET SQLBLANKLINES ON
SET FEEDBACK OFF
ALTER SESSION SET CONTAINER = XEPDB1;
ALTER USER HR QUOTA UNLIMITED ON USERS;
ALTER SESSION SET CURRENT_SCHEMA = HR;
@/opt/hr-db/schema.sql
@/opt/hr-db/seed.sql
SET FEEDBACK ON
SELECT 'HR 초기화 완료: 직원 ' || COUNT(*) || '명, 부서 ' || (SELECT COUNT(*) FROM HR.DEPARTMENT) || '개' AS result
FROM HR.EMPLOYEE;
