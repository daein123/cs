---
title: Spring JPA 요청 처리 흐름 (CRUD 코드로 따라가기)
category: framework
tags: [spring, jpa, hibernate, transactional, proxy, persistence-context, dispatcher-servlet]
created: 2026-12-08
updated: 2026-12-08
---

# Spring JPA 요청 처리 흐름 (CRUD 코드로 따라가기)

> **한 줄 요약:** 요청은 톰캣 → DispatcherServlet → Controller → **@Transactional 프록시** → Service → Repository 프록시 → 영속성 컨텍스트 순으로 들어가고, SQL은 대부분 `save()` 순간이 아니라 **서비스 메서드가 끝나고 커밋하기 직전(flush)** 에 DB로 나간다.

## 1. 왜 필요한가

흔히 알고 있는 흐름은 `controller → service → entity 생성 → repository에 넣기 → DB`다. 순서는 맞지만 두 가지가 빠져 있다.

1. **앞뒤를 감싸는 트랜잭션 프록시.** 커넥션을 빌리고, 트랜잭션을 열고, 끝나면 커밋하는 일은 내 코드가 아니라 Spring이 만든 대리 객체가 한다.
2. **DB로 가는 시점.** `repository.save()`는 엔티티를 작업대(영속성 컨텍스트)에 올릴 뿐이고, 실제 SQL은 보통 커밋 직전에 한꺼번에 나간다.

이걸 모르면 "save를 안 불렀는데 왜 UPDATE가 나가지?", "값을 바꿨는데 왜 DB엔 그대로지?" 같은 상황을 설명할 수 없다.

## 2. 예제 코드

아래 평범한 회원 CRUD 코드를 기준으로 따라간다. DB는 MySQL을 가정해 id 전략을 `IDENTITY`로 했다.

```java
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Member {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String email;

    public Member(String name, String email) {
        this.name = name;
        this.email = email;
    }

    public void changeName(String name) {
        this.name = name;
    }
}
```

```java
public record MemberCreateRequest(@NotBlank String name, @Email String email) {}

public record MemberUpdateRequest(@NotBlank String name) {}

public record MemberResponse(Long id, String name, String email) {
    public static MemberResponse from(Member m) {
        return new MemberResponse(m.getId(), m.getName(), m.getEmail());
    }
}
```

```java
public interface MemberRepository extends JpaRepository<Member, Long> {
    // 구현 코드 없음. Spring Data JPA가 실행 시점에 만들어 줌
}
```

```java
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberService {

    private final MemberRepository memberRepository;

    @Transactional
    public Long create(MemberCreateRequest req) {
        Member member = new Member(req.name(), req.email());
        memberRepository.save(member);
        return member.getId();
    }

    public MemberResponse findById(Long id) {
        Member member = memberRepository.findById(id)
                .orElseThrow(() -> new MemberNotFoundException(id));
        return MemberResponse.from(member);
    }

    @Transactional
    public void update(Long id, MemberUpdateRequest req) {
        Member member = memberRepository.findById(id)
                .orElseThrow(() -> new MemberNotFoundException(id));
        member.changeName(req.name());
    }

    @Transactional
    public void delete(Long id) {
        Member member = memberRepository.findById(id)
                .orElseThrow(() -> new MemberNotFoundException(id));
        memberRepository.delete(member);
    }
}
```

```java
@RestController
@RequestMapping("/members")
@RequiredArgsConstructor
public class MemberController {

    private final MemberService memberService;

    @PostMapping
    public ResponseEntity<Void> create(@RequestBody @Valid MemberCreateRequest req) {
        Long id = memberService.create(req);
        return ResponseEntity.created(URI.create("/members/" + id)).build();
    }

    @GetMapping("/{id}")
    public MemberResponse findById(@PathVariable Long id) {
        return memberService.findById(id);
    }

    @PatchMapping("/{id}")
    public void update(@PathVariable Long id, @RequestBody @Valid MemberUpdateRequest req) {
        memberService.update(id, req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        memberService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
```

## 3. 핵심 동작 원리: 생성 요청 따라가기

`POST /members` 와 `{"name":"김철수","email":"kim@ex.com"}` 가 들어왔을 때.

