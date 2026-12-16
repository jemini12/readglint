# readglint

Your reading companion for AI.

ChatGPT, Claude, Gemini 웹 답변을 Safari에서 집중해서 읽는 확장 프로그램입니다. 선택한 답변을 새 탭에서 찾아 원본 DOM과 레이아웃을 유지한 채 주변 화면을 가립니다. 독립 Reader에서 Markdown이나 텍스트를 붙여넣어 읽을 수도 있습니다.

## 개발 및 패키징

Node.js 18 이상, `zip`, `unzip`이 필요합니다.

```sh
npm run verify
npm run package
```

검사는 문법, Manifest의 로컬 파일 참조, 모의 DOM 및 확장 API 동작을 확인합니다. 패키징은 `dist/readglint-Safari-v0.4.1.zip`을 만들고 각 파일을 소스와 대조합니다. npm 의존성 설치는 필요하지 않습니다.

- [설치 및 사용 안내](extension/README.md)
- [macOS Xcode 프로젝트 생성, 서명 및 App Store 제출 절차](docs/RELEASE.md)
- [실제 Safari 검증 체크리스트](docs/SAFARI-TEST.md)
- [v0.3.1 개발 인수인계](docs/HANDOFF.md)

## v0.4.1 변경 사항

- 떠 있는 도구는 기본적으로 버튼 하나로 접힙니다. 마우스를 올리거나 터치·키보드로 버튼을 누르면 펼쳐집니다. 버튼을 드래그하거나 ‘도구 위치’를 선택해 네 모서리로 옮길 수 있습니다. 위치 설정은 각 지원 사이트와 읽기 모드에 적용됩니다.

## v0.4.0 변경 사항

- 답변이 재생성되어 같은 대화 턴의 ID를 공유하는 경우, 다른 답변을 그 ID만으로 선택하지 않습니다. 생성 중 답변은 원래 답변의 전체 지문이 일치할 때 이어진 내용으로 인식합니다.
- 같은 새 탭에서 여러 요청이 동시에 도착해도 전달 정보는 한 번만 수령할 수 있습니다. 티켓 저장에 실패하면 빈 탭을 정리합니다.
- 집중 모드에서 가려진 주변 컨트롤을 키보드 탐색에서 제외하고, 종료하면 상태를 복원합니다.
- 콘텐츠 보안 정책이 인라인 CSS를 차단하는 페이지에서도 집중 모드 버튼과 독립 패널에 스타일을 적용합니다.
- 독립 Reader의 네트워크 이미지는 불러오기 버튼을 누를 때 로드합니다. 복사 가능한 이미지 픽셀과 인라인 이미지는 바로 표시합니다.
- macOS에서 Apple 공식 도구로 Xcode 프로젝트를 생성하는 명령과 제출 절차를 추가했습니다.

Linux에서 자동 검사와 ZIP 패키징을 검증했습니다. Chromium에서도 테스트 페이지와 모의 확장 API를 사용해 세 서비스의 집중 모드 진입·복원, 원래 탭의 초안 보존, 독립 Reader를 확인했습니다. macOS Safari의 실서비스 동작, Xcode 프로젝트 생성, 코드 서명과 App Store 제출은 macOS 환경에서 확인해야 합니다.

## 라이선스

Marked의 라이선스는 [extension/vendor/marked-LICENSE.txt](extension/vendor/marked-LICENSE.txt)에 포함되어 있습니다. readglint 자체의 공개 배포 라이선스는 지정되지 않았습니다.
