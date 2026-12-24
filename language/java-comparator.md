---
title: Java Comparator (정렬 비교 함수)
category: language
tags: [java, comparator, sort, priorityqueue]
created: 2026-12-23
updated: 2026-12-23
---

# Java Comparator (정렬 비교 함수)

> **한 줄 요약:** `compare(a, b)`는 둘 중 **누가 앞인지만** 알려준다. 음수면 a가 앞, 양수면 a가 뒤. `(a, b)` 순서 그대로 비교하면 오름차순, `(b, a)`로 뒤집으면 내림차순이다.

## 1. 왜 필요한가

- `Arrays.sort`, `List.sort`, `PriorityQueue`는 기본으로 **자연 순서**(숫자 오름차순, 문자열 사전순)를 쓴다.
- 내림차순, 2차원 배열의 특정 열 기준, 여러 기준 정렬처럼 다른 순서가 필요하면 `Comparator`를 넘긴다.

## 2. 핵심 동작 원리

### 2-1. 반환값의 의미

| 반환값 | 의미 |
|---|---|
| 음수 | a가 앞 |
| 0 | 순서가 같음 (`List.sort`와 객체 배열 정렬은 원래 순서 유지) |
| 양수 | a가 뒤 |

- 비교 함수는 순서만 알려주고, 실제로 어떻게 옮길지는 정렬 알고리즘이 정한다.
- `a`가 배열에서 앞에 있던 원소라는 보장은 없다. 그래서 "양수면 자리를 바꾼다"보다 "양수면 a가 뒤"가 정확하다.

### 2-2. 오름차순과 내림차순

```java
Integer[] arr = {3, 1, 2};

Arrays.sort(arr, (a, b) -> Integer.compare(a, b));  // 1, 2, 3 (오름차순)
Arrays.sort(arr, (a, b) -> Integer.compare(b, a));  // 3, 2, 1 (내림차순)
```

| 코드 | 양수가 나오는 경우 | 결과 |
|---|---|---|
| `Integer.compare(a, b)` | b가 더 작을 때 → b가 앞 | 작은 게 앞 (오름차순) |
| `Integer.compare(b, a)` | b가 더 클 때 → b가 앞 | 큰 게 앞 (내림차순) |

외우는 법: **`(a, b)` 그대로면 오름차순, `(b, a)`면 내림차순.**

### 2-3. 여러 기준으로 정렬

0번 값 오름차순, 같으면 1번 값 오름차순:

```java
Arrays.sort(arr, (a, b) -> {
    if (a[0] != b[0]) return Integer.compare(a[0], b[0]);
    return Integer.compare(a[1], b[1]);   // 같은 인덱스끼리 비교
});
```

`Comparator` 조합으로 쓰면 `a`, `b`를 번갈아 쓰지 않아서 인덱스를 잘못 짝지을 일이 없다.

```java
Arrays.sort(arr, Comparator.<int[]>comparingInt(x -> x[0])
                           .thenComparingInt(x -> x[1]));
```

- 1번만 내림차순으로 하려면 람다 방식에서 `Integer.compare(b[1], a[1])`로 뒤집는 게 간단하다.
- `<int[]>`는 타입 힌트다. 뒤에 `.then...`을 이어 붙이면 `x`의 타입을 추론하지 못해 컴파일 에러가 나므로 적어 준다.

### 2-4. PriorityQueue도 규칙이 같다

```java
PriorityQueue<Integer> pq = new PriorityQueue<>((a, b) -> Integer.compare(b, a));
// 큰 값이 먼저 poll (최대 힙)
```

음수가 나온 쪽, 즉 "앞"으로 판정된 쪽이 먼저 `poll`된다.

## 3. 자주 틀리는 점

| 실수 | 결과 | 고치는 법 |
|---|---|---|
| `return a - b;` | 큰 양수와 음수를 빼면 오버플로로 부호가 뒤집힌다 | `Integer.compare(a, b)` |
| `int[] arr`에 비교 함수 전달 | 컴파일 에러 (`int`는 기본형) | `Integer[]`나 `List<Integer>` 사용. `int[][]`는 원소가 `int[]` 객체라 가능 |
| 다중 기준에서 `Integer.compare(a[1], b[0])` | 순서가 모순되어 결과가 틀림 | 같은 인덱스끼리 비교 |

### 인덱스를 잘못 짝지었을 때 생기는 일

`Integer.compare(a[1], b[0])`로 `{1, 5}`와 `{1, 3}`을 비교하면:

- `compare({1,5}, {1,3})` → 5와 1 비교 → 양수 → `{1,5}`가 뒤
- `compare({1,3}, {1,5})` → 3과 1 비교 → 양수 → `{1,3}`이 뒤

서로 자기가 뒤라고 하니 순서가 모순된다. 결과가 틀리거나, 원소가 많으면 아래 예외가 날 수 있다.

```
IllegalArgumentException: Comparison method violates its general contract!
```

작은 테스트는 우연히 통과할 수 있어서 찾기 어려운 버그다.

## 4. 스스로 답해보기

- [ ] Q1. `compare(a, b)`가 양수를 반환하면 a와 b 중 누가 앞인가?
- [ ] Q2. `Integer.compare(b, a)`는 오름차순인가 내림차순인가?
- [ ] Q3. `a - b` 대신 `Integer.compare`를 쓰는 이유는?
- [ ] Q4. `int[]`는 비교 함수로 정렬할 수 없는데 `int[][]`는 되는 이유는?
- [ ] Q5. 비교 함수가 모순되면 어떤 문제가 생기나?

## 추가로 배울 것

- [ ] `Comparable` vs `Comparator`
- [ ] `Comparator.reverseOrder()`, `reversed()`
- [x] 안정 정렬과 `Arrays.sort`의 알고리즘 (Dual-Pivot Quicksort, TimSort) → [Arrays.sort 내부 동작](./java-arrays-sort.md)
- [ ] 비교 함수의 일반 계약 (반사성, 대칭성, 추이성)

## 참고

- [Comparator (Java SE 21 API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Comparator.html)
- [Arrays.sort (Java SE 21 API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html)

---

**약어 풀이**
- **API** (Application Programming Interface): 프로그램이 다른 프로그램의 기능을 쓰는 약속된 방법
