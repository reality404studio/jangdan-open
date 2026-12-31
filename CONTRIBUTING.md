# 기여하기 · Contributing

음악 규칙, 연주, 웹 화면을 독립적으로 바꿀 수 있습니다. 작은 변경 하나와 그 차이를 확인할 수 있는 테스트를 함께 보내 주세요. 한국어와 영어 모두 환영합니다.

1. `npm ci`로 설치합니다. `npm run test:core`로 모듈을 확인하고 `npm test`로 저장·화면 동작까지 확인합니다.
2. `npm run build` 후 `npm run serve`에서 같은 계이름이나 직접 만든 MIDI로 원곡과 편곡을 비교합니다. 연주를 고쳤다면 `npm run sanjo:panel`로 같은 줄의 반복과 이웃 줄의 여운을 확인합니다.
3. 변경한 조건, 들리는 차이, 자동 검사 결과를 구분해 기록합니다. 악보 비교에는 입력과 `seed`를, 소리 비교에는 같은 트랙 ID와 재생 설정을 남깁니다.

[모듈 경계](docs/architecture.md)를 유지합니다. 악보와 저장 형식은 `score`, 음 선택과 시김새 지시는 `arranger`, 손짓과 녹음 선택은 `instruments`, 화면과 브라우저 저장은 `apps/studio`에서 다룹니다. 사용자가 가져온 원곡과 저장한 곡은 보존합니다.

본인이 공유할 수 있는 코드와 테스트 자료를 사용하세요. 녹음은 출처, 이용 조건, 발췌·가공 내역을 [음원 안내](SAMPLES.md)에 적습니다. 개인 작업곡, 녹음 원본 ZIP, 비밀 키, 배포 설정, 빌드 결과물은 커밋에서 제외합니다.

## English

Use `npm ci`, `npm test` and `npm run build`. A focused change with a repeatable example is easiest to review. Keep the arranger and the instrument engine independent and preserve saved scores. For listening comparisons, hold the score, track IDs and level constant. Report listening preferences separately from test results.

Use only material you can share. Document the source, terms and processing of any recording. Omit private compositions, raw archives, secrets and generated builds. Original code is licensed under MIT. Recordings have [separate terms](SAMPLES.md).
