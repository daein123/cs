---
title: Java 배열과 Arrays 유틸리티
category: language
tags: [java, array, arrays]
created: 2026-12-24
updated: 2026-12-24
---

# Java 배열과 Arrays 유틸리티

> **한 줄 요약:** Java 배열은 **길이가 고정된 객체**다. 배열 자체에는 `length` 말고 쓸 만한 메서드가 없어서, 출력·복사·채우기·검색·비교는 `java.util.Arrays`의 static 메서드로 한다.

## 1. 배열의 성질

```java
int[] a = new int[3];         // [0, 0, 0]  기본값으로 채워짐
String[] s = new String[2];   // [null, null]
int[][] g = new int[2][3];    // 길이 3짜리 int[] 2개를 가리키는 배열
```

| 성질 | 내용 |
|---|---|
| 길이 | 만들 때 정하면 못 바꾼다. 늘리려면 새 배열로 복사 (`ArrayList`가 내부에서 하는 일) |
| 기본값 | 숫자 `0`, `boolean` `false`, 객체 `null` |
| 위치 | 배열은 객체라 힙에 있고, 변수에는 참조가 들어간다 |
| 2차원 | 진짜 2차원이 아니라 **배열의 배열**. 행마다 길이가 달라도 된다 |
| `length` | 메서드가 아니라 필드: `a.length` (괄호 없음) |

배열 객체에는 `toString`, `equals`가 Object 기본 구현 그대로 있어서 쓸모가 없다. 그래서 `Arrays`가 필요하다.

```java
int[] b = {1, 2}, c = {1, 2};
b.toString();          // "[I@1b6d3586"  (타입@해시)
b.equals(c);           // false  (같은 객체인지만 봄)
Arrays.toString(b);    // "[1, 2]"
Arrays.equals(b, c);   // true   (내용 비교)
```

## 2. Arrays 주요 메서드

### 2-1. 출력

| 메서드 | 용도 |
|---|---|
| `toString(a)` | 1차원 출력 |
| `deepToString(g)` | 2차원 이상 출력. 2차원에 `toString`을 쓰면 행마다 `[I@...`가 찍힌다 |

### 2-2. 복사

```java
int[] a = {1, 2, 3, 4};
Arrays.copyOf(a, 6);          // [1, 2, 3, 4, 0, 0]  길이 늘리면 기본값으로 채움
Arrays.copyOfRange(a, 1, 3);  // [2, 3]              끝 인덱스는 포함 안 함
a.clone();                    // [1, 2, 3, 4]
System.arraycopy(a, 0, dst, 1, 3);  // 이미 있는 배열 dst의 1번부터 3개 덮어쓰기
```

- 넷 다 **얕은 복사**다. `int[][]`를 `clone()`하면 바깥 배열만 새로 생기고 행(`int[]`)은 원본과 공유한다.
- 2차원 깊은 복사: `int[][] copy = Arrays.stream(g).map(int[]::clone).toArray(int[][]::new);`

### 2-3. 채우기

```java
int[] dist = new int[5];
Arrays.fill(dist, Integer.MAX_VALUE);   // 전부 같은 값
Arrays.fill(dist, 1, 3, -1);            // 1~2번만
Arrays.setAll(dist, i -> i * i);        // 인덱스로 계산: [0, 1, 4, 9, 16]
```

### 2-4. 검색: `binarySearch`

```java
int[] a = {1, 3, 5};
Arrays.binarySearch(a, 5);   // 2
Arrays.binarySearch(a, 4);   // -3  → 없으면 -(넣을 위치) - 1
```

- **정렬된 배열에서만** 맞는 답을 준다. 정렬 안 된 배열에 쓰면 예외 없이 틀린 값을 준다.
- 없을 때 `-(결과) - 1`이 "정렬을 유지하며 넣을 위치"다. 위 예에서 `-(-3) - 1 = 2`.
- 같은 값이 여러 개면 그중 **어느 것**의 인덱스가 나올지 정해져 있지 않다. 첫 위치가 필요하면 lower bound를 직접 구현한다.

