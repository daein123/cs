---
title: 모달 제목 길이에 따라 닫기 버튼이 움직이는 문제
category: troubleshooting
tags: [react-native, flexbox, layout, modal, align-self]
created: 2026-12-21
updated: 2026-12-21
---

# 모달 제목 길이에 따라 닫기 버튼이 움직이는 문제

> **한 줄 요약:** 헤더 줄이 부모 폭을 채우지 않고 **내용만큼만** 넓어져서 X 버튼이 제목 길이를 따라 움직였다. 줄은 `alignSelf: 'stretch'`로 꽉 채우고, 양쪽은 같은 고정 폭, 가운데는 `flex: 1`로 두면 고정된다.

- 프로젝트: Android_Base (운동일지 앱), `component/record/record.js`
- 환경: React Native 0.88 / react-native-web 0.21

## 1. 증상

운동 기록 불러오기 창(Modal)의 헤더를 `[빈 칸] [제목] [X]` 구조로 만들었다. 제목은 가운데, X는 오른쪽 끝에 있어야 한다.

- 제목이 짧으면 X가 안쪽으로 들어오고, 길면 바깥쪽으로 밀려났다.
- 제목에 `width: '80%'`를 줘도 해결되지 않았다.

```jsx
<View style={styles.modalContainer}>            {/* alignItems: 'center' */}
  <View style={styles.modalContainer_title}>
    <View style={styles.modalContainer_title_side} />
    <Text style={styles.modalContainer_title_text}>OOO 기록</Text>
    <View style={styles.modalContainer_title_side}>
      <Feather name="x" size={25} color="black" />
    </View>
  </View>
</View>
```

```js
modalContainer_title: {
  flexDirection: 'row',
  marginVertical: 30,
},
modalContainer_title_text: {
  fontSize: 16,
  fontWeight: 600,
  marginHorizontal: 50,
  width: '80%',       // 고쳐 보려고 넣은 값
},
modalContainer_title_side: {
  width: 10,
},
```

## 2. 원인

### 2-1. 부모의 `alignItems: 'center'`가 줄의 폭을 줄인다

세로 배치(column)에서 `alignItems`의 기본값은 `stretch`라 자식이 부모 폭을 꽉 채운다. 그런데 부모(`modalContainer`)에 `alignItems: 'center'`를 주면 자식은 **자기 내용만큼만** 넓어진 뒤 가운데에 놓인다.

헤더 줄의 폭이 `제목 + 여백 + 양쪽 칸`이 되므로, 제목이 길어지면 줄이 넓어지고 줄 끝의 X도 같이 움직인다.

### 2-2. `width: '80%'`는 기준이 될 폭이 없다

퍼센트 폭은 부모 폭을 기준으로 계산한다. 그런데 부모인 헤더 줄의 폭이 내용으로 정해지고 있어서 기준이 고정되어 있지 않다. 결과도 플랫폼마다 달랐다.

- **네이티브(Yoga):** 제목이 280으로 커지고 여백 100과 양쪽 칸 20이 더해져 줄이 400이 됐다. 시트 안쪽 폭 350을 넘어서 X가 화면 밖으로 나갔다.
- **웹(브라우저):** `80%`를 뺐을 때와 결과가 같았다. X가 여전히 제목 길이를 따라 움직였다.

### 2-3. 옆 칸(10)이 아이콘(25)보다 좁다

아이콘이 칸을 15만큼 넘쳐서 줄 밖으로 삐져나온다.

## 3. 해결

```js
modalContainer_title: {
  flexDirection: 'row',
  alignItems: 'center',     // 세로 가운데
  alignSelf: 'stretch',     // 부모의 center를 무시하고 폭을 꽉 채움
  marginVertical: 30,
},
modalContainer_title_text: {
  flex: 1,                  // 남은 폭 전부
  textAlign: 'center',
  fontSize: 16,
  fontWeight: 600,
},
modalContainer_title_side: {
  width: 40,                // 양쪽 같은 고정 폭
  alignItems: 'flex-end',   // X를 오른쪽 끝에 붙임
},
```

