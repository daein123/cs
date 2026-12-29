---
title: Java Arrays.sort 내부 동작
category: language
tags: [java, arrays, sort, dual-pivot-quicksort, timsort]
created: 2026-12-24
updated: 2026-12-24
---

# Java Arrays.sort 내부 동작

> **한 줄 요약:** `Arrays.sort`는 배열 타입을 보고 알고리즘을 고른다. **기본형 배열**(`int[]` 등)은 Dual-Pivot Quicksort(안정성 보장 없음, 추가 메모리 적음), **객체 배열**(`Integer[]`, `String[]`, `int[][]` 등)은 TimSort(안정, 비교 횟수 최소화)다.

## 1. 왜 타입마다 알고리즘이 다른가

| | 기본형 배열 `int[]` | 객체 배열 `Integer[]`, `T[]` |
|---|---|---|
| 알고리즘 | Dual-Pivot Quicksort | TimSort |
| 안정 정렬 | X | **O** |
| 추가 메모리 | 보통 거의 없음 (덩어리 병합 때는 최대 n) | 최대 n/2 |
| 비교 함수 | 못 넘김 | 넘길 수 있음 |

- **기본형은 안정성이 의미가 없다.** 같은 `3`과 `3`은 구별할 방법이 없으니 순서가 바뀌어도 티가 안 난다. 그래서 대부분 제자리에서 끝나는 빠른 퀵 정렬을 쓴다.
- **객체는 안정성이 필요하다.** "이름순 정렬 후 나이순 정렬"처럼 여러 번 정렬하면 앞의 순서가 살아 있어야 한다. 그리고 객체 비교는 `compareTo`/`compare` 메서드 호출이라 비싸므로, 비교 횟수가 적은 TimSort를 쓴다.

## 2. 코드 한 줄씩 따라가기

JDK 21 소스 기준이다.

```java
int[] nums = {5, 3, 1, 4, 2};
Arrays.sort(nums);                                  // ①

Integer[] boxed = {5, 3, 1, 4, 2};
Arrays.sort(boxed);                                 // ②
Arrays.sort(boxed, Comparator.reverseOrder());      // ③

List<Integer> list = new ArrayList<>(List.of(5, 3, 1));
list.sort(null);                                    // ④

Arrays.parallelSort(bigIntArray);                   // ⑤
```

| 줄 | 넘어가는 곳 | 알고리즘 |
|---|---|---|
| ① | `DualPivotQuicksort.sort(a, 0, 0, a.length)` | Dual-Pivot Quicksort |
| ② | `ComparableTimSort.sort(...)` (`compareTo`로 비교) | TimSort |
| ③ | `TimSort.sort(a, ..., c, ...)` (`c.compare`로 비교) | TimSort |
| ④ | `ArrayList.sort` → `Arrays.sort(elementData, 0, size, c)` | TimSort |
| ⑤ | `DualPivotQuicksort.sort(a, 병렬도, ...)` (ForkJoinPool로 나눠 정렬) | 병렬 Dual-Pivot |

- `Arrays.sort(T[], null)`처럼 비교 함수에 `null`을 주면 ②와 같은 길로 간다.
- `Collections.sort(list)`도 결국 `list.sort(null)` → ④와 같다.

## 3. Dual-Pivot Quicksort (기본형)

### 3-1. 한 구간을 정렬할 때 고르는 순서

```mermaid
flowchart TD
  S["구간 [low, high) 정렬"] --> A{"크기 44 미만?<br/>(맨 왼쪽 구간)"}
  A -- 예 --> I["삽입 정렬"]
  A -- 아니오 --> B{"거의 정렬돼 있나?<br/>(오름차순 덩어리 확인)"}
  B -- 예 --> M["덩어리끼리 병합하고 끝"]
  B -- 아니오 --> C{"재귀가 너무 깊나?"}
  C -- 예 --> H["힙 정렬로 전환<br/>(최악 O(n²) 방지)"]
  C -- 아니오 --> P["샘플 5개 정렬 → 피벗 2개 선택<br/>3구간으로 나누고 재귀"]
```

- 맨 왼쪽이 아닌 작은 구간(65 미만)은 삽입 정렬을 변형한 mixed insertion sort를 쓴다.
- `byte[]`는 64개 초과, `char[]`/`short[]`는 1750개 초과면 **계수 정렬**을 쓴다. 값 종류가 256개, 65536개뿐이라 세는 게 더 빠르다.

### 3-2. 피벗 2개로 3구간 나누기

```
 [ < p1 ] [ p1 <= x <= p2 ] [ > p2 ]
```

- 퀵 정렬은 피벗 1개로 2구간, 이건 피벗 2개로 3구간이다. 한 번 훑을 때 더 잘게 나눠서 배열을 읽는 횟수가 줄고 CPU 캐시에 유리하다.
- 피벗은 구간에서 일정 간격으로 뽑은 원소 5개를 정렬한 뒤 1번째와 5번째를 쓴다. 5개가 모두 다르지 않으면 피벗 1개로 나눈다.

### 3-3. `float[]`, `double[]`의 특별 처리

정렬 전에 `NaN`을 맨 뒤로 빼고, `-0.0`을 따로 세어 둔다. 정렬 후 `0.0` 자리에 `-0.0`을 되돌려 놓는다.

