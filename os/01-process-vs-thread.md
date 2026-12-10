---
title: 1. 프로세스 vs 스레드 (JVM 기준)
category: os
tags: [os, process, thread, jvm, stack, heap, race-condition, spring]
created: 2026-12-09
updated: 2026-12-10
---

# 1. 프로세스 vs 스레드 (JVM 기준)

> **한 줄 요약:** 프로세스는 **메모리를 가진 그릇**(`java Main` 하나 = JVM 하나), 스레드는 그 안에서 **PC와 스택을 들고 명령어를 실행하는 흐름**이다. 스레드끼리 힙·static·메서드 영역은 공유하고, 스택과 PC는 각자 갖는다.

## 1. 정의

| | 프로세스 | 스레드 |
|---|---|---|
| 정체 | 실행 중인 프로그램. Java에서는 JVM 하나 | 프로세스 안에서 코드를 실행하는 흐름 |
| 메모리 | OS가 주소 공간을 **통째로 따로** 줌 | 같은 프로세스의 메모리를 **공유** |
| 각자 가진 것 | 주소 공간 전체 | **PC + 스택**(+ 레지스터) |

```mermaid
flowchart TB
  subgraph P["프로세스 (JVM 하나)"]
    direction TB
    S["공유: 메서드 영역 · static · 힙"]
    T1["main 스레드<br/>PC + 스택"]
    T2["스레드 2<br/>PC + 스택"]
    T1 --> S
    T2 --> S
  end
```

## 2. 무엇을 공유하고 무엇을 따로 갖나

| 영역 | 들어가는 것 | 스레드끼리 |
|---|---|---|
| 메서드 영역(코드) | 클래스 설계도, 메서드 명령어 | 공유 |
| static | `static` 필드 | 공유 |
| 힙 | `new`로 만든 객체와 그 필드 | 공유 |
| 스택 | 메서드 호출 프레임(지역 변수, 매개변수, `this`) | **각자** |
| PC | 다음에 실행할 명령어 위치 | **각자** |

**자주 틀리는 점:** 스레드가 아무것도 따로 안 갖는 게 아니다. 스택은 각자라서 **지역 변수는 스레드 안전**하다. 단 `int a = 0;`이 메서드 안이면 스택, 클래스 필드면 힙(객체 안)이다.

## 3. 공유 때문에 생기는 문제: 카운터

```java
class Counter { int count = 0; }        // 힙: 공유

Counter c = new Counter();
Runnable task = () -> {
    for (int i = 0; i < 10000; i++) {   // i: 스레드마다 자기 스택에
        c.count++;                       // 같은 힙 객체를 동시에 수정
    }
};
Thread t1 = new Thread(task), t2 = new Thread(task);
t1.start(); t2.start(); t1.join(); t2.join();
System.out.println(c.count);
```

직접 5번 실행한 결과 (JDK 21, 4코어): `20000, 10040, 17229, 11633, 14171`. 매번 다르고 대부분 20000보다 작다.

이유는 `count++`가 바이트코드로 **읽기 → 더하기 → 쓰기**로 쪼개지기 때문이다. 두 스레드가 같은 값을 읽고 각자 +1을 쓰면 한 번이 사라진다. 이것이 **경쟁 조건**이다. (바이트코드 추적은 [2-1. JVM 메모리 영역과 바이트코드](/os/02-1-jvm-memory) 참고)

## 4. 트레이드오프

| | 멀티 프로세스 | 멀티 스레드 |
|---|---|---|
| 격리 | 강함. 하나가 죽어도 나머지 안전 | 약함. 하나가 메모리를 망가뜨리면 프로세스 전체가 죽음 |
| 생성·전환 비용 | 무거움 | 가벼움 |
| 데이터 공유 | IPC 필요 (파이프, 소켓 등) | 힙을 그냥 같이 봄 |
| 대가 | 메모리 사용량 | 동기화 버그 |

- **프로세스를 하나 더 띄우면** (`java Main`을 터미널 2개에서): JVM이 2개, 메모리도 완전히 따로. 한쪽 `total`을 바꿔도 다른 쪽은 모르고, 꼬일 일도 없다.
- **스레드를 하나 더 만들면** (`new Thread(() -> c1.inc(3)).start()`): PC와 스택만 새로 생기고, `inc` 명령어·객체·`total`은 같은 것을 본다.
- Chrome이 탭마다 프로세스를 나누는 건 격리를 택한 사례다.

## 5. 실무: Spring Bean은 왜 무상태여야 하나

Spring Boot 서버 = 프로세스 1개. 요청 하나를 톰캣 스레드 풀의 스레드 1개가 처리한다. Bean은 기본이 **싱글톤**이라 `@Service` 객체가 힙에 1개뿐이고, 모든 요청 스레드가 같이 쓴다.

```java
@Service
public class OrderService {
    private int price;                 // 필드 → 힙 → 모든 요청이 공유

    public int order(int p) {
        this.price = p;                // ① A요청: 1000
                                       // ② B요청: 5000 (덮어씀)
        return this.price;             // ③ A요청이 5000을 받음
    }
}
```

에러 없이 가끔만 틀려서 찾기 어렵다. 고치는 법은 요청마다 바뀌는 값을 **지역 변수**(스택)로 두는 것.

```java
public int order(int p) {
    int price = p;                     // 스레드마다 자기 스택에
    return price;
}
```

필드에는 `private final OrderRepository repo`처럼 **한 번 주입되고 안 바뀌는 것**만 둔다. 공유돼도 읽기만 하니 안전하다.

## 6. 스스로 답해보기

- [ ] 같은 프로세스의 스레드끼리 공유하는 영역과 각자 갖는 영역은?
- [ ] 지역 변수는 왜 스레드 안전한가? 지역 변수가 가리키는 객체도 안전한가?
- [ ] `count++`를 두 스레드가 1만 번씩 하면 왜 20000이 안 나오나?
- [ ] 싱글톤 Bean에 요청별 값을 필드로 두면 어떤 일이 생기나?
- [ ] 멀티 프로세스와 멀티 스레드 중 무엇을 고를지 판단 기준은?

## 추가로 배울 항목

- [ ] 컨텍스트 스위칭
- [ ] 경쟁 조건과 임계 구역
- [ ] synchronized, 뮤텍스, 세마포어
- [ ] ThreadLocal
- [ ] 가상 스레드 (Java 21)
- [ ] IPC 종류

---

<sub>OS: Operating System, 운영체제 · JVM: Java Virtual Machine, 자바 가상 머신 · PC: Program Counter, 다음에 실행할 명령어 위치 · IPC: Inter-Process Communication, 프로세스 간 통신 · JDK: Java Development Kit, 자바 개발 도구 · Bean: Spring이 생성·관리하는 객체</sub>
