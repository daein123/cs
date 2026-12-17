# [프로그래머스 131128] 숫자 짝꿍

```
문제: https://school.programmers.co.kr/learn/courses/30/lessons/131128
난이도: Lv. 1
유형: 해시, 카운팅, 문자열
풀이 일자: 2026-12-17
결과: 성공 (HashMap + PriorityQueue)

접근:
  - X의 숫자별 개수를 센다
  - Y를 돌면서 X에 남은 같은 숫자가 있으면 짝으로 쓰고 개수를 1 줄인다
  - 짝이 된 숫자를 큰 순서로 이어 붙이면 가장 큰 수
  - 짝이 없으면 "-1", 가장 큰 짝이 0이면(= 전부 0) "0"

복잡도: 시간 O(n log n), 공간 O(n)  (n = 짝의 개수, 최대 3,000,000)
```

## 1. 문제 요약

- `X`, `Y`에 **공통으로 들어 있는 숫자**(0 ~ 9)를 골라 만들 수 있는 가장 큰 정수를 문자열로 반환.
- 같은 숫자는 두 쪽에 있는 개수 중 **작은 쪽만큼** 쓸 수 있다.
- 짝이 없으면 `"-1"`, 짝이 0뿐이면 `"0"` (`"00"`이 아님).
- 제약: `X`, `Y` 길이 3 ~ 3,000,000, 0으로 시작하지 않음

```
X = "5525", Y = "1255"
X 개수: 5→3, 2→1     Y 개수: 1→1, 2→1, 5→2
짝: 5 → min(3, 2) = 2개, 2 → min(1, 1) = 1개
큰 순서로: "552"
```

## 2. 내 코드 (제출해서 통과한 그대로)

```java
import java.util.*;
class Solution {
    public String solution(String X, String Y) {
		PriorityQueue<Integer> queue = new PriorityQueue<>(Collections.reverseOrder());
		Map<Character, Integer> map = new HashMap<>();
		for (int i = 0; i<X.length(); i++) {
			char num = X.charAt(i);
			map.put(num, map.getOrDefault(num, 0) + 1);
		}
		for (int i = 0; i<Y.length(); i++) {
			char num = Y.charAt(i);
			if(map.get(num) != null && map.get(num) > 0) {
				map.put(num, map.getOrDefault(num, 0) - 1);
				queue.add(num - '0');
			}
		}
		if (queue.size() == 0) return "-1";
		if (queue.peek() == 0) return "0";
		
		StringBuilder sb = new StringBuilder("");
		while(!queue.isEmpty()) {
			sb.append(String.valueOf(queue.poll()));
		}
        return sb.toString();
    }
}
```

정답은 맞고, `"0"` 처리(가장 큰 짝이 0이면 전부 0)도 깔끔하다. 아쉬운 점은 하나다.

- **값의 종류가 10개뿐인데 힙에 최대 300만 개를 넣는다.** 숫자는 0 ~ 9라서 "어떤 숫자가 몇 개"만 알면 9부터 0까지 그 개수만큼 붙이면 끝난다. 힙은 원소마다 `Integer` 박싱 + `add`/`poll` O(log n)이라 최대 입력에서 수백 ms가 든다. `HashMap<Character, Integer>`도 키가 10개뿐이라 배열 한 칸이면 된다.

## 3. 개선 가능성

- [ ] `int[10]` 카운팅 배열 사용하여 O(n)에 풀어보기

## 4. 테스트케이스

| # | X | Y | 기댓값 | 확인하는 것 |
|---|---|---|---|---|
| 1 | "100" | "2345" | "-1" | 짝 없음 |
| 2 | "100" | "203045" | "0" | 짝이 0뿐 |
| 3 | "100" | "123450" | "10" | 기본 예제 |
| 4 | "12321" | "42531" | "321" | 기본 예제 |
| 5 | "5525" | "1255" | "552" | 개수가 다를 때 작은 쪽만큼 |
| 6 | "000" | "00" | "0" | 0이 여러 개여도 "00"이 아님 |

## 추가로 배울 항목

- [ ] `Character` / `Integer` 캐시 범위와 오토박싱 비용

---

**약어 풀이**
- **O(n log n)** (Big-O 표기법): 입력 크기에 따른 실행 시간 증가 정도.
- **Lv.** (Level): 프로그래머스 난이도 단계.
