---
title: 3. 컨텍스트 스위칭
category: os
tags: [os, context-switch, thread, scheduler, tlb, thread-pool, spring]
created: 2026-12-14
updated: 2026-12-14
---

# 3. 컨텍스트 스위칭

> **한 줄 요약:** CPU 코어 하나는 한 번에 스레드 하나만 실행한다. 다른 스레드로 바꿀 때 지금 스레드의 레지스터·PC·스택 포인터를 TCB에 **저장**하고, 다음 스레드의 값을 **복원**하는 것이 컨텍스트 스위칭이다. 진짜 비용은 저장·복원보다 전환 뒤 **캐시·TLB 미스**에서 나온다.

## 1. 전환 순간에 일어나는 일

```mermaid
sequenceDiagram
  participant A as 스레드 A
  participant K as 커널(스케줄러)
  participant B as 스레드 B
  A->>K: 타이머 인터럽트 / block
  K->>K: A의 레지스터·PC·SP → A의 TCB에 저장
  K->>K: 다음 스레드 B 선택
  K->>B: B의 TCB에서 값 복원
  B->>B: 멈췄던 줄부터 실행
```

스택·TCB가 스레드마다 따로 있는 이유는 [1. 프로세스 vs 스레드](/os/01-process-vs-thread), [2-2. 프로세스 메모리 구조](/os/02-2-process-memory-layout) 참고.

## 2. 언제 일어나나

| 계기 | 예 (Java) |
|---|---|
| 타임 슬라이스 소진 (타이머 인터럽트) | CPU만 쓰는 반복문도 중간에 끊김 |
| block (I/O·락·대기) | 블로킹 I/O, `synchronized` 대기, `Thread.sleep` |
| 더 우선인 스레드가 깨어남 | I/O 끝나고 깨어난 스레드 |
| 시스템 콜·인터럽트 처리 | 커널로 넘어간 김에 다른 스레드로 바뀔 수 있음 |

## 3. 프로세스 전환 vs 스레드 전환

| | 프로세스 전환 | 같은 프로세스 안 스레드 전환 |
|---|---|---|
| 바꾸는 것 | 레지스터·스택 + **주소 공간(페이지 테이블)** | 레지스터·스택만 |
| TLB | 다른 주소 공간이라 기존 항목이 쓸모없어짐 | 그대로 사용 |
| 비용 | 비쌈 | 상대적으로 쌈 |

스레드가 힙을 공유한다는 사실이 여기서 **전환 비용 차이**로 이어진다.

## 4. 진짜 비용

- 저장·복원 자체는 마이크로초 단위로 작다.
- 전환된 스레드는 자기 데이터가 CPU 캐시·TLB에 없어서 **미스가 몰린다**. 이게 더 크다.
- 그래서 "스레드를 많이 만들수록 빠르다"는 틀렸다. 실행할 수 있는 스레드가 코어 수보다 훨씬 많으면 전환만 늘어난다.

## 5. 스레드 생성 코드 추적

```java
Thread t = new Thread(() -> work());  // ①
t.start();                            // ②
```

1. `new Thread`: 힙에 Thread **객체만** 생긴다. OS 스레드는 아직 없다.
2. `start()`: JVM이 OS에 스레드 생성을 요청한다(Linux는 `clone` 시스템 콜). 커널이 **TCB**와 **전용 스택**(기본 1MB 안팎, `-Xss`)을 만든다. 코드·힙·메서드 영역은 새로 만들지 않고 공유한다.

## 6. 실무에서 쓰는 곳

**스레드 풀 크기**
- CPU만 쓰는 작업: 코어 수 근처. 더 늘리면 전환 비용만 는다.
- I/O 대기가 많은 작업(DB, 외부 API): 기다리는 동안 다른 스레드가 일하도록 더 크게.

**풀 분리 (벌크헤드 패턴)**
한 풀을 같이 쓰면 느린 작업이 스레드를 다 차지해서 빠른 작업까지 막힌다. 용도별로 나눈다.

```java
ExecutorService apiPool = Executors.newFixedThreadPool(50);   // 느린 외부 호출
ExecutorService cpuPool = Executors.newFixedThreadPool(
        Runtime.getRuntime().availableProcessors());           // 계산
```

**성능 진단**
CPU의 `sys` 비율이 높고 `vmstat`의 `cs`(초당 전환 수)가 비정상적으로 크면, 스레드가 너무 많거나 락 경합이 심하다는 신호다.

**기술 선택**
Node.js 이벤트 루프, Netty/WebFlux, Java 21 가상 스레드는 모두 "OS 전환 비용을 줄이자"는 같은 문제의 다른 해답이다.

## 7. 질문과 답

**Q1. 우선순위는 뭘 쓰나?**
Linux는 두 층이다.
- 실시간 클래스(`SCHED_FIFO`, `SCHED_RR`, 1~99): 일반 스레드보다 항상 먼저. 오디오·제어 장비용.
- 일반 클래스(`SCHED_OTHER`): Java 서버는 거의 여기. nice 값(-20~19)은 "무조건 먼저"가 아니라 **CPU 시간을 나눠 받는 비중**이다. 커널 6.6부터 기본 스케줄러는 EEVDF.

Java `Thread.setPriority()`는 Linux HotSpot 기본 설정에서 **OS에 반영되지 않는다.** 중요도는 우선순위가 아니라 풀 분리로 보장한다.