왼쪽의 빈 칸은 지우면 안 된다. 양쪽 폭이 같아야 제목이 화면 정중앙에 온다.

### 측정 결과

화면 폭 390, 시트 좌우 여백 20에서 X 아이콘의 왼쪽~오른쪽 좌표. 목표는 안쪽 오른쪽 끝인 **370**이다.

| 스타일 | 짧은 제목 | 중간 제목 | 긴 제목 |
|---|---|---|---|
| 수정 전, 네이티브 (`80%` 있음) | 385~410 | 385~410 | 385~410 |
| 수정 전, 웹 (`80%` 있음) | 284~309 | 325~350 | 360~385 |
| **수정 후 (네이티브, 웹 같음)** | **345~370** | **345~370** | **345~370** |

네이티브 값은 레이아웃 엔진인 Yoga(`yoga-layout`)만 따로 돌려 계산했고, 웹 값은 같은 스타일을 옮긴 HTML을 브라우저에서 쟀다. 실제 기기에서 잰 값은 아니다.

### 다른 방법과 비교

| 방법 | 장점 | 단점 |
|---|---|---|
| 양쪽 고정 폭 + 가운데 `flex: 1` | 제목이 길어도 X와 겹치지 않음 | 왼쪽에 빈 칸이 필요함 |
| X만 `position: 'absolute', right: 0` | 빈 칸이 필요 없음 | 제목이 길면 X와 겹칠 수 있음 |
| 줄에 `justifyContent: 'space-between'` | 코드가 짧음 | 줄이 꽉 차 있어야 하고, 양쪽 폭이 다르면 제목이 중앙에서 벗어남 |

제목을 한 줄로 유지하려면 `<Text numberOfLines={1}>`을 준다. 넘치는 부분은 `…`으로 잘린다.

## 4. 개념 정리

- **`alignItems`는 부모가 자식 전체에, `alignSelf`는 자식이 자기만** 정한다. 부모가 `center`여도 특정 자식만 `stretch`로 되돌릴 수 있다.
- **고정 폭과 `flex: 1`의 역할이 다르다.** 고정 폭 칸이 먼저 자리를 차지하고, `flex: 1`이 남은 폭을 가져간다. 그래서 제목 길이가 양쪽 칸에 영향을 주지 않는다.
- `flex: 1`이 의미를 가지려면 **줄의 폭이 먼저 정해져야** 한다. `alignSelf: 'stretch'`가 그 역할을 한다.

### 이런 증상이 보이면 의심할 것

- 글자 길이에 따라 옆 요소가 움직인다 → 줄이 부모 폭을 채우고 있는지 확인
- 퍼센트 폭이 예상과 다르다 → 부모 폭이 정해져 있는지 확인
- 확인 방법: 줄에 임시로 `backgroundColor`를 준다. 색칠된 영역이 제목 길이에 따라 달라지면 이 원인이다.

## 5. 스스로 답해보기

- [ ] Q1. 부모에 `alignItems: 'center'`를 주면 왜 자식의 폭이 줄어드나?
- [ ] Q2. `alignItems`와 `alignSelf`의 차이는?
- [ ] Q3. 왼쪽 빈 칸을 지우면 제목은 어느 쪽으로 얼마나 치우치나?
- [ ] Q4. `width: '80%'`가 네이티브와 웹에서 다르게 나온 이유는?

## 참고

- [React Native: Layout with Flexbox](https://reactnative.dev/docs/flexbox)
- [MDN: align-self](https://developer.mozilla.org/en-US/docs/Web/CSS/align-self)
- [Yoga Layout](https://www.yogalayout.dev/)

---

**용어 풀이**

- **Flexbox**: Flexible Box Layout. 요소를 한 방향으로 놓고 남는 공간을 나누는 배치 방식
- **Yoga**: React Native가 네이티브 화면의 레이아웃을 계산할 때 쓰는 Flexbox 엔진
- **Modal**: 기존 화면 위에 띄우는 창
