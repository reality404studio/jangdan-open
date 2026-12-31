# 장단 · Jangdan

[English](README.en.md) · [악보와 모듈 구조](docs/architecture.md) · [기여하기](CONTRIBUTING.md) · [음원 출처](SAMPLES.md)

계이름이나 MIDI에서 가락 한 줄을 골라 **토리와 장단이 다른 세 가지 편곡**을 만들고, 국악기 소리로 비교하는 작업실입니다. 원곡과 편곡을 번갈아 듣고 원하는 판만 저장할 수 있습니다.

처음에는 **가락 넣기**에서 계이름을 쓰거나 MIDI를 열어 보세요. **여백 있게**에서 긴 음이 어떻게 이어지는지 먼저 듣고, **촘촘하게**로 바꾸면 어떤 음이 달라지는지 비교할 수 있습니다. 가야금 음색은 따로 고릅니다.

## 시작하기

Node.js 24.15 이상인 24.x 버전과 npm을 권장합니다. 저장소 루트에서 실행합니다.

```sh
git clone https://github.com/reality404studio/jangdan-open.git
cd jangdan-open
npm ci
npm run serve
```

브라우저에서 [로컬 작업실](http://127.0.0.1:4173/)을 엽니다. `npm run build`는 정적 웹 파일을 `dist/`에 새로 만듭니다. 배포 단계는 없습니다.

- **기본 설치**에 산조가야금 12현 단음 240개와 장구 20개 파일이 들어 있습니다. 필요한 녹음이 없는 악기에는 임시 합성음을 사용합니다.
- **일반 가야금·거문고·대금·해금**의 추가 녹음 151개는 `npm run samples:ensemble`을 실행한 뒤 서버를 다시 시작해 사용합니다. 공개 작업실에서 약 78 MB를 내려받습니다. 기존 재생용 파일이 있으면 `npm run samples:ensemble -- /path/to/kit`으로 로컬에서 설치할 수 있습니다. [목록](samples/ensemble.json)과 크기·SHA-256이 같은 파일만 설치됩니다. 원본 ZIP은 브라우저의 소리 곳간에서 직접 열 수 있습니다.
- 저장한 곡과 직접 넣은 음원은 해당 브라우저의 사이트별 저장소에 남습니다. 다른 주소에서 작업실을 열면 기존 사이트의 보관함이 자동으로 보이지 않습니다. MIDI 편곡은 브라우저 안에서 처리합니다.

## 따로 쓰기

| 관심 있는 작업 | 시작할 위치 | 결과 |
| --- | --- | --- |
| 토리·장단 정의, 악보 검증 | [score](packages/score) | 연주와 편곡이 공유하는 v1 JSON |
| MIDI·계이름 읽기와 편곡 | [arranger](packages/arranger) | 음높이·길이·시김새가 적힌 악보 |
| 악기 연주와 음색 비교 | [instruments](packages/instruments) | 재생 이벤트, 녹음 선택, PCM 오디오 |
| 입력·듣기·편집·저장 | [studio](apps/studio) | 앞의 세 패키지를 연결한 웹 작업실 |

`@jangdan/arranger`와 `@jangdan/instruments`는 각각 `@jangdan/score`에만 의존합니다. 이름은 이 저장소의 npm 워크스페이스 안에서 사용합니다. 별도 npm 배포는 하지 않았습니다.

### 음원 없이 MIDI 편곡하기

```sh
npm run example
node examples/arrange.mjs melody.mid > version.json
node examples/arrange.mjs melody.mid 1 > second-line.json
node examples/arrange.mjs melody.txt > from-solfege.json
```

입력이 없으면 작업실의 보기 가락으로 실행합니다. 세 안의 요약은 표준 오류로, 첫 번째 편곡의 악보는 표준 출력으로 보냅니다. MIDI 줄 번호는 0부터 셉니다. 계이름은 한 칸이 한 박입니다. `-`는 앞 음을 이어 가고 `.`은 쉽니다. 붙여 쓴 음은 한 박을 나눕니다.

```js
import { readFileSync } from 'node:fs';
import { readMidi, arrange } from '@jangdan/arranger';
import { serializeSong } from '@jangdan/score';

const { lines, best } = readMidi(readFileSync('melody.mid'));
const versions = arrange(lines[best], { air: 1, level: 1, seed: 17 });
const first = versions[0];
console.error(first.tori, first.jd, first.moved, first.kept, first.cut);
console.log(serializeSong(first.song));
```

여러 성부가 든 MIDI에서는 트랙과 채널별로 선율 후보를 뽑고 한 줄을 고릅니다. 동시 발음은 주로 윗음을 남깁니다. 토리에 맞춰 음높이가 바뀔 수 있고 여백을 두면 일부 음이 앞 음의 여운으로 합쳐집니다. 최대 32장단이며 넘어간 박 수는 `cut`으로 확인합니다. 원래 입력은 그대로 남습니다.

### 편곡기 없이 12현 연주하기

```sh
npm run sanjo:panel
npm run sanjo:sfz
```

`dist/Sanjo12.html`을 열면 12현만 연주하고 WAV를 저장할 수 있습니다. `dist/Sanjo12-SFZ/`에는 SFZ 패치 9개와 단음 240개가 생깁니다. `npm run build`와 `npm run serve`가 `dist/`를 새로 만들므로 패널과 패치는 빌드 뒤에 생성하세요. [재생 API와 녹음의 한계](docs/architecture.md)를 참고하세요.

## 편곡 결과를 들을 때

토리의 진행과 맺음, 장단의 무게, 긴 음의 시김새를 함께 다룹니다. 구현한 규칙과 이 작업실에서 선택한 표현 취향은 구분합니다. 토리 검사 결과만으로 특정 전통 양식이나 연주의 사실감을 판정할 수 없습니다. 같은 악보에서 음색을 바꾸고, 같은 음색에서 가락의 밀도를 바꿔 들어 보세요.

## 검사와 이용 조건

`npm test`는 편곡·가상악기·저장곡 호환성과 두 화면 크기의 모의 브라우저 동작을 검사합니다. `npm run test:core`는 웹 화면 검사를 생략합니다.

직접 작성한 코드에는 [MIT](LICENSE)를 적용합니다. 국립국악원 국악기 디지털 음원과 가공본에는 [공공누리 제1유형과 출처 표시](SAMPLES.md)가 적용됩니다.
