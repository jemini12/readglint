# readglint Safari 배포

## 배포 파일

- `readglint-Safari-v0.4.6.zip`은 루트에 `manifest.json`이 있는 확장 프로그램 리소스입니다. 지원하는 Safari의 임시 확장 기능으로 테스트할 수 있습니다.
- 소스 패키지에는 자동 검사, 확장 프로그램 리소스, macOS용 Xcode 프로젝트 생성 스크립트가 포함되어 있습니다.
- App Store 제출에는 macOS에서 생성하고 서명한 앱 아카이브가 필요합니다.

## macOS 앱 생성 및 서명

1. macOS에 Xcode를 설치하고 `xcode-select -p`가 사용하려는 Xcode를 가리키는지 확인합니다. 테스트용 Safari는 16.4 이상을 사용합니다.
2. Apple Developer 계정에서 사용할 앱 번들 ID를 결정합니다. 다음 예제에서는 `com.example.readglint`를 실제 소유한 ID로 바꿉니다.

   ```sh
   npm run verify
   npm run package
   npm run safari:project -- com.example.readglint
   open dist/xcode/readglint/readglint.xcodeproj
   ```

3. Xcode에서 **readglint 앱과 Safari Extension 두 대상**의 Signing & Capabilities에 같은 Apple Developer 팀을 설정합니다. 생성된 확장 대상에는 앱과 구별되는 번들 ID가 있어야 합니다. 두 대상의 Marketing Version을 `0.4.6`으로 맞추고, Build 번호에는 App Store Connect에 이미 올린 번호보다 큰 값을 사용합니다. App Store 표시용 앱 아이콘과 메타데이터를 확인합니다.
4. macOS에서 앱을 빌드하고 실행합니다. Safari의 확장 프로그램 설정에서 readglint를 활성화한 다음 [실제 Safari 체크리스트](SAFARI-TEST.md)를 실행합니다. 확장 프로그램 권한을 허용하거나 거절했을 때의 사용 흐름도 확인합니다.
5. App Store Connect에 해당 번들 ID로 앱 레코드를 만듭니다. 소개, 스크린샷, 지원 URL, 개인정보 처리방침 URL 및 앱 개인정보 항목을 채웁니다. 개인정보 문구는 아래 초안을 실제 운영 정보에 맞게 검토한 후 게시합니다.
6. Xcode에서 **Product → Archive**를 실행합니다. Organizer에서 아카이브를 검증하고 App Store Connect에 업로드합니다. 해당 빌드로 검토를 요청하기 전에 [체크리스트](SAFARI-TEST.md) 결과와 스토어 메타데이터를 확인합니다.

생성기는 확장 리소스를 Xcode 프로젝트로 복사합니다. 이 프로젝트의 생성, 아카이브 및 서명은 macOS에서 확인해야 합니다. 소스를 바꾼 뒤에는 기존 Xcode의 서명 설정을 보존하면서 리소스를 다시 동기화하고, 두 대상의 버전과 빌드 번호를 갱신합니다.

## 개인정보 처리방침에 포함할 제품 정보

readglint는 Safari에서 사용자가 선택한 ChatGPT, Claude, Gemini 답변에 읽기 기능을 제공합니다. 사이트 접근 권한은 해당 서비스의 웹 호스트에 한정됩니다.

새 탭에서 선택한 답변을 찾기 위해 대상 탭 번호, 대화 주소, 지원되는 경우 메시지 식별자, 답변의 지문과 길이 등을 Safari의 확장 프로그램 세션 저장소에 임시로 둡니다. 전달 정보는 2분 후 사용이 만료되며, 수령하거나 대상 탭을 닫으면 정리합니다. 독립 Reader에 불러온 답변과 붙여넣은 텍스트는 해당 탭의 메모리에서 처리합니다. 선택한 도구 위치는 Safari의 확장 프로그램 로컬 저장소에 보관합니다. readglint는 자체 서버, 분석 도구 또는 계정 시스템을 사용하지 않습니다.

원본 대화를 새 탭에서 열면 브라우저가 해당 AI 서비스에 접속합니다. 독립 Reader에서 외부 이미지나 링크를 직접 열면 브라우저가 해당 주소에 접속하며, 그 사이트의 개인정보 처리방침이 적용됩니다. readglint는 답변 원문이나 로그인 토큰을 개발자에게 전송하지 않습니다.

게시 전 운영 주체, 연락처, 시행일, 공개 지원 주소를 추가합니다.
