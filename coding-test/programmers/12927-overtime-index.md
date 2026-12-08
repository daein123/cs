# [프로그래머스 12927] 야근 지수

```
문제: https://school.programmers.co.kr/learn/courses/30/lessons/12927
난이도: Lv. 3
유형: 힙(Heap), 우선순위 큐, 그리디
관련 개념: ../../data-structure/data-structures-overview.md
풀이 일자: 2026-12-08
결과: 성공 (PriorityQueue)

접근:
  - 야근 지수 = 남은 작업량의 제곱 합. 제곱은 큰 값일수록 크게 커지므로
    "매 시간 가장 큰 작업을 1 줄이는 것"이 항상 최선 (그리디)
  - 매번 최댓값이 바뀌므로 정렬 한 번이 아니라 최대 힙

복잡도: 시간 O(m log m + n log m), 공간 O(m)  (m = works 길이)

회고:
  - 제곱 합 최소화 = 큰 값부터 줄이는 그리디
  - 매번 최댓값이 바뀌는 문제는 정렬이 아니라 최대 힙
```

## 1. 문제 요약

- 퇴근까지 `n`시간 남았고, 1시간에 작업량 1을 처리할 수 있다.
- 야근 지수 = 남은 작업량 각각의 **제곱의 합**.
- 야근 지수의 최솟값을 반환.
- 제약: `works` 길이 1 ~ 20,000, 원소 1 ~ 50,000, `n` 1 ~ 1,000,000

### 왜 "가장 큰 값부터 1씩 줄이기"인가

제곱 함수에서 `x² − (x−1)² = 2x − 1`. 즉 **큰 값을 1 줄일수록 줄어드는 양이 크다.** 매 시간 이 감소량이 최대인 선택(= 현재 최댓값)을 고르면 된다.

```
works = [4, 3, 3], n = 4
[4,3,3] → [3,3,3] → [2,3,3] → [2,2,3] → [2,2,2]
결과: 4 + 4 + 4 = 12
```

## 2. 내 코드 (제출해서 통과한 그대로)

```java
import java.util.*;
class Solution {
    public long solution(int n, int[] works) {
		PriorityQueue<Integer> queue = new PriorityQueue<>((a, b) -> {
			return b - a;
		});
		for (int i = 0; i<works.length; i++) {
			queue.add(works[i]);
		}
		for (int i = 0; i<n; i++) {
			int maxVal = queue.poll();
            if (maxVal <= 0) return 0L;
			queue.add(maxVal - 1);
		}
        long answer = 0;
		while(!queue.isEmpty()) {
            long val = (long) Math.pow(queue.poll(), 2);
			answer += val;
		}
        return answer;
    }
}
```

### 잘한 점

- **조기 종료 `maxVal <= 0`.** 최댓값이 0이면 전부 0이라 남은 시간을 돌 필요가 없다. 이게 없으면 `sum(works) < n`일 때 0을 계속 넣고 빼면서 n번을 다 돈다 (결과는 맞지만 낭비).
- **결과를 `long`으로 누적.** 최악 20,000 × 50,000² = 5×10¹³로 `int`를 크게 넘는다.

## 3. 복잡도

m = `works` 길이(≤ 20,000), n ≤ 1,000,000

| 단계 | 시간 |
|---|---|
| 힙 만들기 (m번 `add`) | O(m log m) |
| n번 `poll` + `add` | O(n log m) |
| 합계 (`poll` m번) | O(m log m) |
| **전체** | **O((n + m) log m)**, 공간 O(m) |

log m ≈ 15이므로 최악 약 1.5×10⁷번 연산. 충분히 통과한다.

## 4. 테스트케이스

| # | works | n | 기댓값 | 확인하는 것 |
|---|---|---|---|---|
| 1 | [4, 3, 3] | 4 | 12 | 기본 예제 |
| 2 | [2, 1, 2] | 1 | 6 | 기본 예제 |
| 3 | [1, 1] | 3 | 0 | n이 작업 총량보다 큼 (조기 종료) |
| 4 | [1, 1] | 2 | 0 | n이 작업 총량과 같음 |
| 5 | [3, 3, 3] | 2 | 17 | 같은 값끼리 일부만 내림 (2² + 2² + 3²) |
| 6 | [50000] | 0 | 2,500,000,000 | 제곱이 `int` 범위 초과 (`long` 필요) |

#6은 실제 제약(n ≥ 1) 밖이지만 `long` 누적을 확인하려고 넣었다.

---

**약어 풀이**
- **O(n log m)** (Big-O 표기법): 입력 크기에 따른 실행 시간 증가 정도.
- **Lv.** (Level): 프로그래머스 난이도 단계.