```mermaid
sequenceDiagram
  participant T as 톰캣
  participant D as DispatcherServlet
  participant C as MemberController
  participant P as 트랜잭션 프록시
  participant S as MemberService
  participant R as Repository 프록시<br/>(SimpleJpaRepository)
  participant PC as 영속성 컨텍스트<br/>(Hibernate)
  participant DB as MySQL
  T->>D: ① 요청 수신, 스레드 배정
  D->>C: ② 매핑 찾기 ③ JSON→DTO, @Valid 검사
  C->>P: ④ memberService.create(req)
  P->>P: 커넥션 빌림, begin, 컨텍스트 생성
  P->>S: 진짜 create() 호출
  S->>S: ⑤ new Member(...) (비영속)
  S->>R: ⑥ save(member)
  R->>PC: em.persist(member)
  PC->>DB: ⑦ INSERT (IDENTITY라 즉시)
  DB-->>PC: 생성된 id
  S-->>P: ⑧ return member.getId()
  P->>PC: ⑨ flush (변경 없음)
  P->>DB: commit, 커넥션 반납
  P-->>C: id
  C-->>T: ⑩ 201 Created + Location
```

### ① 톰캣: 요청을 받는다

톰캣이 8080 포트로 들어온 연결을 받아 바이트를 읽고 `HttpServletRequest`를 만든다. 스레드 풀에서 스레드 하나를 꺼내 이 요청을 끝까지 맡긴다. **요청 하나 = 스레드 하나**라서, 뒤에서 트랜잭션과 영속성 컨텍스트를 스레드(ThreadLocal)에 묶어 둘 수 있다. 톰캣은 Controller를 모르고, 모든 요청을 DispatcherServlet 하나에 넘긴다.

### ② DispatcherServlet: 어느 메서드인지 찾는다

경로는 **클래스와 메서드의 매핑을 합쳐서** 만든다.

| 클래스 | 메서드 | 최종 |
|---|---|---|
| `@RequestMapping("/members")` | `@PostMapping` | `POST /members` |
| `@RequestMapping("/members")` | `@GetMapping("/{id}")` | `GET /members/{id}` |

클래스 경로는 문지기가 아니라 **공통 앞부분을 한 번만 적는 문법**이다. 앱이 시작될 때 `RequestMappingHandlerMapping`이 둘을 합친 완성 경로를 "HTTP 메서드 + 경로 → 메서드" 지도에 등록해 두고, 요청이 오면 지도에서 찾기만 한다.

- 같은 경로라도 HTTP 메서드가 다르면 다른 칸이다. (`GET /members/1`과 `DELETE /members/1`)
- 메서드와 경로가 완전히 같은 매핑이 두 개면 **앱이 시작할 때** `Ambiguous mapping` 에러가 난다.
- `/me`와 `/{id}`처럼 둘 다 맞으면 더 구체적인 쪽(`/me`)이 이긴다.
- Spring Boot 3부터 끝의 슬래시는 같은 경로로 보지 않는다. `/members/`는 404.

### ③ JSON → DTO, 그리고 검증

`@RequestBody`를 본 Spring이 Jackson으로 요청 본문 JSON을 `MemberCreateRequest`로 바꾼다. 이어서 `@Valid`가 "이 객체를 검사해"라는 신호가 되어, record 필드에 적어 둔 규칙(`@NotBlank`, `@Email`)을 확인한다. 실패하면 `MethodArgumentNotValidException`으로 **400**이 나가고 서비스는 호출되지 않는다.

- 규칙 애너테이션은 메모일 뿐이고, 검사는 `@Valid`가 시킨다.
- `spring-boot-starter-validation` 의존성이 없으면 `@Valid`는 **에러 없이 무시된다.**
- `@Email`은 null을 통과시킨다. 필수면 `@NotBlank @Email`.

### ④ 트랜잭션 프록시: 내 서비스를 감싼 대리 객체

