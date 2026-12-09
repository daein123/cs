---
title: Spring Data JPA @Query 사용법 (실제 에러로 따라가기)
category: framework
tags: [spring, jpa, spring-data-jpa, query, jpql, native-query, exists, hibernate]
created: 2026-12-09
updated: 2026-12-09
---

# Spring Data JPA @Query 사용법 (실제 에러로 따라가기)

> **한 줄 요약:** `@Query`는 기본이 **JPQL(엔티티·필드 이름)** 이다. 테이블 이름을 쓰려면 `nativeQuery = true`가 필요하고, 네이티브 결과는 **컬럼 이름으로** 엔티티에 맞추므로 `select` 절과 반환 타입이 안 맞으면 `Column 'xxx' not found`가 난다.

## 1. 언제 쓰나

메서드 이름(`findByUserId`)으로 표현이 안 될 때 쓴다. 이번 경우는 "이 사용자의 log 중 세트(workout_set)가 하나라도 있는 log만"이었다.

## 2. 예제

```mermaid
erDiagram
  log ||--o{ exercise_record : "log_id"
  exercise_record ||--o{ workout_set : "record_id"
  log {
    bigint id PK
    bigint user_id
    date log_date
  }
```

```java
@Entity
@Table(name = "log")
public class Log {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;      // user_id
    private LocalDate logDate; // log_date
}
```

## 3. 처리 흐름

```mermaid
sequenceDiagram
  participant SD as Spring Data JPA
  participant H as Hibernate
  participant DB as DB (JDBC)

  Note over SD,H: 앱 시작
  SD->>H: @Query 등록
  alt JPQL
    H->>H: 엔티티·필드 이름 검증 (틀리면 앱이 안 뜸)
  else nativeQuery = true
    Note over H: 검증 없음
  end
  Note over SD,DB: 메서드 호출
  SD->>H: 파라미터 바인딩
  H->>DB: SQL 실행
  DB-->>H: ResultSet
  H->>H: 반환 타입에 매핑 (엔티티면 모든 컬럼을 이름으로 찾음)
```

## 4. JPQL vs 네이티브

| | JPQL (기본) | 네이티브 |
|---|---|---|
| 기준 이름 | 엔티티·필드 (`Log`, `l.userId`) | 테이블·컬럼 (`log`, `l.user_id`) |
| 전체 선택 | `select l` | `select l.*` |
| 검증 시점 | 앱 시작 | 실행할 때 |

파라미터는 `:userId` + `@Param("userId")`처럼 이름으로 바인딩한다.

## 5. 실제 에러 따라가기

### 5-1. 첫 시도

```java
@Query("select distinct(e.log_id) from exercise_record e join (select distinct(record_id) from workout_set) w on e.id = w.record_id;");
```

- `nativeQuery` 없이 테이블·컬럼 이름 사용 → JPQL 검증 실패
- 문자열 끝 `;`, 어노테이션 뒤 `);` → 둘 다 빼야 함
- `user_id` 조건 없음 → 전체 사용자의 log가 나옴

### 5-2. `Column 'log_date' not found`

```java
@Query(value = "select * from exercise_record e " +
        "join (select distinct record_id from workout_set) w on e.id = w.record_id",
        nativeQuery = true)
List<Log> findLogsWithRecord();
```

1. ResultSet에는 `exercise_record`의 컬럼이 나온다.
2. 반환 타입이 `List<Log>`라서 Hibernate는 `log_date`를 이름으로 찾는다.
3. 없으니 에러.

**원인은 엔티티가 아니라 select 절이다.** 조회한 테이블과 반환 타입이 다르다. 엔티티를 고치면 다른 조회·저장이 깨진다.

### 5-3. EXISTS로 고친 최종 쿼리

```java
@Query(value = "select l.* from log l " +
               "where l.user_id = :userId " +
               "and exists (select 1 from exercise_record e " +
               "            join workout_set w on w.record_id = e.id " +
               "            where e.log_id = l.id)",
       nativeQuery = true)
List<Log> findLogsWithRecord(@Param("userId") Long userId);
```

JPQL로 쓰면 (연관관계 매핑 가정):

```java
@Query("select l from Log l where l.userId = :userId " +
       "and exists (select 1 from WorkoutSet w where w.record.log = l)")
List<Log> findLogsWithRecord(@Param("userId") Long userId);
```

- **JOIN 대신 EXISTS:** JOIN은 record 수만큼 log가 중복으로 나온다. EXISTS는 "있냐 없냐"만 본다.
- **`select 1`:** 값은 안 쓰고 행 존재만 본다는 관례. `select *`와 성능 차이 없다.

## 6. 추가로 배울 항목

- [ ] 별칭 오류 쿼리 리뷰 (`logs.id`, `:name`, JPQL에서 `l.*`)
- [ ] `@Modifying` 벌크 연산과 `clearAutomatically`
- [ ] DTO 조회 (생성자 표현식, 인터페이스 프로젝션)
- [ ] 페이징과 `countQuery`
- [ ] 동적 쿼리 대안: QueryDSL, jOOQ, `JdbcClient`

## 참고

- [Spring Data JPA: JPA Query Methods](https://docs.spring.io/spring-data/data-jpa/reference/jpa/query-methods.html)
- 관련 노트: [Spring JPA 요청 처리 흐름](./spring-jpa-crud-request-flow)

---

**약어 풀이**

- **JPA**: Jakarta Persistence API. 자바 객체를 DB에 저장하는 표준 규격
- **JPQL**: Java Persistence Query Language. 엔티티 대상 쿼리 언어
- **JDBC**: Java Database Connectivity. 자바가 DB에 SQL을 보내는 표준 통로
- **DTO**: Data Transfer Object. 데이터만 실어 나르는 객체
- **jOOQ**: jOOQ Object Oriented Querying. SQL을 자바 코드로 쓰는 라이브러리