### 2-5. 비교

| 메서드 | 결과 |
|---|---|
| `equals(a, b)` | 1차원 내용이 같은지 |
| `deepEquals(g1, g2)` | 2차원 이상 내용이 같은지. 2차원에 `equals`를 쓰면 행을 참조로 비교해서 false |
| `compare(a, b)` | 사전순 비교. 음수/0/양수 (`{1,2}` vs `{1,3}` → 음수) |
| `mismatch(a, b)` | 처음 달라지는 인덱스. 같으면 -1 |
| `hashCode(a)` | 내용 기반 해시. 배열 자체를 `HashMap` 키로 쓰면 참조로 비교되므로, 내용으로 비교하는 키를 직접 만들 때 쓴다 |

### 2-6. 변환

```java
int[] a = {3, 1, 2};
Arrays.stream(a).sum();                          // IntStream으로
Arrays.stream(a).boxed().toList();               // List<Integer>
List<String> view = Arrays.asList("x", "y");     // 원본 배열과 연결된 고정 길이 List
```

`Arrays.asList`의 함정(크기 변경 불가, 원본과 연결, `int[]`를 넣으면 원소 1개)은 [ArrayList 노트 3-3](./java-arraylist.md)에 정리했다.

### 2-7. 정렬

`sort`, `parallelSort` → [Arrays.sort 내부 동작](./java-arrays-sort.md)

## 3. 자주 틀리는 점

| 실수 | 결과 | 고치는 법 |
|---|---|---|
| `Arrays.fill(g, new int[m])`으로 2차원 초기화 | 모든 행이 **같은 배열 하나**를 가리킴. `g[0][0] = 9`가 모든 행에 반영 | 행마다 `Arrays.fill(g[i], 값)` |
| 배열을 `==`나 `equals`로 비교 | 내용이 같아도 false | `Arrays.equals` / `deepEquals` |
| 정렬 안 된 배열에 `binarySearch` | 틀린 값 (예외 없음) | 먼저 `Arrays.sort` |
| 2차원을 `clone()`하고 원본이 안 바뀐다고 생각 | 행을 공유해서 같이 바뀜 | 행마다 `clone()` |
| `copyOfRange(a, 1, 3)`에 3번 포함 기대 | 1~2번만 복사 | 끝 인덱스는 포함 안 함 (`sort`, `fill` 범위도 같음) |

## 4. 스스로 답해보기

- [ ] Q1. `int[]`에 `.toString()`을 호출하면 왜 `[I@...`가 나오나?
- [ ] Q2. `Arrays.equals`와 `Arrays.deepEquals`는 언제 결과가 다른가?
- [ ] Q3. `binarySearch`가 -3을 반환했다. 값을 넣을 위치는?
- [ ] Q4. `Arrays.fill(g, new int[m])`이 위험한 이유는?
- [ ] Q5. `clone()`이 얕은 복사라는 것이 2차원 배열에서 어떤 문제를 만드나?

## 추가로 배울 것

- [ ] 배열 공변성과 `ArrayStoreException`
- [ ] 제네릭 배열을 만들 수 없는 이유
- [ ] `System.arraycopy`가 빠른 이유
- [ ] lower bound / upper bound 직접 구현

## 참고

- [Arrays (Java SE 21 API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html)
- [JLS 10장: Arrays](https://docs.oracle.com/javase/specs/jls/se21/html/jls-10.html)

---

**약어 풀이**
- **API** (Application Programming Interface): 프로그램이 다른 프로그램의 기능을 쓰는 약속된 방법
- **JLS** (Java Language Specification): Java 문법과 동작을 정한 공식 명세
- **얕은 복사**(shallow copy): 바깥 껍데기만 새로 만들고 안에 든 객체는 원본과 같이 쓰는 복사
- **lower bound**: 정렬된 배열에서 찾는 값 이상이 처음 나오는 위치
