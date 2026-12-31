# 음원 출처와 이용 안내 · Recording credits

이 프로젝트의 직접 작성한 코드는 [MIT](LICENSE)로 공개합니다. 아래 녹음과 녹음을 발췌하거나 변환한 파일에는 국립국악원의 별도 이용 조건이 적용됩니다.

## 출처 표시

> 국립국악원, [국악기 디지털 음원](https://www.gugak.go.kr/digitaleum), [공공누리 제1유형(출처표시)](https://www.kogl.or.kr/info/licenseType1.do). 산조가야금과 장구 등 연주 구간을 발췌하고 재생용으로 음량, 길이, 파일 형식을 조정했습니다.

원자료는 국립국악원의 [단음](https://www.gugak.go.kr/digitaleum/front/monotone/list.do)과 [확장](https://www.gugak.go.kr/digitaleum/front/extend/list.do) 목록에서 확인할 수 있습니다. 녹음이나 이 녹음을 사용한 결과물을 배포할 때는 사용한 음원의 출처와 링크를 남기고 실제 가공 내용을 적어 주세요. 국립국악원이 이 프로젝트를 후원하거나 보증한다는 의미는 없습니다.

| 구분 | 포함한 소리와 처리 | 파일별 기록 |
| --- | --- | --- |
| 산조가야금 12현 | 단음 원본 20개에서 240개 구간을 분리하고 잡음과 레벨을 조정했습니다. 48 kHz 모노로 저장했습니다. | [줄과 주법별 원본](samples/sources.csv), [재생용 정보](samples/sanjo12/index.json) |
| 장구 | 18개 타격음과 2개 장단 구간을 발췌했습니다. 48 kHz 스테레오 PCM을 WAV로 담았습니다. | [원본명과 재생 파일](samples/kit/kit.json) |
| 선택 설치 음원 | 일반 가야금 55개, 거문고 49개, 대금 10개, 해금 37개 구간을 재생용 FLAC으로 변환했습니다. | [원본명, 파일 크기와 SHA-256](samples/ensemble.json) |

`samples/sources.csv`에서 `string`은 1부터 센 줄 번호이고 `velocity`는 약·중·강 순으로 0·1·2입니다. `start_ms`는 원본에서 탄현을 찾은 시점입니다. `cents`는 기준 음높이와의 차이입니다. 같은 원본에서 나눈 여러 구간은 독립된 원녹음 수로 세지 않습니다. 각 재생 파일의 출처는 `src` 또는 `file`에 남겨 두었습니다. 빌드하면 `dist/credits.html`에도 그 판에 포함된 파일이 표시됩니다.

직접 가져온 MIDI와 녹음에는 각각의 이용 조건이 적용됩니다. 합주 파일이나 녹음 꾸러미를 공유하기 전에 사용한 소리를 확인해 주세요.

## English

Original software is under MIT. The instrument recordings and derived samples have separate terms.

> National Gugak Center, Korea, [Digital Sound Resources for Korean Traditional Instruments](https://www.gugak.go.kr/digitaleum), [Korea Open Government License Type 1, Attribution](https://www.kogl.or.kr/info/licenseType1.do). Excerpts were trimmed, level-adjusted and converted for playback.

Keep the credit and source links with redistributed recordings and works using them. Describe your changes. The National Gugak Center does not endorse this project. The source tables above map each take to its recording. User-imported material retains its own terms.