`memberService.create(req)`는 MemberService의 create를 부르는 코드가 맞다. 다만 컨트롤러에 주입된 객체가 **내가 쓴 MemberService가 아니다.** Spring은 앱 시작 때 `@Transactional`을 보고 내 클래스를 상속한 프록시(`MemberService$$SpringCGLIB$$0`)를 만들어 대신 주입한다. 개념만 적으면 이렇다.

```java
// Spring이 만드는 클래스 (개념 코드, 내가 쓰지 않음)
class MemberService$$SpringCGLIB$$0 extends MemberService {
    private MemberService target;          // 내가 쓴 진짜 객체

    @Override
    public Long create(MemberCreateRequest req) {
        트랜잭션_시작();                     // 커넥션 빌림, begin, 영속성 컨텍스트 생성
        try {
            Long id = target.create(req);   // 여기서 진짜 create() 실행
            트랜잭션_커밋();                  // flush → commit → 커넥션 반납
            return id;
        } catch (RuntimeException e) {
            트랜잭션_롤백();
            throw e;
        }
    }
}
```

실제로는 `TransactionInterceptor`가 `JpaTransactionManager`를 불러 EntityManager(영속성 컨텍스트)를 만들고, HikariCP에서 커넥션을 빌리고, `setAutoCommit(false)`로 트랜잭션을 연다. 이 셋은 현재 스레드에 묶인다. 컨트롤러에서 `memberService.getClass()`를 찍어 보면 프록시 클래스 이름이 나온다. `@Cacheable`, `@Async`, `@PreAuthorize`도 같은 방식(AOP)이다.

클래스에 `readOnly = true`가 있어도 메서드의 `@Transactional`이 우선이라 create는 쓰기 트랜잭션이다.

### ⑤ new Member(...): 아직 그냥 자바 객체

`@Entity`는 "이 클래스는 member 테이블과 짝"이라는 설명서일 뿐이다. `new`로 만든 순간 JPA는 이 객체를 모른다. 엔티티 객체는 네 가지 상태를 오간다.

| 상태 | 언제 | 값을 바꾸면 |
|---|---|---|
| 비영속 (new) | `new` 직후 | DB와 무관 |
| 영속 (managed) | `save()`, `findById()` 이후 | 커밋 때 변경 감지로 UPDATE |
| 준영속 (detached) | 트랜잭션이 끝난 뒤 | 반영 안 됨 |
| 삭제 (removed) | `delete()` 이후 | 커밋 때 DELETE |

### ⑥ save(): 리포지토리 프록시 → SimpleJpaRepository → persist

`MemberRepository`는 인터페이스라 구현이 없다. Spring Data JPA가 시작할 때 프록시를 만들고, 실제 일은 `SimpleJpaRepository`가 한다.

```java
// SimpleJpaRepository (간략화)
@Transactional
public <S extends T> S save(S entity) {
    if (entityInformation.isNew(entity)) {   // id가 null이면 새 엔티티
        em.persist(entity);
        return entity;
    }
    return em.merge(entity);
}
```

`save()`에도 `@Transactional`이 있지만 이미 열린 트랜잭션에 참여한다(전파 속성 REQUIRED).

### ⑦ persist: 1차 캐시, 쓰기 지연, 그리고 IDENTITY 예외

`persist()`된 엔티티는 **1차 캐시**(id → 엔티티)에 들어가고 처음 모습의 **스냅샷**이 함께 저장된다. 보통 INSERT는 **쓰기 지연 SQL 저장소**에 쌓였다가 flush 때 나간다.

하지만 `IDENTITY`는 id를 DB의 AUTO_INCREMENT가 정한다. id를 알아야 1차 캐시에 넣을 수 있으므로 Hibernate는 **persist 순간 INSERT를 바로 실행**하고, 돌려받은 키로 `member.id`를 채운다. 커밋 전이라 다른 트랜잭션에서는 아직 안 보인다.

### ⑧ ~ ⑩ 커밋과 응답

메서드가 끝나 프록시로 돌아오면 커밋 직전에 flush가 돈다. 바뀐 것이 없으니 추가 SQL은 없고, commit 후 커넥션은 풀로 돌아가고 영속성 컨텍스트는 닫힌다. 이후 `member`는 준영속이다. Controller의 `ResponseEntity.created()`가 201과 `Location` 헤더를 만들고, 톰캣이 응답을 보낸 뒤 스레드를 풀에 돌려놓는다.

