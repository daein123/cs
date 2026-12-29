# CS Study

개발자 역량을 위한 CS 개념 정리 저장소. **한 파일 = 한 개념**, 분야별 폴더로 관리합니다.

사이트로 보기: https://daein123.github.io/cs/ (main에 push하면 자동 배포)

## 목차

| 분야 | 폴더 | 다루는 범위 |
|---|---|---|
| 웹 | [`web/`](./web) | 브라우저 렌더링, URL 입력 후 일어나는 일, 쿠키/세션/JWT, CORS, 캐싱, REST |
| 네트워크 | [`network/`](./network) | OSI/TCP-IP, TCP/UDP, HTTP/1.1·2·3, TLS, DNS, 로드밸런싱 |
| 운영체제 | [`os/`](./os) | 프로세스/스레드, 스케줄링, 동기화, 메모리, 가상 메모리 |
| 데이터베이스 | [`database/`](./database) | 인덱스, 트랜잭션/격리 수준, 정규화, 락, NoSQL |
| 자료구조 | [`data-structure/`](./data-structure) | 배열/리스트, 스택/큐, 해시, 트리, 힙, 그래프 |
| 알고리즘 | [`algorithm/`](./algorithm) | 정렬, 탐색, DP, 그리디, 그래프 탐색, 복잡도 |
| 보안 | [`security/`](./security) | XSS, CSRF, SQL Injection, 인증/인가, 암호화 |
| 소프트웨어 설계 | [`software-engineering/`](./software-engineering) | OOP/SOLID, 디자인 패턴, 테스트, 아키텍처 |
| 프레임워크 | [`framework/`](./framework) | Spring, JPA 같은 프레임워크의 내부 동작 (요청 처리 흐름, 트랜잭션, 영속성 컨텍스트) |
| 언어 | [`language/`](./language) | 언어별 런타임/메모리 모델 (예: JS 이벤트 루프, JVM) |
| 운동일지 앱 | [`android-base/`](./android-base) | Android_Base 프로젝트의 트러블슈팅과 만들면서 배운 내용 |
| 코딩테스트 | [`coding-test/`](./coding-test) | 백준, 프로그래머스, LeetCode 문제 풀이 (규칙은 폴더 README 참고) |

## 작성 규칙

- 새 노트는 [`_templates/concept.md`](./_templates/concept.md)를 복사해서 시작합니다.
- 파일명은 영어 kebab-case: `network/tcp-handshake.md`
- 학습 순서가 있는 분야(`os/`)는 파일명과 제목 앞에 번호를 붙입니다: `01-process-vs-thread.md` / `1. 프로세스 vs 스레드`. 한 주제 분량이 많으면 `02-1-`, `02-2-`(제목 `2-1.`, `2-2.`)처럼 나눕니다. 번호는 두 자리로 써야 사이드바에서 10번 이후도 순서대로 정렬됩니다.
- 폴더 깊이는 최대 2단계(분야/파일). 하위 폴더는 파일이 15개를 넘을 때만 만듭니다. 예외로 `coding-test/`는 플랫폼별, `android-base/`는 트러블슈팅/배운 내용으로 나눠 3단계입니다.
- 분야가 겹치면 **본질이 있는 쪽**에 쓰고 다른 쪽에서 링크합니다.
  - 예: HTTP 프로토콜 자체는 `network/`, 브라우저가 HTTP를 어떻게 쓰는지는 `web/`
- 그림은 Mermaid 코드블록(GitHub에서 바로 렌더링)으로 그립니다.
  - 비유 같은 일러스트는 `.vitepress/theme/illustrations/`에 SVG Vue 컴포넌트로 만들고 노트에서 `<Illust name="..." />`로 넣습니다. 테마 색을 따라가서 다크모드에서도 맞지만, **사이트에서만 보이고 GitHub 화면에서는 안 보이므로** 그림 아래에 핵심을 글로도 적습니다.
- 공부할 주제 목록은 README 체크리스트 대신 GitHub Issues로 관리합니다.

## 사이트 (VitePress)

이 저장소의 마크다운이 그대로 사이트가 됩니다. 노트를 추가하면 사이드바와 분야별 목차에 자동으로 들어갑니다.

- 사이트 제목은 노트 frontmatter의 `title`, 없으면 첫 번째 `#` 제목을 씁니다.
- 새 분야 폴더를 만들 때만 [`.vitepress/categories.mjs`](./.vitepress/categories.mjs)에 한 줄 추가합니다.
- 로컬 미리보기: `npm install` 후 `npm run docs:dev` (Node 20 이상)
