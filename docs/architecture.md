# 악보를 사이에 둔 두 모듈

`apps/studio`가 입력과 재생을 연결합니다. 편곡과 연주는 서로를 불러오지 않습니다. 어느 한쪽의 작업만 하려면 해당 패키지와 `@jangdan/score`만 있으면 됩니다.

## 한 가락이 연주되기까지

1. [입력과 편곡](../packages/arranger/borrow.js)에서 `readSol(text, meter)` 또는 `readMidi(bytes)`로 가락을 읽습니다. MIDI는 `Uint8Array`를 받습니다. `lines[best]`는 추천한 한 줄입니다. `notes`의 `t`와 `l`은 박 단위이고 `p`는 MIDI 음높이입니다. 계이름 입력의 `bad`가 비어 있는지 확인하세요.
2. `arrange(tune, options)`가 토리 적합도와 장단을 정하고 음을 배치해 세 안을 반환합니다. `air: 1`은 여백 있는 판, `air: 0`은 촘촘한 판입니다. `level`은 0·1·2 중 하나입니다. 0에서도 토리와 장단에 맞게 음높이와 시점이 달라질 수 있습니다. 편곡 전 소리는 `plain(tune)`으로 비교합니다.
3. 각 결과의 `song`이 [공통 악보](../packages/score/format.js)입니다. `all`과 `kept`는 첫 회차의 편곡 대상과 남은 음 수를 보여 줍니다. `moved`는 토리에 맞춘 음높이 변경 수, `added`는 붙인 음 수, `cut`은 한도를 넘긴 박 수입니다. `turns`가 2이면 뒤에서 다른 악기로 가락을 한 번 더 들려줍니다.
4. [가상악기](../packages/instruments/engine.js)의 `score(song, false)`가 악보를 초 단위 연주 이벤트로 풉니다. `sound(bank, inst, event)`로 한 소리를 듣거나 `render(song, bank, { loop: false })`로 전체를 렌더링합니다. 합성 대체음은 `fakes`로 확인합니다.

## v1 악보

| 필드 | 의미 |
| --- | --- |
| `v`, `jd`, `bpm`, `bars` | 버전 1, 장단 ID, 속도, 장단 수 |
| `mode`, `key` | 선법 또는 토리 ID와 기준음 이동량 |
| `tracks[].id`, `inst` | 연주 변이에 쓰는 트랙 ID와 악기 ID |
| `notes[].s`, `l` | 시작 위치와 길이. 입력의 박 단위에서 악보의 소박 단위로 변환됨 |
| `notes[].p`, `v` | 음높이 또는 타악기 구음과 세기 |
| `notes[].o`, `d` | 시김새와 깊이 |
| `tracks[].sanjo12` | 해당 트랙에서 산조가야금 전용 자료를 사용할지 결정 |

`serializeSong(song)`과 `parseSong(json)`은 필수 구조를 확인하고 추가 필드를 보존합니다. 읽을 때 구곡의 비어 있는 음색 설정을 자동 보충하지 않습니다. 새 편곡은 `rule: 1`, 원곡 미리듣기는 `performanceVersion: 1`을 사용합니다. 가야금 트랙에 `sanjo12: true`가 있고 해당 버전 표시가 있는 경우 전용 자료를 선택합니다. 악구 트랙은 제외합니다. `seed`를 맞추면 가락을 비교할 수 있습니다. 오디오까지 비교할 때는 곡을 매번 새로 짓지 말고 트랙 ID가 같은 저장 악보를 사용하세요.

## 악기만 시험하기

루트에서 `npm run build`를 실행하고 아래 코드를 ES 모듈로 실행합니다. `version.json`은 [편곡 예제](../examples/arrange.mjs)로 만들 수 있습니다.

```js
import { readFileSync } from 'node:fs';
import { parseSong } from '@jangdan/score';
import { Bank, open12, score, sound } from '@jangdan/instruments';

const song = parseSong(readFileSync('version.json', 'utf8'));
const bank = new Bank();
bank.gaya12 = await open12(readFileSync('dist/sanjo12.g12'));
const event = score(song, false).find(e => e.sanjo12);
if (event) {
  const take = sound(bank, 'gayageum', event);
  console.log(take.sample, take.ch[0].length);
}
```

`samples/sanjo12/`에는 주법별로 나눈 7개 바이너리와 헤더가 있습니다. [빌드 도구](../scripts/samples.mjs)가 원래 순서로 합쳐 크기와 SHA-256을 검사합니다. [전용 악기](../packages/instruments/gaya12.js)는 같은 줄을 다시 뜯기 직전에 앞 음을 막습니다. 다른 줄로 옮겨 가면 먼저 울린 줄은 잦아들 수 있습니다. 깊은 농현은 약·중 두 녹음만 있어 강한 소리에 중간 녹음을 보정합니다. 연튕김의 두 번째 탄현을 쓰는 교대는 같은 세기의 독립 녹음 여러 벌과 다릅니다.

## 음악 규칙과 청음

[토리 표](../packages/score/tori.js)는 구성음과 진행 방향, 경과음, 시김새와 맺음을 다룹니다. `faults(id, base, notes, { style: false })`로 프로젝트 고유의 네 음 진행 검사를 끌 수 있습니다. 이 검사는 음을 고치지 않습니다. 선호에 따른 조건이 특정 문화의 음악을 분류하지도 않습니다.

- 새 가락은 긴 음 하나가 변하고 풀릴 시간을 먼저 정합니다. 주선율과 저음을 분리하고 장구를 끈 결과도 들어 봅니다. 비워 둔 구간을 합주가 덮는지 확인합니다.
- 기존 가락의 진행은 입력으로 보존합니다. 시김새의 개수 외에 필요한 경과음이 사라지거나 꺾을 자리의 방향이 바뀌지 않았는지 확인합니다.
- 악기 비교는 같은 악보와 트랙 ID, 같은 음량에서 한 조건씩 바꿉니다. 첫 접촉·농현 시작·가장 깊은 지점·풀림을 나누어 듣습니다. 녹음된 농현에 일률적인 떨림을 더하지 않습니다.

용어는 국립국악원 국악사전의 [토리](https://www.gugak.go.kr/ency/topic/view/1716), [신경토리](https://www.gugak.go.kr/ency/topic/view/1729), [육자배기토리](https://www.gugak.go.kr/ency/topic/view/1303), [메나리토리](https://www.gugak.go.kr/ency/topic/view/1304), [가야금산조](https://www.gugak.go.kr/ency/topic/view/1017)를 참고하세요.

## 기존 웹과 함께 운영하기

이 저장소는 정적 웹을 로컬에 빌드합니다. 운영 서비스 설정이나 자동 배포 단계는 포함하지 않습니다. `gugak:songs:*` 저장 키와 `gugak-studio`·`gugak-kit` 데이터베이스 이름을 유지합니다. 저장소는 브라우저의 주소별로 구분되므로 미리보기 도메인에서 운영 사이트의 곡이 자동으로 나타나지 않습니다.

배포를 검토할 때는 별도 미리보기에서 저장곡 복사본을 열고, 일반 음원 151개를 포함한 빌드에서 기존 곡을 비교하세요. 사용자 녹음, 장단 이음매, WAV 출처 표시, 키보드·터치 조작을 확인합니다. 실제 전환과 이전 버전으로 복구하는 작업은 이 저장소의 테스트와 구분합니다.
