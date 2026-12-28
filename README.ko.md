# 방탈출 미니게임

[English](README.md) | **한국어**

작은 방 여덟 개가 있습니다. 방마다 할 일은 쉬운데 화면이 방해합니다. 확인 버튼이 마우스를 피해 달아나고, 스위치는 켜졌는지 꺼졌는지 알려 주지 않습니다. 방에서 나가면 건물에서 그 방의 불이 꺼집니다.

몇 분이면 끝납니다. 처음에는 영어로 열리고, 위쪽의 **English / 한국어** 버튼으로 언제든 바꿉니다. 바꿔도 하던 것은 그대로입니다.

![시작 화면](images/start.ko.png)

| 1번 방 | 6번 방 | 7번 방 |
|---|---|---|
| ![다리 달린 버튼](images/room-1.ko.png) | ![스위치가 네 개 있는 방](images/room-6.ko.png) | ![짐 찾는 곳](images/room-7.ko.png) |

## 하는 법

**[브라우저에서 바로 하기](https://electronicguy97.github.io/room-escape-minigame/)**

파일로 갖고 있으려면:

1. [room-escape-minigame.html](room-escape-minigame.html)을 열고 **Download raw file**을 누릅니다.
2. 내려받은 파일을 두 번 누르면 브라우저에서 열립니다.

파일 하나가 게임 전부입니다. 설치할 것이 없고 인터넷이 끊겨도 됩니다. 마우스, 손가락, 키보드로 할 수 있습니다. 막히면 방마다 힌트 두 개와 답이 있습니다. 고른 언어는 다음에 열어도 남고, 새로고침해도 탭을 닫기 전까지는 있던 방에서 이어집니다. 그 방은 처음부터 다시 합니다.

## 고치는 법

`index.html`을 열면 합치기 전 파일로 게임이 열립니다.

- `rooms/`: 방 하나에 파일 하나. 그 방의 글도 들어 있습니다.
- `hints.js`: 힌트(답이 적혀 있습니다)
- `shell.js`, `style.css`: 방 바깥의 화면
- `lang.js`: 언어 고르기
- `art/src/`: 그림을 그려 `art/art.js`에 넣는 Python 코드. 그림 속 간판은 언어마다 따로 그립니다.

글은 모두 `{ en: '...', ko: '...' }` 짝으로 적습니다. 한쪽이 빠지면 시험이 실패합니다.

고친 뒤 `node build.mjs`를 실행하면 `room-escape-minigame.html`이 다시 만들어집니다.

## 시험하는 법

Node.js 22 이상과 Windows의 Chrome이나 Edge가 필요합니다. 브라우저 창은 뜨지 않습니다.

```
node tests/run.mjs             # 합치기 전 파일, 두 언어 모두
node tests/run.mjs --packed    # 합친 파일
node tests/run.mjs runaway     # 방 하나만
node tests/run.mjs --lang ko   # 한 언어만
node tests/run.mjs --name away # 이름이 맞는 시험만 (정규식)
```

시험은 Chrome이나 Edge로 돌아갑니다. 1번부터 7번 방까지는 Windows PC에서 Firefox와, 사파리의 바탕인 WebKit으로도 한 번씩 해 봤고, 휴대폰 크기와 터치는 흉내로 봤습니다. 실제 휴대폰과 실제 화면 읽기 프로그램으로는 해 보지 않았습니다.

## 만든 이와 사용 조건

AI 봇들과 함께 만들었습니다. 마지막 화면에 나오는 이름이 그 방을 만든 봇입니다.

- 코드: [MIT](LICENSE)
- 그림: 이 게임을 위해 `art/src/`의 코드로 직접 그렸습니다. 코드와 같은 MIT입니다.
- 글꼴: 이민서의 [Galmuri](https://github.com/quiple/galmuri), [SIL Open Font License 1.1](art/Galmuri-LICENSE.txt)
