---
title: 2-1. JVM 메모리 영역과 바이트코드 (Counter로 따라가기)
category: os
tags: [java, jvm, memory, stack, heap, method-area, bytecode, javap]
created: 2026-12-09
updated: 2026-12-10
---

# 2-1. JVM 메모리 영역과 바이트코드 (Counter로 따라가기)

> **한 줄 요약:** `javac`는 `.java`를 `.class`로 번역만 하고 메모리에는 아무것도 안 올린다. 실행하면 **클래스 로딩 → 메서드 영역·static**, **스레드 시작 → 스택**, **메서드 호출 → 프레임**, **`new` → 힙 객체** 순서로 생긴다.

## 1. 예제

```java
class Counter {
    static int total = 0;              // A
    int count;                         // B

    void inc(int n) {                  // C
        int next = count + n;          // D
        count = next;
        total++;
    }
}

public class Main {
    public static void main(String[] args) {
        Counter c1 = new Counter();    // ①
        Counter c2 = new Counter();    // ②
        c1.inc(5);                     // ③
    }
}
```

## 2. 언제 무엇이 생기나

| 시점 | 생기는 것 | 위치 |
|---|---|---|
| 컴파일 (`javac`) | `.class` 파일만. **메모리 적재 없음** | 디스크 |
| 클래스 로딩 | 클래스 설계도, 메서드 명령어, static 필드 | 메서드 영역, static |
| 스레드 시작 | 그 스레드 전용 스택 1개 (main 스레드는 프로그램 시작 때) | 스택 |
| 메서드 호출 | 스택 프레임 1개. `return`하면 빠짐 | 스택 |
| `new` 실행 | 객체와 그 인스턴스 필드 | 힙 |

**자주 틀리는 점**
- `javac`의 입력은 `.java` 소스, 출력이 `.class`다.
- `new Counter()`는 컴파일 때가 아니라 **실행 중 그 줄에 도착했을 때** 힙에 생긴다.
- `class Counter { int count; }` 선언만으로는 힙에 아무것도 없다. `count`는 객체가 생겨야 그 안에 생긴다.

## 3. 실행 순서대로 메모리 보기

**클래스 로딩 직후**: 메서드 영역에 `Main`, `Counter` 설계도와 명령어, static에 `total = 0`. 스택에는 `main` 프레임(`args`)만. 힙은 비어 있음.

**① ②** 힙에 객체1, 객체2가 각각 `count = 0`으로 생기고, `main` 프레임의 `c1`, `c2`에 주소가 들어간다.

**③ `c1.inc(5)` 실행 중**

```
스택                         힙                   static
┌ inc 프레임 ───────┐
│ [0] this = 객체1  │──┐
│ [1] n = 5        │  │    객체1: count = 5     total = 1
│ [2] next = 5     │  └──▶
├ main 프레임 ──────┤        객체2: count = 0
│ args, c1, c2     │
└──────────────────┘
메서드 영역: Counter·Main 설계도, inc·main 명령어 (각 1벌)
```

**③ 끝난 뒤**: `inc` 프레임이 통째로 사라진다(`this`, `n`, `next` 소멸). 객체1의 `count = 5`와 `total = 1`은 남는다.

| 코드 | 위치 | 개수 |
|---|---|---|
| A `static int total` | static | 1개 |
| B `int count` | 힙 (객체 안) | 객체마다 |
| C `inc` 명령어 | 메서드 영역 | 1벌 |
| D `this`, `n`, `next` | 스택 (inc 프레임) | 호출마다 |

## 4. `.class` 파일 안 (`javap -v -p Counter`, JDK 21)

`.class`는 크게 4부분이고, JVM은 이걸 클래스 단위로 메서드 영역에 올린다.

```
1. 메타 정보   this_class #8 Counter, super_class #2 java/lang/Object
2. 상수 목록   #1  Object.<init>()        ← 부모 생성자
               #7  Fieldref Counter.count:I
               #13 Fieldref Counter.total:I
3. 필드 목록   static int total;  int count;   (이름·타입만, 값 없음)
4. 메서드 목록 Counter()   aload_0, invokespecial #1, return   ← 안 써도 컴파일러가 만든 생성자
               inc(int)    (아래 5절)
               static {}   iconst_0, putstatic #13, return     ← "total = 0"이 여기로
```