**Q2. `.java` 파일 하나 = 프로세스 하나, 스레드 하나인가?**
아니다. 프로세스는 **`java Main` 실행 한 번**이 기준이다.
- 파일 100개짜리 Spring 프로젝트도 실행하면 프로세스 1개.
- 같은 클래스를 터미널 두 곳에서 실행하면 프로세스 2개(힙도 따로).
- Hello World도 `main` 외에 GC·JIT·Finalizer·Reference Handler 등 스레드가 여러 개 뜬다.

```java
Thread.getAllStackTraces().keySet()
      .forEach(t -> System.out.println(t.getName()));
```

**Q3. 스레드가 여러 개면 코드 순서대로 안 되나?**
- **한 스레드 안에서는** 순서가 지켜진다. 복원 후 멈춘 줄부터 이어 간다.
- **스레드 사이의** 순서(A1 B1 A2 B2 / B1 A1 B2 A2 …)는 매번 다르다.
- 공유 데이터가 있으면 `count++`(읽기→더하기→쓰기) 사이에 전환돼 값이 사라진다. ([1번 카운터 실험](/os/01-process-vs-thread))
- 전환이 없어도 컴파일러·CPU의 명령어 재배치, 코어 캐시 때문에 다른 스레드에겐 순서가 다르게 보일 수 있다. `volatile`, `synchronized`, `Atomic*`이 이를 막는다.

**Q4. 컨텍스트 스위칭은 알기만 하면 되나?**
코드로 직접 조작할 일은 거의 없다. 대신 6번의 **풀 크기 판단, 장애 진단, 기술 선택**에 쓰는 지식이다.

**Q5. 스레드 코드를 안 쓰면 싱글 스레드인가?**
실행 환경에 따라 다르다.
- 코테처럼 `main`만 있는 프로그램: 우리 코드는 `main` 스레드 하나에서 실행된다.
- Spring Boot 서버: 톰캣 요청 스레드 풀(기본 최대 200개)이 **같은 Controller 메서드를 동시에** 실행한다. 이미 멀티스레드다.
- 모르고 쓰는 멀티스레드: `parallelStream()`, 풀을 안 넘긴 `CompletableFuture.supplyAsync()`(둘 다 공용 ForkJoinPool), `@Async`, `@Scheduled`.

**Q6. "상태를 둔다"는 무슨 뜻인가?**
요청마다 바뀌는 값을 **객체의 필드**에 저장하는 것.

```java
@Service
class OrderService {
    private int price;              // 필드 = 상태 (싱글톤이라 힙에 1칸)

    int order(int itemPrice) {
        this.price = itemPrice;     // ① A: 10000 → 전환 → B: 20000
        return this.price;          // ② A가 20000을 읽음
    }
}
```

고치는 법: 요청별 값은 **지역 변수**로. 지역 변수는 스레드마다 자기 스택 프레임에 생겨 **공유되지 않는다(스레드 한정).** `private final OrderRepository repo`처럼 주입 후 안 바뀌는 필드는 상태가 아니다. 꼭 공유할 값은 `AtomicInteger`나 DB·Redis로.

## 8. 알면 좋을 내용

- **PCID/ASID:** 최신 CPU는 TLB 항목에 주소 공간 ID를 붙여서, 프로세스 전환 때 TLB를 통째로 비우지 않을 수 있다. "TLB가 다 비워진다"는 옛날 설명이다.
- **자발적 vs 비자발적 전환:** `/proc/<pid>/status`의 `voluntary_ctxt_switches`(block으로 양보)와 `nonvoluntary_ctxt_switches`(타임 슬라이스로 뺏김)로 원인을 나눠 볼 수 있다.
- **모드 전환 ≠ 컨텍스트 스위칭:** 시스템 콜로 커널에 들어갔다 나오는 것만으로는 스레드가 바뀌지 않는다.

## 9. 스스로 답해보기

- [ ] 전환 때 무엇을 어디에 저장하고 복원하나?
- [ ] 프로세스 전환이 스레드 전환보다 비싼 이유는?
- [ ] 스레드를 무작정 늘리면 왜 느려지나?
- [ ] Spring Bean에 요청별 값을 필드로 두면 어떤 일이 생기나?

## 추가로 배울 것

- [ ] CPU 스케줄링 (라운드 로빈, MLFQ, EEVDF)
- [ ] 경쟁 조건과 임계 구역
- [ ] Java 메모리 모델과 happens-before
- [ ] 가상 스레드 (Java 21)
- [ ] ThreadLocal

---

<sub>CPU: Central Processing Unit, 중앙 처리 장치 · PC: Program Counter, 다음 실행할 명령어 위치 · SP: Stack Pointer, 스택 꼭대기 위치 · TCB: Thread Control Block, 스레드 상태를 저장하는 커널 자료구조 · TLB: Translation Lookaside Buffer, 가상→물리 주소 변환 캐시 · I/O: Input/Output, 입출력 · OS: Operating System, 운영체제 · JVM: Java Virtual Machine, 자바 가상 머신 · GC: Garbage Collection, 안 쓰는 객체 정리 · JIT: Just-In-Time, 실행 중 바이트코드를 기계어로 번역 · API: Application Programming Interface · DB: Database · Redis: Remote Dictionary Server, 메모리 기반 키-값 저장소 · SCHED_FIFO/RR: First In First Out / Round Robin 실시간 정책 · EEVDF: Earliest Eligible Virtual Deadline First, Linux 6.6부터 기본 스케줄러 · MLFQ: Multi-Level Feedback Queue · PCID: Process-Context Identifier (x86) · ASID: Address Space Identifier (ARM) · `sys`: 커널 코드 실행 시간 비율 · `vmstat`: Virtual Memory Statistics, Linux 상태 확인 명령 · `cs`: Context Switches, 초당 전환 횟수</sub>