## 4. 조회, 수정, 삭제는 무엇이 다른가

| 작업 | 나가는 SQL과 시점 | 핵심 |
|---|---|---|
| 생성 `POST /members` | INSERT (persist 순간 즉시) → commit | IDENTITY라 쓰기 지연 없음 |
| 조회 `GET /members/1` | SELECT (즉시) → commit | readOnly라 스냅샷, flush 생략 |
| 수정 `PATCH /members/1` | SELECT (즉시) → UPDATE (커밋 때) → commit | `save()` 없이 변경 감지 |
| 삭제 `DELETE /members/1` | SELECT (즉시) → DELETE (커밋 때) → commit | 지우기 전에 먼저 조회 |

**조회.** 클래스의 `@Transactional(readOnly = true)`를 따른다. Hibernate 세션이 읽기 전용이 되어 스냅샷을 만들지 않고 flush도 하지 않는다. `em.find()`는 DB보다 1차 캐시를 먼저 본다. 조회 결과는 **기본 생성자**로 빈 객체를 만든 뒤 채우므로 엔티티에 `@NoArgsConstructor`가 필요하다. 엔티티는 트랜잭션 안에서 DTO로 바꿔 내보낸다.

**수정.** 핵심은 변경 감지(dirty checking)다.

```mermaid
sequenceDiagram
  participant S as MemberService.update()
  participant PC as 영속성 컨텍스트
  participant DB as MySQL
  S->>PC: findById(1)
  PC->>DB: SELECT
  PC->>PC: 1차 캐시 + 스냅샷(name=김철수)
  S->>S: changeName("김영희") (필드만 바뀜, SQL 없음)
  Note over S: 메서드 종료 → 프록시가 커밋 시작
  PC->>PC: flush: 현재 값 vs 스냅샷 비교 → 다름
  PC->>DB: UPDATE member set email=?, name=? where id=?
  PC->>DB: commit
```

Hibernate는 SQL 재사용을 위해 기본으로 **모든 컬럼**을 UPDATE한다. 바뀐 컬럼만 보내려면 `@DynamicUpdate`.

**삭제.** `em.remove()`는 영속 상태 엔티티만 지울 수 있어서 먼저 조회한다. `remove()`는 엔티티를 삭제 예정으로 표시하고 DELETE를 쓰기 지연 저장소에 넣어 두며, 커밋 직전 flush 때 실행된다.

## 5. 트레이드오프 / 함정

| 상황 | 결과 | 대응 |
|---|---|---|
| 서비스에 `@Transactional`이 없음 | 리포지토리 호출마다 따로 트랜잭션. 생성·삭제는 돌아가 보이지만 **수정은 UPDATE 없이 200 OK**, 여러 작업이 원자적이지 않음 | 서비스 메서드 단위로 트랜잭션 |
| 클래스 `readOnly = true`에서 쓰기 메서드의 `@Transactional` 누락 | flush가 안 돌아 수정이 조용히 사라짐 | 쓰기 메서드마다 `@Transactional`, 테스트로 DB 값 확인 |
| `IDENTITY` 전략 | INSERT 즉시 실행, JDBC 배치 INSERT 불가 | 대량 저장은 `JdbcTemplate.batchUpdate()` 등 |
| id 넣은 `new Member`로 `save()` | `merge()`: SELECT 추가, 안 채운 필드는 null로 덮어씀 | 수정은 "조회 → 메서드로 변경" |
| `deleteById(id)` | 내부에서 SELECT 후 DELETE | 한 줄 삭제는 `@Modifying @Query` (영속성 컨텍스트를 건너뛰는 점 주의) |
| 같은 클래스 안 `this.update()` 호출 | 프록시를 안 거쳐 트랜잭션 없음 (self-invocation) | 클래스를 나누거나 호출 구조 변경 |
| 엔티티를 그대로 응답 | 지연 로딩 직렬화 오류, 순환 참조, 민감 필드 노출 | 응답은 DTO(record) |
| 없는 id 조회 예외 | `@RestControllerAdvice`에서 처리 안 하면 500 | 404로 매핑 |

