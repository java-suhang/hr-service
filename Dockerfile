# HR 서비스 실행 이미지: WAR를 빌드해 Tomcat 10.1(JDK 21)의 ROOT(/)로 올린다.
# 보통은 직접 쓰지 않고 `docker compose up -d --build`로 DB와 함께 띄운다 (README "Docker로 실행하기").

# 1단계: WAR 빌드 (PC에 JDK·Maven이 없어도 된다)
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
COPY src ./src
RUN mvn -B -q -DskipTests package

# 2단계: 실행
FROM tomcat:10.1-jdk21-temurin-noble
ENV TZ=Asia/Seoul \
    CATALINA_OPTS="-Duser.timezone=Asia/Seoul" \
    HR_UPLOAD_DIR=/var/hr-uploads
COPY --from=build /src/target/hr-service.war /usr/local/tomcat/webapps/ROOT.war
COPY docker/app-entrypoint.sh /usr/local/bin/hr-entrypoint.sh
# 윈도우에서 받은 파일이면 CRLF 줄바꿈을 지운다
RUN sed -i 's/\r$//' /usr/local/bin/hr-entrypoint.sh \
 && chmod 755 /usr/local/bin/hr-entrypoint.sh \
 && mkdir -p /var/hr-uploads
EXPOSE 8080
ENTRYPOINT ["hr-entrypoint.sh"]
