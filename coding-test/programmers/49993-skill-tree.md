# [프로그래머스 49993] 스킬트리

```
문제: https://school.programmers.co.kr/learn/courses/30/lessons/49993
난이도: Lv. 2
유형: 문자열, 해시
풀이 일자: 2026-12-16
결과: 성공

접근:
  - 선행 스킬 순서를 Map<문자, 순번>으로 저장
  - 스킬트리를 앞에서부터 보며 선행 스킬에 없는 문자는 건너뜀
  - 선행 스킬이 나오면 그 순번이 "다음에 나와야 할 순번(idx)"과 같아야 함. 다르면 불가능

복잡도: 시간 O(s + Σt), 공간 O(s)  (s = skill 길이, Σt = 스킬트리 길이 합)
```

## 1. 문제 요약

- `skill`: 선행 스킬 순서 (예: `"CBD"` → C를 배워야 B, B를 배워야 D)
- `skill_trees`: 유저들이 만든 스킬트리 목록
- 선행 순서를 지키는 스킬트리 개수를 반환.
- 선행 스킬에 없는 스킬은 아무 때나 배워도 된다. 선행 스킬을 끝까지 다 배울 필요도 없다.
- 제약: 스킬은 알파벳 대문자, 중복 없음. `skill` 1 ~ 26, `skill_trees` 1 ~ 20개, 각 2 ~ 26

### 핵심: "선행 스킬만 남기면 skill의 앞부분이어야 한다"

```
skill = "CBD"
BACDE → 선행 스킬만: B C D → 첫 글자부터 C여야 하는데 B (불가능)
CBADF → 선행 스킬만: C B D → "CBD"의 앞부분 (가능)
AECB  → 선행 스킬만: C B   → "CBD"의 앞부분 (가능)
BDA   → 선행 스킬만: B D   → 불가능
답: 2
```

내 코드의 `idx`가 "지금까지 맞춘 앞부분 길이"다.

## 2. 내 코드

```java
import java.util.*;
class Solution {
    public int solution(String skill, String[] skill_trees) {
		Map<Character, Integer> set = new HashMap<>();
		for(int i = 0; i<skill.length(); i++) {
			set.put(skill.charAt(i), i);
		}
		int cnt = 0;
		for (int k = 0; k<skill_trees.length; k++) {
			String skill_tree = skill_trees[k];
			int idx = 0;
			boolean flag = true;
			for (int j = 0; j<skill_tree.length(); j++) {
				char ch = skill_tree.charAt(j);
				if (set.get(ch) == null) continue;
				if (set.get(ch) != idx) { flag = false; break; }
				idx++;
			}
			if (flag) cnt++;
		}
        return cnt;
    }
}
```

정답은 맞다. 아쉬운 점:

- **변수명 `set`인데 실제로는 `Map`.** `order` 같은 이름이 읽기 쉽다.
- **`set.get(ch)`를 두 번 호출.** 한 번 꺼내서 `Integer pos`에 담으면 된다.
- **`set.get(ch) != idx`는 `idx`가 `int`라서 안전하다.** `Integer`가 언박싱되어 값 비교가 된다. 양쪽이 모두 `Integer`였다면 참조 비교가 되어 128 이상에서 틀린다.

## 3. 개선 가능성

- [ ] Map 없이 `skill.indexOf(ch)`로 풀어보기
- [ ] 선행 스킬 외 문자를 지운 문자열이 `skill.startsWith(...)`인지로 풀어보기

## 4. 테스트케이스

| # | skill | skill_trees | 기댓값 | 확인하는 것 |
|---|---|---|---|---|
| 1 | "CBD" | ["BACDE","CBADF","AECB","BDA"] | 2 | 기본 예제 |
| 2 | "CBD" | ["AEF","C","CD"] | 2 | 선행 스킬이 하나도 없는 경우, 중간에 빠진 경우(CD) |
| 3 | "CBD" | ["CBD","D"] | 1 | 전부 배운 경우, 첫 스킬 건너뜀 |

## 추가로 배울 항목

- [ ] Integer 캐시(-128 ~ 127)와 `==` 비교

---

**약어 풀이**
- **O(n)** (Big-O 표기법): 입력 크기에 따른 실행 시간 증가 정도.
- **Lv.** (Level): 프로그래머스 난이도 단계.