## 6. 실무에서는

- **스레드와 커넥션 수.** 톰캣 스레드는 기본 최대 200개, HikariCP 커넥션은 기본 10개다. 트랜잭션이 길거나 그 안에서 외부 API를 부르면 스레드들이 커넥션을 기다리며 줄을 선다.
- **OSIV.** `spring.jpa.open-in-view`는 기본값 true로, 영속성 컨텍스트를 요청 끝까지 열어 둔다. Controller에서 지연 로딩이 되는 대신 커넥션을 오래 붙잡을 수 있어, 트래픽이 큰 서비스는 false로 두고 서비스 안에서 DTO로 만들어 나오는 편이 많다. OSIV가 켜져 있어도 트랜잭션 밖에서 바꾼 값은 저장되지 않는다.
- **다른 스레드로 넘기기.** `@Async`나 `new Thread()`로 넘기면 ThreadLocal에 묶인 트랜잭션과 영속성 컨텍스트가 따라가지 않는다.
- **가상 스레드.** Java 21 이상에서 `spring.threads.virtual.enabled=true`로 요청마다 가벼운 스레드를 쓸 수 있다. 스레드 한도는 사라져도 커넥션 한도는 그대로라 병목이 DB 쪽으로 옮겨 간다.
- **SQL 확인.** `spring.jpa.show-sql=true`보다 `logging.level.org.hibernate.SQL=debug`로 로그를 보고, 바인딩 값까지 보려면 `logging.level.org.hibernate.orm.jdbc.bind=trace`.

## 7. 스스로 답해보기

- [ ] Q1. `repository.save()`를 호출한 순간 INSERT가 나가는 경우와 나가지 않는 경우를 id 전략으로 설명해 보자.
- [ ] Q2. 수정 메서드에서 `save()`를 부르지 않았는데 UPDATE가 나가는 이유는?
- [ ] Q3. 서비스의 `@Transactional`을 모두 지우면 생성, 조회, 수정, 삭제 중 무엇이 조용히 깨지는가?
- [ ] Q4. 같은 클래스 안에서 `@Transactional` 메서드를 호출하면 트랜잭션이 안 열리는 이유를 프록시로 설명해 보자.
- [ ] Q5. `@Transactional(readOnly = true)`는 무엇을 생략해서 성능을 얻는가?
- [ ] Q6. `@RequestMapping("/members")`와 `@PostMapping`만으로 `POST /members`가 매핑되는 과정은?

## 참고

- [Spring Framework: Declarative Transaction Management](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative.html)
- [Spring Framework: DispatcherServlet](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html)
- [Spring Data JPA: Persisting Entities](https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html)
- [Hibernate ORM User Guide: Persistence Context, Flushing](https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html)
- [Jakarta Validation (Bean Validation)](https://beanvalidation.org/)

---

**약어 풀이**

- **JPA**: Jakarta Persistence API (옛 이름 Java Persistence API). 자바 객체를 DB에 저장하는 표준 규격, 구현체가 Hibernate
- **CRUD**: Create, Read, Update, Delete. 생성, 조회, 수정, 삭제
- **DTO**: Data Transfer Object. 계층 사이에서 데이터만 실어 나르는 객체
- **JSON**: JavaScript Object Notation. 데이터를 글자로 적는 형식
- **HTTP**: HyperText Transfer Protocol. 웹 요청과 응답의 규칙
- **JDBC**: Java Database Connectivity. 자바가 DB에 SQL을 보내는 표준 통로
- **SQL**: Structured Query Language. DB에 데이터를 넣고 꺼내는 언어
- **DB**: Database. 데이터 저장소
- **AOP**: Aspect-Oriented Programming. 트랜잭션처럼 공통으로 붙는 일을 프록시로 끼워 넣는 기법
- **CGLIB**: Code Generation Library. 실행 중에 클래스를 상속한 프록시를 만드는 라이브러리
- **OSIV**: Open Session In View. 영속성 컨텍스트를 요청 끝까지 열어 두는 설정
- **API**: Application Programming Interface. 프로그램끼리 주고받는 약속된 창구
