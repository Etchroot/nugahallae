# 게임 추가하는 법

다른 파일은 고치지 않아도 돼요. `registry.ts`, 홈 화면, 준비 화면 모두 자동으로 새 게임을 읽어요.

## 파일

`src/games/<id>/` 폴더 하나에 다 넣어요. (id는 영문 소문자)

- `definition.ts`: `GameDefinition`을 `export default`
  - 필수: `id`, `icon`(이모지 1개), `title`, `summary`(30자 이하), `rule`, `category`, `Component`(`lazyGame`으로 감싸기)
  - 선택: `minPlayers`(기본 2), `maxPlayers`(기본 10), `pieceMode`, `badge`, `order`
- `logic.ts`: 화면과 상관없는 순수 함수(문제 만들기, 점수 계산, 상태 전이). 난수는 `Rng`를 인자로 받아요.
- `<Name>Game.tsx`: `GameProps`(`order`, `onFinish`) + 테스트용 선택 인자 `rng`, `now`. 끝나면 `onFinish(벌칙자)`를 **딱 한 번** 불러요.
- `<id>.css`: 그 게임만의 그림. 클래스는 모두 `<id>-`로 시작해요. (다른 파일과 이름이 겹치면 테스트가 실패해요)
- `__tests__/logic.test.ts`, `__tests__/<Name>Game.test.tsx`: 로직 테스트와, 끝까지 진행해 `onFinish`가 한 번 불리는지 보는 화면 테스트 1개 이상

## 화면 틀 (새 게임은 꼭 이걸 써요)

```tsx
<GameFrame rule="정중앙에서 멈추기. 가장 멀면 벌칙" turn={piece} footer={<button className="rg-btn">시작</button>} overlay={overlay}>
  {/* 무대 */}
</GameFrame>
```

- `shared/GameFrame.tsx`: 규칙 띠 → 차례 → 무대 → 아래 버튼 자리 → 알림 카드. 배치·여백·글자 크기를 직접 만들지 않아요.
- `shared/record.css`의 공용 클래스: `rg-btn`(주 버튼), `rg-btn rg-sub`(보조 버튼), `rg-btn rg-danger`(크게 눌러야 하는 버튼), `rg-big`(큰 숫자), `rg-note`(보조 문구), `rg-card`(문제·제시어 카드), `rg-choices` + `rg-choice`(보기 버튼)
- 기록형(한 사람씩 하고 기록 비교): `useRecordFinish` + `RankList` + `NextButton`. 예시는 `gauge/GaugeGame.tsx`
- 차례형·동시형(걸리는 순간 끝): `useLoseFinish`. `lose(벌칙자, '콱!')`
- 여럿이 동시에 자기 칸을 누르는 게임: `PlayerTiles`. 예시는 `nunchi/`, `lasttouch/`
- 몰래 고르고 폰을 넘기는 게임: `PassGate`
- 같은 자리에 버튼이 바뀌어 나오면 `useScreenGuard`의 `guard`로 감싸요(더블탭이 다음 단계를 건너뛰지 않게).

## 지켜야 할 것

- 색은 `src/styles/play-theme.css`의 `--pl-*` 변수. 큰 면은 밝게(어두운 배경 금지). 동물 색은 `piece.color`.
- 글자는 15px 이상, 굵기 400~700, 터치 영역 44px 이상, 한글은 `word-break: keep-all`.
- `grid-template-columns`에는 `minmax(0, 1fr)`을 써요(맨 `1fr` 금지).
- 화살표·꺾쇠는 글자 대신 SVG. 장식용 이모지를 문구에 섞지 않아요(그림이 필요한 곳에만).
- 문구는 개조식으로 짧게, 게임 UI처럼. "~해요/~예요" 서술형·느낌표·꾸밈말 금지. 예: "3번째 사람 동물 선택", "가장 느리면 벌칙". `rule`은 2~3문장(문장당 24자 이내, 방법 → 조건 → 벌칙), `summary`는 18자 이내 명사구, 버튼은 2~6자.
- 금지 표현: 내기, 밥값, 당첨, 복불복, 베팅, 쏘기, 돈 이야기, 술. (예: "가위바위보 내기" → "손 고르기")
- 효과음은 `platform/sound.ts`에 있는 이름만 `playSfx`로 써요. 그 파일은 고치지 않아요.
- 타이머·인터벌·rAF·이벤트 리스너는 언마운트 때 모두 정리해요.
- 기록형은 모두에게 같은 문제를 줘요(시작할 때 한 번 만들어 재사용). 동점은 `useRecordFinish`가 무작위로 정해요.
- 한 사람당 30초 안팎을 넘지 않게 상한을 둬요.
