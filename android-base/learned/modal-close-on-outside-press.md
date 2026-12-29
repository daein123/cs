---
title: 모달 바깥을 눌러 닫기
category: android-base
tags: [react-native, modal, pressable, event-bubbling, layout]
created: 2026-12-29
updated: 2026-12-29
---

# 모달 바깥을 눌러 닫기

> **한 줄 요약:** 화면 전체를 덮는 닫기 버튼을 먼저 깔고, 그 위에 창을 **형제로** 올린다. 창이 버튼의 자식이 아니라서 창 안을 눌러도 닫히지 않는다.

- 프로젝트: Android_Base (운동일지 앱), `component/record/record.js`의 운동 불러오기 창
- 환경: React Native 0.88 / react-native-web 0.21

## 1. 왜 필요한가

아래에서 올라오는 창(바텀 시트)은 위쪽에 뒤 화면이 조금 보인다. 사용자는 그 부분을 누르면 창이 닫힐 거라고 기대한다.

그런데 React Native의 `Modal`에는 **바깥을 눌렀을 때 알려 주는 이벤트가 없다.** `onRequestClose`는 안드로이드 뒤로가기 같은 닫기 요청에만 불린다. 그래서 바깥 영역을 직접 만들어야 한다.

## 2. 핵심 동작 원리

### 2-1. 기본 형태

```jsx
<Modal visible={open} transparent onRequestClose={close}>
  {/* 뒤: 화면 전체를 덮는 닫기 버튼 */}
  <Pressable style={[styles.backdrop, StyleSheet.absoluteFill]} onPress={close} />

  {/* 앞: 실제 창 */}
  <View style={styles.sheet}>
    <Text>내용</Text>
  </View>
</Modal>
```

```js
backdrop: {
  backgroundColor: 'rgba(0, 0, 0, 0.4)',
},
sheet: {
  flex: 1,
  marginTop: 50,          // 이만큼 뒤의 닫기 버튼이 드러난다
  backgroundColor: 'white',
},
```

- `StyleSheet.absoluteFill`은 `position: 'absolute'`에 상하좌우 0을 준 것이다. 부모를 꽉 채우고, 다른 요소의 배치에는 영향을 주지 않는다.
- JSX에서 **나중에 쓴 것이 위에** 그려진다. 버튼을 먼저, 창을 나중에 써야 한다.
- `margin`은 창에 속하지 않는 빈 공간이다. 그래서 그 자리를 누르면 뒤의 버튼이 눌린다. `padding`으로 띄우면 창의 일부라서 닫히지 않는다.

### 2-2. 터치는 부모로 올라가고, 형제에게는 가지 않는다

터치는 가장 안쪽 요소에서 시작해 처리할 곳을 찾을 때까지 **부모 쪽으로** 올라간다.

```mermaid
flowchart BT
  subgraph A["감싸는 구조"]
    direction BT
    A1["창 안을 누름"] --> A2["창"] --> A3["닫기 버튼 (부모)"] --> A4["닫힘"]
  end
  subgraph B["형제 구조"]
    direction BT
    B1["창 안을 누름"] --> B2["창"] --> B3["Modal (부모)"] --> B4["아무 일 없음"]
  end
```

- **감싸는 구조:** 닫기 버튼이 창의 부모라서, 창 안을 눌러도 버튼까지 올라가 닫힌다.
- **형제 구조:** 닫기 버튼은 올라가는 길에 없다. 창 안의 터치가 전달되지 않는다.

## 3. 트레이드오프 / 비교

같은 스타일로 네 가지 구조를 만들어 바깥(창 위쪽 여백)과 안쪽(창의 빈 곳)을 눌러 봤다.

| 구조 | 바깥 누름 | 안쪽 누름 | 평가 |
|---|---|---|---|
| **형제: 버튼 → 창 순서** | 닫힘 | 유지 | 의도한 동작 |
| 버튼으로 창을 감싸기 | 닫힘 | **닫힘** | 창을 쓸 수 없음 |
| 감싸고, 창도 빈 `Pressable`로 만들기 | 닫힘 | 유지 | 동작은 하지만 아무 일도 안 하는 버튼이 생김 |
| 형제: 창 → 버튼 순서 | 닫힘 | **닫힘** | 버튼이 창을 덮어 버림 |

react-native-web으로 브라우저에서 확인한 결과다. 안드로이드 기기에서는 아직 확인하지 않았다.

## 4. 실무에서는

### 4-1. 프로젝트에 적용한 것

- 원래는 어두운 배경 `View`가 창을 감싸고 있었다. 이 `View`를 `Pressable`로만 바꾸면 감싸는 구조가 되므로, 배경을 창의 형제로 빼냈다.
- 배경색은 닫기 버튼 한 곳에만 준다. 바깥 `View`에도 주면 겹쳐서 더 어두워진다.
- 닫는 방법은 세 가지를 모두 둔다: 바깥 누르기, X 버튼, 안드로이드 뒤로가기(`onRequestClose`).

### 4-2. 같은 원리가 나오는 다른 장면

- 목록 한 줄 전체가 버튼이고 그 안에 삭제 버튼이 있을 때. 안쪽 버튼이 터치를 먼저 처리하는지 확인해야 한다.
- 웹에서 드롭다운 바깥을 눌러 닫을 때. 형제로 깔거나, 문서 전체의 클릭을 받아 창 안쪽인지 검사한다.

## 5. 스스로 답해보기

- [ ] Q1. 닫기 버튼으로 창을 감싸면 왜 창 안을 눌러도 닫히나?
- [ ] Q2. 버튼과 창의 순서를 바꾸면 어떻게 되고, 그 이유는?
- [ ] Q3. 창을 `marginTop`으로 띄운 것과 `paddingTop`으로 띄운 것은 눌렀을 때 어떻게 다른가?
- [ ] Q4. `onRequestClose`만으로는 왜 바깥 누르기를 처리할 수 없나?

## 참고

- [React Native: Modal](https://reactnative.dev/docs/modal)
- [React Native: Pressable](https://reactnative.dev/docs/pressable)
- [React Native: Gesture Responder System](https://reactnative.dev/docs/gesture-responder-system)
- 관련 노트: [모달 제목 길이에 따라 닫기 버튼이 움직이는 문제](../troubleshooting/rn-modal-header-close-button.md)

---

**용어 풀이**

- **Modal**: 기존 화면 위에 띄우는 창
- **바텀 시트(Bottom Sheet)**: 화면 아래에서 올라오는 창
- **Backdrop**: 창 뒤를 어둡게 덮는 배경
- **버블링(Bubbling)**: 이벤트가 안쪽 요소에서 바깥쪽 부모로 올라가는 것
- **JSX**: JavaScript XML. JS 안에서 화면 구조를 태그처럼 쓰는 문법