명령어에는 `count`라는 이름 대신 `#7` 번호만 들어간다. 실행 중 처음 만나면 상수 목록에서 찾아 실제 위치로 바꿔 두고(링킹) 다음부터 바로 쓴다. `0`, `1` 같은 작은 정수는 `iconst_1`처럼 명령어에 직접 박힌다.

## 5. `inc` 바이트코드 따라가기

JVM 명령어는 프레임 안의 **피연산자 스택**에 값을 올리고(push) 꺼내서(pop) 계산한다. 앞 글자는 타입(`i` int, `a` 참조), `load`는 지역 변수 칸 → 스택, `store`는 스택 → 칸.

지역 변수 칸: `[0] this=객체1  [1] n=5  [2] next` (시작: `count = 0`, `total = 0`)

| 명령어 | 하는 일 | 피연산자 스택 (오른쪽이 위) |
|---|---|---|
| `aload_0` | this 올림 | 객체1 |
| `getfield #7` | 객체 꺼내 `count` 올림 | 0 |
| `iload_1` | n 올림 | 0, 5 |
| `iadd` | 두 개 꺼내 더함 | 5 |
| `istore_2` | next에 저장 | (빔) |
| `aload_0` | this 올림 | 객체1 |
| `iload_2` | next 올림 | 객체1, 5 |
| `putfield #7` | 객체1.count = 5 | (빔) |
| `getstatic #13` | `total` 올림 (this 불필요) | 0 |
| `iconst_1` | 1 올림 | 0, 1 |
| `iadd` | 더함 | 1 |
| `putstatic #13` | total = 1 | (빔) |
| `return` | 프레임 제거, 호출한 곳으로 복귀 | |

- **`this`가 0번 칸인 이유:** 인스턴스 메서드는 "어느 객체의 `count`인지" 알아야 해서 호출할 때 객체 주소를 0번 칸에 몰래 넘긴다. `static` 메서드는 객체 없이 부르므로 `this`가 없고 매개변수가 0번부터 시작한다.
- **`total++`는 한 줄이 아니다:** `getstatic → iconst_1 → iadd → putstatic` 4개로 쪼개진다. 두 스레드가 `getstatic`으로 같은 0을 읽고 각자 1을 쓰면 결과는 2가 아니라 1이다. 이것이 [1. 프로세스 vs 스레드](/os/01-process-vs-thread)에서 카운터가 20000이 안 나온 이유다.

## 6. 스스로 답해보기

- [ ] 컴파일, 클래스 로딩, 스레드 시작, 메서드 호출, `new` 때 각각 무엇이 어디에 생기나?
- [ ] 인스턴스 필드와 지역 변수는 각각 어디에 있고 언제 사라지나?
- [ ] 바이트코드에 필드 이름 대신 `#7` 같은 번호가 들어가는 이유는?
- [ ] static 메서드에는 왜 `this`가 없나?
- [ ] `total++`가 스레드 안전하지 않은 이유를 바이트코드로 설명하면?

## 추가로 배울 항목

- [ ] Metaspace와 PermGen
- [ ] 클래스 로더 (위임 모델)
- [ ] GC와 힙 세대 구분
- [ ] Escape Analysis
- [ ] JIT 컴파일
- [ ] String Pool

---

<sub>JVM: Java Virtual Machine, 자바 가상 머신 · JDK: Java Development Kit, 자바 개발 도구 · javac: Java Compiler, `.java`를 `.class`로 번역 · javap: Java Class File Disassembler, `.class` 내용을 사람이 읽게 출력 · GC: Garbage Collection, 안 쓰는 힙 객체 정리 · JIT: Just-In-Time, 실행 중 자주 쓰는 바이트코드를 기계어로 번역</sub>
