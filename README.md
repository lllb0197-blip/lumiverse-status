# 상태창 (Lumiverse 확장)

답변이 끝나면 **채팅과 다른 모델**이 그 답변을 읽고 상태창을 만들어 답변 끝에 붙이는 비공식 [Lumiverse](https://github.com/prolix-oc/Lumiverse) 확장입니다.

*Unofficial Lumiverse extension: after each reply, a separate model writes a one-line status box and appends it to the reply. Korean UI.*

## 기능

- 채팅은 비싼 모델, 상태창은 싼 모델처럼 따로 지정
- 시각, 장소, 하늘, 인물(최대 두 명)과 내 옷차림·상태를 표시
- 본문은 그대로 두고 상태창만 다시 만들기
- 칸마다 쓰는 법 고치기, 자동 생성 켜기/끄기
- 채팅 모델에는 지난 상태창을 모두 빼고 가장 최근 것 하나만 전달

## 설치

Lumiverse 1.3.0 이상이 필요합니다.

1. 확장 탭에서 이 저장소 주소로 설치하고 켭니다.
2. 확장의 권한을 모두 허용합니다.
3. 정규식 화면에서 [`regex.json`](regex.json)을 가져옵니다. 이 정규식이 상태창을 그립니다. 없으면 상태창이 보이지 않습니다.
4. 페이지를 새로고침하고, 서랍의 **상태창** 탭에서 상태창용 모델(연결)을 고릅니다.

카드, 로어북, 프리셋에 이미 상태창 지시가 있으면 꺼 주세요. 상태창이 겹칠 수 있습니다.

## 권한

| 권한 | 쓰는 곳 |
|---|---|
| `generation` | 상태창 생성 |
| `chats`, `chat_mutation` | 최근 메시지 읽기, 마지막 답변 끝에 `<StatusBox … />` 한 줄 적기 |
| `characters`, `personas` | 캐릭터와 페르소나 설명 읽기 |
| `interceptor` | 채팅 모델에 보내는 글에서 지난 상태창을 빼고 최근 것만 넣기 |

## 참고

- 한 번 만들 때마다 최근 메시지 3개와 캐릭터·배경·페르소나 설명을 상태창용 모델에 보냅니다. 그만큼 비용이 듭니다.
- OpenRouter 연결은 추론을 "낮음"으로 요청합니다.
- 점검: `node test.mjs`