```java
double[] f = {Double.NaN, 1.0, -0.0, 0.0, -1};
Arrays.sort(f);   // [-1.0, -0.0, 0.0, 1.0, NaN]
```

`<` 비교로는 `-0.0 == 0.0`이고 `NaN`은 무엇과도 비교가 안 되기 때문이다.

## 4. TimSort (객체)

실제 데이터는 이미 정렬된 덩어리(run)가 많다는 점을 이용한 병합 정렬이다.

1. **원소 32개 미만**: 병합 없이 이진 삽입 정렬만 한다.
2. **run 찾기**: 앞에서부터 오름차순(또는 내림차순) 덩어리를 찾는다. 내림차순이면 뒤집는다.
3. **run 늘리기**: run이 최소 길이(16~32)보다 짧으면 이진 삽입 정렬로 채운다.
4. **병합**: run을 스택에 쌓고, 길이 규칙이 깨지면 이웃끼리 병합한다.
5. **갤로핑**: 병합 중 한쪽에서 7번 연속 이기면 한 칸씩 비교하지 않고 건너뛰며 찾는다.

| 입력 | 시간 |
|---|---|
| 이미 정렬됨 | O(n) (run 1개) |
| 평균, 최악 | O(n log n) |

### 안정 정렬 확인

```java
String[][] s = {{"b","1"}, {"a","2"}, {"b","0"}, {"a","1"}};
Arrays.sort(s, Comparator.comparing(r -> r[0]));   // 0번 열로만 정렬
// [[a, 2], [a, 1], [b, 1], [b, 0]]  ← 같은 "a"끼리, "b"끼리 원래 순서 유지
```

## 5. 자주 틀리는 점

| 실수 | 결과 | 고치는 법 |
|---|---|---|
| `int[]`를 내림차순으로 정렬하려고 비교 함수 전달 | 컴파일 에러 | 오름차순 정렬 후 뒤에서부터 읽기, 또는 `Integer[]` 사용 |
| `int[]`로 충분한데 `Integer[]`로 정렬 | 박싱 비용 + TimSort라 더 느림 | 비교 함수가 필요 없으면 `int[]` |
| 정렬 범위 `sort(a, from, to)`에서 `to`를 포함한다고 생각 | 마지막 원소가 빠짐 | `to`는 **포함 안 함** |
| 비교 함수가 모순됨 | `Comparison method violates its general contract!` | [Comparator 노트](./java-comparator.md) 3장 |

### 코테 주의: Java 13 이하의 최악 O(n²)

- JDK 7~13의 Dual-Pivot Quicksort에는 힙 정렬 전환이 없어서, 일부러 만든 입력에서 O(n²)이 될 수 있다. 힙 정렬 전환은 JDK 14에서 들어갔다.
- 채점 서버가 Java 11이고 상대가 입력을 조작할 수 있는 대회(해킹 있는 대회)라면 `int[]`를 섞은 뒤 정렬하거나 `Integer[]`로 정렬한다. 일반 코테 문제에서는 거의 문제 되지 않는다.

## 6. 스스로 답해보기

- [ ] Q1. `int[]`와 `Integer[]`의 `Arrays.sort`는 각각 어떤 알고리즘인가?
- [ ] Q2. 기본형 배열 정렬은 안정 정렬이 아니어도 되는 이유는?
- [ ] Q3. 객체 정렬에 퀵 정렬 대신 TimSort를 쓰는 이유 2가지는?
- [ ] Q4. `ArrayList.sort`는 내부에서 무엇을 호출하나?
- [ ] Q5. Dual-Pivot Quicksort가 힙 정렬로 바꾸는 때는 언제이고 왜인가?
- [ ] Q6. 이미 정렬된 객체 배열을 TimSort로 정렬하면 시간 복잡도는?

## 추가로 배울 것

- [ ] `parallelSort`가 빨라지는 배열 크기
- [ ] JDK 22+ x86 SIMD 정렬 인트린식
- [ ] TimSort의 run 스택 불변식과 2015년 버그
- [ ] `Collections.sort`와 `List.sort`의 관계
- [ ] 계수 정렬, 힙 정렬

## 참고

- [Arrays (Java SE 21 API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html)
- [OpenJDK 21 `DualPivotQuicksort.java`](https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/DualPivotQuicksort.java)
- [OpenJDK 21 `TimSort.java`](https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/TimSort.java)

---

**약어 풀이**
- **JDK** (Java Development Kit): Java 컴파일러와 표준 라이브러리 묶음
- **JVM** (Java Virtual Machine): Java 바이트코드를 실행하는 가상 머신
- **API** (Application Programming Interface): 프로그램이 다른 프로그램의 기능을 쓰는 약속된 방법
- **CPU** (Central Processing Unit): 명령을 실행하는 중앙 처리 장치
- **SIMD** (Single Instruction, Multiple Data): 명령 하나로 여러 값을 한꺼번에 계산하는 CPU 기능
- **NaN** (Not a Number): 0.0/0.0처럼 숫자로 정의되지 않는 실수 값
- **run**: TimSort에서 이미 정렬된 채로 이어지는 원소 덩어리
- **안정 정렬**(stable sort): 값이 같은 원소의 원래 순서를 유지하는 정렬
- **인트린식**(intrinsic): JVM이 특정 메서드를 CPU 전용 명령으로 바꿔 실행하는 최적화
