---
title: Java ArrayDeque (큐 · 스택 · 덱)
category: language
tags: [java, collections, deque, queue, stack]
created: 2026-12-23
updated: 2026-12-23
---

# Java ArrayDeque (큐 · 스택 · 덱)

> **한 줄 요약:** `ArrayDeque`는 양쪽 끝에서 넣고 빼는 배열 기반 덱이다. 큐로도 스택으로도 쓸 수 있고, 둘 다 `LinkedList`나 `Stack`보다 낫다. 단, 한 덱에서 큐 메서드와 스택 메서드를 섞으면 안 된다.

## 1. 왜 필요한가

| 기존 선택 | 문제 | ArrayDeque |
|---|---|---|
| 큐로 `LinkedList` | 원소마다 노드 객체를 만든다 | 배열에 바로 저장해서 보통 더 빠르고 메모리도 덜 쓴다 |
| 스택으로 `Stack` | 메서드마다 동기화가 걸리는 오래된 클래스 | 동기화 없음. Java 공식 문서도 `Deque`를 권한다 |

## 2. 핵심 동작 원리

### 2-1. 용도별 메서드

| 용도 | 넣기 | 꺼내기 | 보기만 |
|---|---|---|---|
| **큐** (먼저 넣은 것부터) | `offer(x)` 뒤에 | `poll()` 앞에서 | `peek()` 앞 |
| **스택** (나중 넣은 것부터) | `push(x)` 앞에 | `pop()` 앞에서 | `peek()` 앞 |
| **덱: 앞쪽** | `offerFirst(x)` | `pollFirst()` | `peekFirst()` |
| **덱: 뒤쪽** | `offerLast(x)` | `pollLast()` | `peekLast()` |

공통: `size()`, `isEmpty()`, `clear()`, `contains(x)`(전체를 훑어서 O(n))

```java
Deque<Integer> q = new ArrayDeque<>();
q.offer(1); q.offer(2);
q.poll();    // 1

Deque<Integer> st = new ArrayDeque<>();
st.push(1); st.push(2);
st.pop();    // 2
```

### 2-2. 순서 유지와 양쪽 끝 보기

큐로 쓰면 넣은 순서를 그대로 유지한다. 양쪽 끝을 모두 보려면 `Queue`가 아니라 `Deque`로 선언해야 한다. `Queue` 타입에는 맨 뒤를 보는 메서드가 없다.

```java
Deque<int[]> dq = new ArrayDeque<>();
dq.offer(new int[]{1, 10});   // 먼저
dq.offer(new int[]{2, 20});
dq.offer(new int[]{3, 30});   // 나중

dq.peekFirst();  // {1, 10}  가장 먼저 넣은 것 (제거 안 함)
dq.peekLast();   // {3, 30}  가장 나중에 넣은 것 (제거 안 함)
dq.poll();       // {1, 10}  먼저 넣은 것부터 꺼냄
```

### 2-3. 큐에 `int[]`를 넣을 때

배열의 길이는 큐에 넣을 때가 아니라 **`new`로 배열을 만들 때** 정해진다. `int[]`는 "int 배열"이라는 타입일 뿐 길이 정보가 없다.

```java
Deque<int[]> queue = new ArrayDeque<>();  // 배열은 아직 없음

queue.offer(new int[]{1, 2});      // 여기서 길이 2 배열 생성
queue.offer(new int[]{1, 2, 3});   // 길이가 달라도 들어감

int[] arr = new int[5];            // 길이는 여기서 5로 결정
queue.offer(arr);                  // 큐는 배열의 참조만 저장
```

- 길이가 섞여도 컴파일러가 못 잡는다. 길이 2 배열을 꺼내 `cur[2]`를 읽으면 실행 중에 `ArrayIndexOutOfBoundsException`이 난다.
- 큐는 참조만 저장하므로 배열 하나를 재사용하면 안 된다. 넣은 뒤 `arr[0]`을 바꾸면 큐 안의 값도 바뀐다. 넣을 때마다 `new int[]{...}`로 만든다.

## 3. 자주 틀리는 점

| 실수 | 결과 | 고치는 법 |
|---|---|---|
| 비어 있을 때 `pop()`, `remove()`, `getFirst()` | `NoSuchElementException` | `poll`, `peek`(비면 `null`)을 쓰거나 `isEmpty()` 먼저 확인 |
| 비어 있을 때 `int x = q.poll()` | `null`을 `int`로 바꾸다 `NullPointerException` | `isEmpty()` 먼저 확인 |
| 한 덱에서 `offer`와 `push`를 섞음 | `offer`는 뒤, `push`는 앞에 넣어 순서가 꼬인다 | 큐면 `offer`/`poll`, 스택이면 `push`/`pop`만 |
| `dq.offer(null)` | `NullPointerException` | `null` 저장 불가. 빈 값은 다른 표시로 |
| `dq.get(i)` | 메서드가 없어 컴파일 에러 | 순번이 필요하면 `new int[]{순번, 값}`처럼 같이 넣기 |

## 4. 스스로 답해보기

- [ ] Q1. 큐로 쓸 때 `LinkedList`보다 `ArrayDeque`가 나은 이유는?
- [ ] Q2. 스택이 필요할 때 `Stack` 클래스를 쓰지 않는 이유는?
- [ ] Q3. 맨 뒤 원소를 보려면 변수 타입을 무엇으로 선언해야 하나?
- [ ] Q4. `poll()`과 `remove()`는 비어 있을 때 어떻게 다른가?
- [ ] Q5. 같은 `int[]` 하나를 값만 바꿔 여러 번 넣으면 어떻게 되나?

## 추가로 배울 것

- [ ] `ArrayDeque` 내부 원형 배열과 크기 확장
- [ ] `PriorityQueue` (힙)
- [ ] 멀티스레드용 큐 (`ConcurrentLinkedQueue`, `BlockingQueue`)

## 참고

- [ArrayDeque (Java SE 21 API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html)
- [Deque (Java SE 21 API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Deque.html)

---

**약어 풀이**
- **O(n)**: 실행 시간이 원소 개수에 비례
- **API** (Application Programming Interface): 프로그램이 다른 프로그램의 기능을 쓰는 약속된 방법
