# [프로그래머스 42579] 베스트앨범

```
문제: https://school.programmers.co.kr/learn/courses/30/lessons/42579
난이도: Lv. 3
유형: 해시, 정렬
관련 개념: ../../language/java-map.md
풀이 일자: 2026-12-22
결과: 성공 (HashMap + PriorityQueue)

접근:
  - 한 번 순회하며 장르별 재생 수 합과 장르별 곡 목록을 함께 모은다
  - 장르는 재생 수 합 내림차순으로 줄 세운다
  - 장르마다 곡을 (재생 수 내림차순, 같으면 고유 번호 오름차순)으로 세워 앞에서 최대 2곡 뽑는다

복잡도: 시간 O(n log n), 공간 O(n)  (n = 곡 수)

회고:
  - 전부 넣고 전부 꺼내기만 하면 큐가 아니라 정렬이다
  - putIfAbsent의 인자는 키가 있어도 매번 먼저 만들어진다
```

## 1. 문제 요약

- 곡마다 장르 `genres[i]`, 재생 수 `plays[i]`. 고유 번호는 인덱스 `i`.
- 장르별로 최대 2곡씩 뽑아 앨범을 만든다. 순서 규칙은 셋.
  1. 재생 수 합이 많은 장르 먼저
  2. 장르 안에서는 재생 수가 많은 곡 먼저
  3. 재생 수가 같으면 고유 번호가 낮은 곡 먼저
- 장르에 곡이 1개면 1곡만 넣는다.
- 제약: 곡 수 1 ~ 10,000, 장르 수 100 미만, 장르별 재생 수 합은 모두 다름.

```
genres = [classic, pop, classic, classic, pop]
plays  = [  500,   600,   150,     800,  2500]

pop     합 3100  →  4(2500), 1(600)
classic 합 1450  →  3(800),  0(500)   (2(150)은 탈락)
답: [4, 1, 3, 0]
```

## 2. 내 코드 (제출해서 통과한 그대로)

```java
import java.util.*;
class Solution {
    public int[] solution(String[] genres, int[] plays) {
		// 장르별 재생 수 합
		Map<String, Integer> sum_genres_map = new HashMap<>();
		
		// 장르별 인덱스 + 인덱스의 값 가지고 우선순위 처리해서 갖기
		Map<String, PriorityQueue<Integer>> priorIndex_genres_map = new HashMap<>();
		
		for(int i = 0; i<genres.length; i++) {
			String genre = genres[i];
			int play = plays[i];
			sum_genres_map.put(genre, sum_genres_map.getOrDefault(genre, 0) + play);
			
			priorIndex_genres_map.putIfAbsent(genre, new PriorityQueue<>((a, b) -> {
				if (plays[b] != plays[a]) return plays[b] - plays[a];
				return a - b;
			}));
			priorIndex_genres_map.get(genre).add(i);
		}
		
		
		// 장르별 재생 수 합 가지고 장르 우선순위 가질 큐
		PriorityQueue<String> prior_genres_queue = new PriorityQueue<>((a, b) -> {
			return sum_genres_map.get(b).compareTo(sum_genres_map.get(a));
		});
		for(String genre : sum_genres_map.keySet()) {
			prior_genres_queue.add(genre);
		}
		
		ArrayList<Integer> list = new ArrayList<>();
		while(!prior_genres_queue.isEmpty()) {
			String genre = prior_genres_queue.poll();
			PriorityQueue<Integer> q = priorIndex_genres_map.get(genre);
			for(int i = 0; i<2; i++) {
				if (q.isEmpty()) break;
				list.add(q.poll());
			}
		}
		return list.stream().mapToInt(i -> i).toArray();
    }
}
```

세 가지 정렬 규칙을 비교자 두 개에 정확히 담았고, 곡이 1개인 장르도 `isEmpty` 검사로 처리된다. 아쉬운 점은 아래와 같다.

- **`putIfAbsent`가 큐를 곡 수만큼 만든다.** 자바는 메서드 인자를 먼저 계산하므로, 장르가 이미 있어도 `new PriorityQueue<>(...)`가 매번 생성되고 버려진다. `computeIfAbsent`는 키가 없을 때만 만들고 값을 돌려줘서 뒤의 `get`도 필요 없다.
- **장르 순서에 우선순위 큐는 과하다.** 넣기가 다 끝난 뒤 꺼내기만 하므로 정렬과 같다. 큐는 넣고 빼기가 섞일 때 이점이 있다.
- **뺄셈 비교.** `plays[b] - plays[a]`는 이 문제 범위(최대 10,000)에선 안전하지만, 값이 크거나 음수가 섞이면 오버플로로 순서가 뒤집힌다. `Integer.compare`를 습관으로.
- **변수명.** `priorIndex_genres_map`처럼 camelCase와 snake_case가 섞였다.

## 3. 개선 가능성

- [ ] `putIfAbsent` → `computeIfAbsent`로 바꿔보기
- [ ] 재생 수 합은 `merge(genre, play, Integer::sum)`으로 써보기
- [ ] 장르 순서를 `List.sort`로 정렬해서 풀어보기
- [ ] 비교자를 `Integer.compare`로 바꾸기
- [ ] 변수명 camelCase로 통일 (예: `sumByGenre`, `songsByGenre`)

## 4. 테스트케이스

| # | genres | plays | 기댓값 | 확인하는 것 |
|---|---|---|---|---|
| 1 | [classic, pop, classic, classic, pop] | [500, 600, 150, 800, 2500] | [4, 1, 3, 0] | 기본 예제, 3곡 장르에서 1곡 탈락 |
| 2 | [jazz, rock, rock] | [900, 300, 400] | [0, 2, 1] | 곡이 1개인 장르는 1곡만 |
| 3 | [a, a, a] | [100, 100, 100] | [0, 1] | 재생 수가 같으면 번호 낮은 곡 먼저 |
| 4 | [a] | [5] | [0] | 곡 1개 |

## 추가로 배울 항목

- [ ] `putIfAbsent` vs `computeIfAbsent` vs `merge`
- [ ] `Comparator.comparing` 체이닝

---

**약어 풀이**
- **O(n log n)** (Big-O 표기법): 입력 크기에 따른 실행 시간 증가 정도.
- **Lv.** (Level): 프로그래머스 난이도 단계.
