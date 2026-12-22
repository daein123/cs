# [프로그래머스 42883] 큰 수 만들기

```
문제: https://school.programmers.co.kr/learn/courses/30/lessons/42883
난이도: Lv. 2
유형: 그리디, 문자열
풀이 일자: 2026-12-22
결과: 성공 (구간 안에서 최댓값 고르기)

접근:
  - 결과 길이는 number.length - k로 정해져 있다
  - 앞자리가 클수록 큰 수이므로, 한 자리씩 "지금 고를 수 있는 범위"에서 가장 큰 숫자를 고른다
  - 고를 수 있는 범위: 이 숫자를 골라도 뒤에 남은 숫자로 나머지 자리를 채울 수 있는 곳까지
  - 고른 숫자 다음 칸부터 다시 같은 방식으로 찾는다

복잡도: 시간 최악 O(n·k), 공간 O(n)  (n = number 길이)
```

## 1. 문제 요약

- 숫자 문자열 `number`에서 `k`개를 지워 만들 수 있는 가장 큰 수를 문자열로 반환.
- 남은 숫자의 순서는 바꿀 수 없다.
- 제약: `number` 길이 2 ~ 1,000,000, `k`는 1 이상 `number` 길이 미만

```
number = "1924", k = 2  → 결과 길이 2
1번째 자리: "192"에서 고름 (뒤에 1칸은 남겨야 함) → 9 (index 1)
2번째 자리: "24"에서 고름                       → 4
결과: "94"
```

## 2. 내 코드 (제출해서 통과한 그대로)

```java
class Solution {
    public String solution(String number, int k) {
        StringBuilder answer = new StringBuilder();
		int numLen = number.length();
		int targetLen = numLen - k;
		
		int findIndex = 0;
		while(answer.length() < targetLen) {
			// findIndex부터 시작하여 answer + 남은 문자열 길이 >= k 것 중에 제일 큰거 찾기
			int max = 0;
			int targetIndex = findIndex;
			for(int i = findIndex; i<number.length(); i++) {
				int leftLen = numLen - (i);
				if (targetLen > leftLen + answer.length()) break;
				
				int val = number.charAt(i) - '0';
				if(max < val) { max = val; targetIndex = i;}
			}
			answer.append(max);
			findIndex = targetIndex + 1;
		}
		
        return answer.toString();
    }
}
```

정답은 맞다(길이 2 ~ 11 무작위 입력 20만 개를 스택 풀이와 비교해 모두 일치). 아쉬운 점은 두 가지다.

- **같은 숫자가 이어지면 느려진다.** 자리 하나를 고를 때마다 최대 `k + 1`칸을 다시 훑는다. 같은 숫자가 반복되면 고른 위치가 범위 맨 앞이라 다음 범위와 거의 다 겹쳐서, 같은 칸을 계속 다시 본다. `"1"`을 반복한 입력, `k = n/2`로 재 보면 n = 50,000에서 약 0.5초, 100,000에서 약 1.7초로 n²에 비례해 늘었다. 제약 최대(100만)에서는 계산상 수 분이 걸리므로, 통과한 것은 테스트에 이런 입력이 없어서다.
- **주석과 코드 조건이 다르다.** 주석은 "남은 길이 >= k"지만 실제 조건은 `answer.length() + 남은 길이 >= targetLen`(= n - k)이다.

## 3. 개선 가능성

- [ ] 스택(앞자리보다 큰 숫자가 오면 앞자리를 지우기)으로 O(n)에 풀어보기

## 4. 테스트케이스

| # | number | k | 기댓값 | 확인하는 것 |
|---|---|---|---|---|
| 1 | "1924" | 2 | "94" | 기본 예제 |
| 2 | "1231234" | 3 | "3234" | 기본 예제 |
| 3 | "4177252841" | 4 | "775841" | 기본 예제 |
| 4 | "99" | 1 | "9" | 같은 숫자만 있을 때 |
| 5 | "1111…1" (10만 자) | 50,000 | "1…1" (5만 자) | 같은 숫자 반복 시 시간 |

## 추가로 배울 항목

- [ ] 단조 스택 (Monotonic Stack)

---

**약어 풀이**
- **O(n·k)** (Big-O 표기법): 입력 크기에 따른 실행 시간 증가 정도. 여기서는 길이 n과 지울 개수 k의 곱에 비례.
- **Lv.** (Level): 프로그래머스 난이도 단계.
