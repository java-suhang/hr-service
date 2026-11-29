#!/bin/sh
# 컨테이너가 시작될 때 환경 변수로 db.properties를 만들고 Tomcat을 띄운다.
# 필요한 환경 변수: DB_URL, DB_USER, DB_PASSWORD (선택: HR_UPLOAD_DIR, 기본 /var/hr-uploads)
set -eu

: "${DB_URL:?DB_URL 환경 변수가 필요합니다}"
: "${DB_USER:?DB_USER 환경 변수가 필요합니다}"
: "${DB_PASSWORD:?DB_PASSWORD 환경 변수가 필요합니다}"
UPLOAD_DIR="${HR_UPLOAD_DIR:-/var/hr-uploads}"

# Java properties 파일에서 역슬래시는 이스케이프 문자라 두 번 써야 한다
prop() { printf '%s' "$1" | sed 's/\\/\\\\/g'; }

mkdir -p "$UPLOAD_DIR"
umask 077
cat > "$CATALINA_HOME/lib/db.properties" <<EOF
db.driver=oracle.jdbc.OracleDriver
db.url=$(prop "$DB_URL")
db.user=$(prop "$DB_USER")
db.password=$(prop "$DB_PASSWORD")
upload.dir=$(prop "$UPLOAD_DIR")
EOF

exec catalina.sh run
