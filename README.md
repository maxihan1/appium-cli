# appium-cli

코딩 에이전트용 Appium CLI. 웹의 `playwright-cli` 처럼 **snapshot → ref → 액션** 루프로 Android 앱을 눌러 가며 요소 주소(`~desc` · `id=`)를 고르고, 액션마다 WebdriverIO 코드 한 줄을 낸다.
화면은 파일로 떨어지고 경로만 돌아온다 — MCP 처럼 화면 XML 이 대화에 실리지 않는다.

## 설치

```bash
npm i -D github:maxihan1/appium-cli#v0.4.0   # private 저장소 — git 이 GitHub 에 로그인돼 있어야 한다
npx appium-cli help
```

Node 22 이상. 런타임 의존성은 없다(설치할 때 `prepare` 가 TypeScript 를 빌드한다).

## 루프

```bash
npx appium-cli devices                         # 디바이스 팜이면: 폰과 상태
npx appium-cli hold --minutes 30               # 폰을 잡는다 (앱이 패키지 이름이면 그 앱이 깔린 빈 폰 · 누가 쓰는 중인 폰은 같은 계정이어도 거절)
npx appium-cli -s=probe open                   # 앱을 띄우고 첫 화면을 찍는다
npx appium-cli -s=probe find --regex "/log ?in/i"
npx appium-cli -s=probe tap e19                # Ran: await driver.$('~menu item log in').click()
npx appium-cli -s=probe tap '~open menu'       # ref 대신 선택자도 된다 — 지금 화면에서 찾는다(앱이 뜨는 동안 10초까지 기다린다)
npx appium-cli -s=probe long-press e19         # Ran: await 길게누르기(driver, '~…') — --ms 1200(기본, kit 과 같다) 만큼 길게
npx appium-cli -s=probe double-tap '~item'     # Ran: await 두번누르기(await driver.$('~item').getElement()) — 같은 자리를 짧게 두 번
npx appium-cli -s=probe swipe-in '~deals' left # Ran: await 요소안에서밀기(driver, '~deals', '왼쪽') — 그 요소 안에서만 민다(가로 상품 줄 · 밀어서 삭제 · 아래 시트 · 슬라이더)
npx appium-cli -s=probe drag e7 e9             # Ran: await 끌어놓기(driver, '<어디서>', '<어디로>') — 앞 요소를 뒤 요소 가운데로 끌어 놓는다
npx appium-cli -s=probe pinch-open '~map'      # Ran: await 벌리기(driver, '~map') — 두 손가락을 벌린다(pinch-close 는 오므리기)
npx appium-cli -s=probe draw '~sign' 10,50 50,30 90,60   # Ran: await 요소위에그리기(driver, '~sign', [[10, 50], [50, 30], [90, 60]]) — 요소 안 %(0~100) 자리를 누른 채 이어 긋는다(서명 칸 · 패턴 잠금)
npx appium-cli -s=probe exec 'mobile: getSystemBars'   # 읽기만 하는 Appium 명령 — 살펴보기 전용, 폰 셸 · 부품이 있는 명령은 거절
npx appium-cli -s=probe tap-xy 540 1200        # 좌표를 누른다 — 눌러 보기만, Ran 줄은 주석뿐(요소가 없는 자리는 케이스에서 보류다)
npx appium-cli -s=probe clear '~search'       # Ran: await 칸비우기(await driver.$('~search').getElement()) — 칸을 비운다
npx appium-cli -s=probe press home             # Ran: await 키누르기(driver, '홈') — recent · delete · tab · paste 도
npx appium-cli -s=probe type 123456            # Ran: await 포커스칸에치기(driver, '123456') — 포커스 칸에 키를 하나씩(인증번호 여섯 칸)
npx appium-cli -s=probe clipboard write A1     # Ran: await 클립보드쓰기(driver, 'A1') — 인자 없이 부르면 읽는다(클립보드읽기)
npx appium-cli -s=probe background 5           # Ran: await 뒤로보냈다오기(driver, 5) — 앱을 5초 뒤로 보냈다 돌아온다
npx appium-cli -s=probe deeplink shop://item/7 # Ran: await 딥링크열기(driver, 'shop://item/7') — 시험 대상 앱으로 그 화면을 연다
npx appium-cli -s=probe screen-off-on          # Ran: await 화면껐다켜기(driver) — 화면을 껐다 켠다(잠금 · 풀기)
npx appium-cli -s=probe reinstall              # Ran: await 앱다시깔기(driver) — 시험 대상 앱을 지우고 다시 깐다(스토어 앱은 안 지운다)
npx appium-cli -s=probe wait '~Saved'          # Ran: await 뜰때까지(driver, '~Saved') · Waited: 420ms · 새 화면 (--gone 이면 사라질때까지 · --timeout 10000 · 못 되면 종료 코드 1)
npx appium-cli -s=probe wait --text '저장됨'     # 글자를 가진 요소 — Ran 줄은 없다
npx appium-cli -s=probe tap e3 && npx appium-cli -s=probe toast   # Toast: 「저장됐어요」 — 누른 바로 뒤에 부른다, 못 봤으면 종료 코드 1 (--timeout 5000)
npx appium-cli -s=probe tap 'android=new UiSelector().resourceId("tags").childSelector(new UiSelector().text("할인"))'   # 부모 꼴 · 뜨는 창 꼴(UiSelector)도 받는다
npx appium-cli -s=probe count 'android=…'       # Count: 1 — 하나만 맞는다 · 맞은 자리마다 같은 자리의 ref (generate-locator '<선택자>' 는 하나일 때만 코드)
npx appium-cli -s=probe visible '~Saved'        # Ran: await 보이나(driver, '~Saved') · Visible: 예|아니오 — 기다리지 않는다
npx appium-cli -s=probe wait-any '~Login' '~Home'   # Ran: await 먼저뜨는것(driver, { … }) · Found: ~Home (--timeout 30000 · 못 되면 종료 코드 1)
npx appium-cli -s=probe scroll-to '리뷰'          # Ran: await 스크롤해서찾기(driver, '리뷰') — 첫 목록을 그 글자가 보일 때까지 굴린다
npx appium-cli -s=probe info                    # 앱이 떠 있나 · 화면 · 키보드 · 폰 기종 · 배터리 — 막힌 줄은 모름
npx appium-cli -s=probe settings waitForIdleTimeout=1000   # 드라이버 설정 보기 · 바꾸기 — 케이스는 움직이는화면에서 구간으로 쓴다
npx appium-cli -s=probe screenshot e3           # 그 요소만 찍는다
npx appium-cli -s=probe fill e11 'bob@example.com'
npx appium-cli -s=probe fill e12 '10203040' --submit   # 넣은 뒤 키보드 완료(mobile: performEditorAction done) — Ran 줄 둘
npx appium-cli -s=probe hide-keyboard          # 키보드가 아래 버튼을 가리면 — Ran: await driver.hideKeyboard()
npx appium-cli -s=probe generate-locator e17   # driver.$('~Login button')
npx appium-cli -s=probe contexts                # 웹뷰 맥락 목록 (NATIVE_APP · WEBVIEW_<꾸러미>) — 웹뷰 디버깅을 켠 빌드라야 보인다
npx appium-cli -s=probe context WEBVIEW_com.shop   # 웹 맥락으로 — 웹 화면 줄은 [ref=wN], 선택자는 웹 케이스 순서의 WebdriverIO 꼴('[data-testid="…"]' · 'aria/이름' · 'button=글' · CSS)
npx appium-cli -s=probe app restart            # Ran: await 앱다시켜기(driver, '…') — intent 인자가 있으면 인자로켜기(driver, { … }) · 새 화면
npx appium-cli -s=probe app clear              # Ran: await 앱비우기(driver) — 앱 데이터를 지우고 다시 띄운다
npx appium-cli -s=probe permission             # 시험 대상 앱이 요청한 권한마다 줌 · 안 줌
npx appium-cli -s=probe permission grant CAMERA # 창 없이 준다(revoke 는 뺀다 — 앱이 꺼져 다시 띄운다) · Was: 앞 상태 · 되돌릴 명령 — 케이스는 권한상태에서 구간
npx appium-cli -s=probe phone                   # 폰 상태 — 방향 · 와이파이 · 모바일 데이터 · 어두운 화면 · 글자 크기 · 시각
npx appium-cli -s=probe phone network off       # 와이파이 · 데이터를 끊는다(rotate landscape · location 37.56 126.97 · dark on · font 1.3 도) · Was: 앞 상태 · 되돌릴 명령 — 케이스는 폰상태에서 구간
npx appium-cli -s=probe phone time YYYY-MM-DD   # Ran: await 폰시각(driver, 'YYYY-MM-DD') · Time: 폰 시간대의 오늘
npx appium-cli -s=probe file push 사진           # 사진첩에 qa- 이름으로 넣는다(영상 · 파일 · --size <바이트> 도) · Ran: const 파일 = await 폰에파일넣기(driver, '사진')
npx appium-cli -s=probe file ls /sdcard/Download receipt.pdf   # 앱이 받은 파일이 있나 · Ran: await 폰파일있나(driver, '/sdcard/Download', 'receipt.pdf')
npx appium-cli -s=probe notifications           # Ran: await 알림창열기(driver) — 알림 창을 내리고 찍는다. 푸시는 tap, 닫기는 back
npx appium-cli -s=probe app front               # Ran: await driver.activateApp('<꾸러미>') — 다른 앱 · 시스템 화면을 본 뒤 시험 대상 앱으로 돌아온다
npx appium-cli -s=probe close
npx appium-cli release                         # 놓는다 — 팜이 깐 앱 · 앱 데이터를 지운다
```

`hold` 는 사용 시작마다 번호표(UUID)를 새로 만들어 본문 `ticket` 으로 싣고 `.appium-cli/ticket` 에 둔다. `release` 는 그 번호표를 실어 보내고, VISION 은 번호표가 같을 때만 반납을 받는다(Devicefarm ADR-068). 할당 시간이 지나 같은 계정의 다른 일이 그 폰을 잡았으면 VISION 이 409 로 거절해 그 일이 끊기지 않는다.
`release` 는 잡은 기록(`.appium-cli/held`)의 폰을 놓고 `PLATFORM_DEVICE_UDID` 는 보지 않는다(같은 계정의 다른 일이 쓰는 폰일 수 있다). VISION 이 409 로 거절하면 할당이 이미 풀린 것이라 잡은 기록을 지운다. `--udid` 는 번호표 없이 보내서 번호표 없는 사용(0.19.0 전 · 원격 화면)만 놓이고, 다른 폴더에서 `hold` 한 폰은 409 다.

`tap` · `long-press` · `double-tap` 은 누른 뒤 기다리는 동안 Toast · 스낵바(`…/snackbar_text`)가 보이면 출력 끝에 `Toast: 「글」` 줄을 덧붙인다. 한 번에 놓치면 `toast` 로 다시 본다. `wait` 의 선택자는 `~desc` · `id=…` · `android=…` 를 받는다(ref 는 화면마다 바뀐다) — 꾸러미 없는 `id=login_id` 도 맞춘다. `android=` 는 화면 글로 못 맞춰 폰에 물어 본다. 화면 줄의 `선택됨`(고른 탭) · `포커스`(입력을 받는 칸)는 화면 지문 · 화면 키에는 안 들어간다 — v0.6 과 같은 키가 나온다.

화면 한 줄이 요소 하나다. ref 는 마지막 화면에서만 유효하고, 액션마다 화면이 가라앉은 뒤 새로 찍힌다.

```
ViewGroup desc="Login button" 클릭 [56,1458][1024,1583] [ref=e17]
```

입력칸 경계값 케이스(최대 글자 · 필수 · 형식)를 만들 때는 그 요소의 원래 XML 속성을 본다 — 웹 작성의 `playwright cli eval` 자리다. 앞 다섯(class · resource-id · content-desc · text · hint, 있는 것만) 뒤는 알파벳 차례, 비밀번호 칸 text 는 안 낸다. UiAutomator2 가 주는 속성만 나온다(hint · 최대 글자가 없으면 없다). 화면 글처럼 이 값도 기대값 자료가 아니다.

```bash
npx appium-cli -s=probe attrs e11              # class=android.widget.EditText · resource-id=… · hint=… · bounds=… · focusable=true …(한 줄에 하나)
```

API 호출은 debug 빌드의 logcat(OkHttp `--> GET https://…`)에서 읽는다. 물음표 · `#` 뒤는 지운다.

```bash
npx appium-cli -s=probe logs                   # 첫 호출은 쌓인 줄을 버린다
npx appium-cli -s=probe logs --api             # 그 뒤 새 API 줄만: GET https://host/path
npx appium-cli apis --file logcat.txt          # 팜 logcat 파일 → [{"method","url","at"}]
npx appium-cli apis --session-id <id>          # 남이 연 session 에서 같은 JSON
```

디바이스 팜은 session 마다 영상 · logcat 을 남긴다(30일 보관). `artifacts` 가 받는다 — 받은 `logcat.txt` 는 `apis --file` 에 그대로 넣는다.

```bash
npx appium-cli -s=probe close                  # 번호를 남긴다
npx appium-cli -s=probe artifacts              # - video-1.mp4 2223904 bytes: .appium-cli/artifacts/<id>/video-1.mp4 …
npx appium-cli artifacts <sessionId> --out ev  # 남이 연 session · 다른 폴더
npx appium-cli apis --file .appium-cli/artifacts/<id>/logcat.txt
```

팜이 아직 만드는 중(`ready:false`)이면 15초까지 기다린다.

`app restart` · `app clear` 는 open 이 보낸 intent 인자(`--cap appium:optionalIntentArguments=…`)가 있으면 `activateApp` 대신 `mobile: startActivity`(`component: <꾸러미>/<activity>` · 같은 extras)로 다시 띄운다 — 서버 주소를 intent 로 받아 앱 데이터에 두는 앱(데모마켓)이 clear 뒤에도 같은 서버로 간다. `crawl --login` 도 판 사이에 같은 길로 띄운다. extras 깃발(`-e` · `--es` · `--esn` · `--ez` · `--ei` · `--el` · `--ef` · `--eu`)만 옮기고, 다른 인자면 앱을 건드리기 전에 거절한다. `Ran:` 은 글 인자(`-e` · `--es`)뿐이면 kit 부품 `인자로켜기` · `앱비우기` 에 `{ 이름: '값' }` 을 싣고, 다른 꼴이 끼면 같은 요청을 직접 부르는 줄(`mobile: clearApp` · `mobile: startActivity`)이다. 붙은 session 은 `--force` 가 있어야 한다.

`app launch <activity> -- <intent 인자>` 는 앱을 비우지 않고 그 activity 를 `mobile: startActivity`(`component: <꾸러미>/<activity>` · 같은 extras)로 띄운다. 앱 밖(Chrome OAuth)으로 로그인하는 앱이 테스트 빌드에 둔 로그인 입구(토큰을 intent 로 받는 activity)를 띄우는 데 쓴다. `--es` 같은 깃발은 `--` 뒤에 둔다(옵션으로 읽히지 않게). `Ran:` 줄과 오류(Appium 답 포함)에서는 글(`-e` · `--es`) · 주소(`--eu`) 값을 `***` 로 가린다. 숫자 · 참거짓과 4자 안 되는 값은 오류 글에서 안 가린다. `.` 으로 시작하는 activity 는 시험 대상 앱 꾸러미에 붙는다. applicationId 와 코드 꾸러미가 다른 빌드는 전체 클래스 이름을 준다. attach 로 붙은 session 은 꾸러미를 몰라 거절한다.

로컬 Appium(팜 아님)에서 영상이 필요하면 `record` 로 찍는다. 팜은 session 마다 영상을 남기니 `artifacts` 를 쓴다.

```bash
npx appium-cli -s=probe record start
npx appium-cli -s=probe record stop --out run.mp4   # - Video: run.mp4 (기본 .appium-cli/record-<시각>.mp4)
```

남이 연 session(kit 케이스 디버깅)에는 `attach` 로 붙는다. session 을 새로 열지 않고 지금 화면만 찍는다. `close` 는 그 session 을 닫지 않고 CLI 파일만 지운다(`.last` 도 안 남긴다).

```bash
npx appium-cli -s=kit attach <sessionId>       # session kit 붙음 (<id>) — 그 뒤 snapshot · tap · fill …
npx appium-cli -s=kit close                    # session kit 떼어냄 — <id> 는 열어 둔다
```

붙은 session 의 `logs` · `crawl` 은 `--force` 가 있어야 한다. Appium 은 logcat 줄을 session 마다 한 번만 주니 여기서 읽으면 케이스 쪽에서 그 줄이 사라진다(crawl 은 앱도 다시 띄운다).

앱 구조를 스스로 훑는다 — 지금 화면부터 눌러 가며 화면 키(`app:<activity>/<화면 이름표>`) · 화면 연결을 모은다.

```bash
npx appium-cli -s=probe crawl --max 50 --minutes 10   # → .appium-cli/crawl/list.json …
npx appium-cli -s=probe crawl --max 0 --minutes 0   # 상한 없음 — 장수 · 시간으로 안 멈추고 화면당 상한(누름 30 · 밀기 5 · 다시 로그인 3)만으로 끝난다
npx appium-cli -s=probe crawl --exclude '/설정|settings/i' --exclude 'com.shop:id/pay'   # 이름이 맞는 버튼은 안 누른다
npx appium-cli -s=probe crawl --out ../data/crawl --keep ../data/kept/index.json   # 저장본과 같음 · 바뀜 · 새 화면
```

`--login <스크립트>` 면 로그아웃 판을 돈 뒤 앱 데이터를 지우고(`mobile: clearApp`, 팜이 막으면 `terminateApp` 으로 끄기만) 스크립트로 로그인해 `로그인:<역할>` 판(`--role`, 기본 `일반 회원`)을 돈다. `--max` · `--minutes` 는 판마다 나눈다(앞 판이 덜 쓴 장수는 뒤로).
스크립트는 `appium-cli -s=<이름>` 뒤에 쓰는 명령을 한 줄에 하나씩 — `tap` · `fill`(`--submit` 도) · `back` · `swipe` · `hide-keyboard` · `app launch` 만, `tap` · `fill` 은 ref 대신 선택자(`~desc` · `id=…`)로, 띄어쓰기는 따옴표로 묶는다. 빈 줄 · `#` 줄은 건너뛴다. 끝나면 앱 첫 화면이어야 한다(크롤이 앱을 다시 띄워 거기서 경로를 누른다).

```
# login.txt — MDA
tap '~open menu'
tap '~menu item log in'
fill '~Username input field' bob@example.com
fill '~Password input field' 10203040
tap '~Login button'
```

앱 밖(Chrome OAuth)으로 로그인해 스크립트로 못 누르는 앱은 테스트 빌드의 로그인 입구를 `app launch` 한 줄로 띄운다. 로그아웃 판은 지금처럼 기본 activity 로 돌고, 로그인 판(다시 로그인 포함)은 앱을 비우고 띄운 뒤 이 줄로 입구를 띄운다. 토큰은 스크립트 파일에만 두고, 크롤 출력 · 결과 파일 · `Ran:` 줄 · 오류에서는 글 · 주소 extras 값이 `***` 로 가려진다.

```
# login.txt (Mastodon 테스트 빌드)
app launch .QaLoginActivity -- --es server https://mastodon.example --es token <토큰> --es clientId <값> --es clientSecret <값>
```

로그인 판에서 로그인 화면(아이디 칸 + 비밀번호 칸)이 뜨면 앱을 비우고 다시 로그인해 그 버튼을 한 번 더 누른다 — 또 뜨면 로그인 칸이 있는 화면으로 남기고 목록에서 뺀다. 로그아웃 버튼은 다시 로그인할 수 있을 때만 누른다. 다시 로그인은 세 번까지.

결과는 test_platform 크롤러 출력 꼴이다(`--out`, 기본 `.appium-cli/crawl/`) — 화면 키가 그쪽 주소 · 틀 자리에 든다. 시작할 때 그 폴더의 지난 결과(아래 상태 폴더 · json)만 지우고 다른 파일은 둔다. `--out` 이 파일 시스템 뿌리 · 홈 · 작업 폴더 자체나 그 위 폴더면, 또는 상태 폴더가 symlink 면 아무것도 지우지 않고 거절한다.

| 파일 | 내용 |
|------|------|
| `로그아웃/NNN.yml` · `로그인/NNN.yml` | 화면 파일 — `# <화면 키>` · 움직임 머리 줄(아래) · `# 입력칸: text 또는 password <desc 또는 id>[ · 읽기 전용]` · 화면 글. 번호는 판을 이어 매긴다 |
| `list.json` | `[{주소, 이름, 상태, 파일, 틀, 지문, 글자지문, 저장본?, 저장기록?}]` — 로그인 판에도 있는 키의 로그아웃 화면은 뺀다(시작 화면은 둘 다) |
| `links.json` | `[{상태, 틀, 연결: [{to, via: "버튼 「이름」"}]}]` — 빠진 로그아웃 화면의 연결은 같은 키의 로그인 화면에 합친다 |
| `apis.json` | `[{상태, 틀, api: [{method, url}]}]` — 누른 뒤 logcat 의 API 는 간 화면 몫(안 바뀌었으면 누른 화면) |
| `summary.json` | `{멈춘까닭, 상태들, 예외}` |
| `index.json` | 크롤 원자료(판 · 경로(`↓n` = 목록을 n 번 민다) · 탈퇴흐름 · 로그인풀림 · 확인 창 셈 · 다시 로그인 · 앱 비우기) |

화면 파일 머리의 움직임 줄은 「무엇이 있나」가 아니라 「어떻게 움직이나」다 — 화면마다 있을 때만, 같은 줄은 한 번, 20줄까지 붙는다. 글자 지문은 이 줄을 빼고 재서 `--keep` 저장본과 견주는 값이 안 흔들린다. `index.json` 의 화면에는 `움직임` 칸으로도 실린다.

- `# 계속 움직임: 누른 뒤 기다리는 동안(최대 3초) 화면 글이 멈추지 않았다 — 기다릴 때 움직이는화면에서 를 쓴다` — 화면이 바뀐 뒤에도 읽을 때마다 글이 달랐다(애니메이션 · 자동 넘김)
- `# 앱 밖: 버튼 「<이름>」 → <꾸러미 이름>` — 누르니 크롤하는 앱이 아닌 앱(Chrome 로그인 · 권한 창)이 떴다. 누른 화면 몫이다
- `# 굴림: 목록 「<desc 또는 id 또는 이름 없음>」[ — 밀면 새 줄이 보인다]` — 스크롤 목록(가장 큰 것). 밀어서 새 누를 것이 보였으면 끝에 뒷말이 붙는다
- `# 같은 id: id=<id> N개 · …` — 한 화면에 같은 resource-id 가 두 번 넘게(목록 줄이 되풀이된다). 많은 차례로 5개까지, `android:` id 는 뺀다
- `# 잠깐 뜸: 「<글>」 ← 버튼 「<이름>」` — 누른 뒤 기다리는 동안 Toast · 스낵바(`…/snackbar_text`)로 뜬 글. 3개까지 · 40자까지. 바탕 화면 · 다른 앱으로 간 누르기는 안 적는다
- `# 확인 창: 「<제목 / 본문>」 ← 버튼 「<이름>」` — 누른 뒤 Android 확인 창이 떴다(`android:id/alertTitle` · `message`). 창은 지금처럼 닫는다

`--keep` 은 test_platform 저장본(`{판: 1, 항목: [{키, 상태, 틀, 주소, 지문, 글자지문, 기록, 훑은날}]}`)을 받는다 — 글자지문이 같고 30일 안이면 같음.

화면 후보를 다 누르면 그 화면의 스크롤 요소(가장 큰 것)를 위로 밀어(`mobile: swipeGesture` up) 처음 보는 이름의 후보도 누른다 — 새 후보가 없으면 그만, 화면당 다섯 번 · 누름 30 번까지. 같은 이름이 줄마다 되풀이되는 목록(상품 칸)은 한 번만 누르니 밀어도 새 후보가 없다. 그렇게 간 화면의 경로(`index.json` `path`)에는 `↓<n>`(그 화면 목록을 위로 n 번 민다) 걸음이 든다 — `["to list", "↓2", "item 7"]`. 화면 키는 컨테이너에서 나와 밀어도 안 바뀐다.

back 이 다른 화면(서랍 항목 → 바탕 화면)으로 가면 다음 화면에 가기 전에 지금 화면에서 이미 본 연결로 가장 짧은 길을 먼저 누르고(화면마다 키를 본다, 길이 없으면 back 한 번 뒤 다시 찾고) 길이 없거나 어긋날 때만 앱을 다시 띄워 경로를 다시 누른다 — 요약 줄 `재시작 n번 · 지름길 n번(못 닿음 n)`, `index.json` `restarts` · `지름길`.

안 누르는 것 — 로그아웃(로그인 판에서 다시 로그인할 수 있을 때만 누른다) · 12자 이하 이름이나 resource-id 에 위험 글자(삭제 · 결제 · 담기 · 해지 · delete · remove …)가 든 버튼 · `--exclude` 식에 맞는 이름(desc → id → 글자). 탈퇴 버튼은 누르되 그 뒤 화면(이름에 탈퇴가 든 화면도)에서는 아무것도 안 누른다. 누른 뒤 Android 확인 창이 뜨면 탈퇴 · 되돌릴 수 없음 경고 · 입력칸이면 back, 아니면 확인 버튼 하나를 누른다(`index.json` `dialogs`). 아이디 칸 + 비밀번호 칸이 같이 뜬 화면은 `로그인풀림: true`(로그아웃 판에서는 표시만).

## 화면 키 · 라이브러리

케이스 ↔ 화면을 잇는 재료다 — 앱 화면 파일(page object)에 화면 주소 값으로 지금 화면 키를 적는다. 키는 crawl 이 남기는 것과 같은 규칙이다.

이름표는 본문 컨테이너의 desc → resource-id 이고, resource-id 컨테이너 안에 툴바가 있으면 그 제목을 `/<제목>` 으로 붙인다(숫자는 0). 모든 화면을 한 틀에 끼우는 fragment 앱(Mastodon `fragment_wrap`)이 화면마다 다른 키를 받는다. v0.20 부터다.

```bash
npx appium-cli -s=probe screen                 # app:.Main/login screen · Login   (이름이 없으면 키만)
```

test_platform kit · 러너 · 스캐너는 CLI 를 띄우지 않고 같은 규칙을 부른다.

```ts
import { screenKey, parseSource, apiLines, farmArtifacts } from 'appium-cli';

screenKey(xml, '.Main');        // { key: 'app:.Main/login screen', name: 'Login', structFp: '3f2a…' } — xml 은 GET /session/:id/source, '.Main' 은 current_activity
parseSource(xml);               // { 글, refs, width, height } — snapshot 파일과 같은 글 · ref 표
apiLines(logcatLines);          // [{ method, url, at }] — apis --file 과 같다 (둘째 인자로 꼴 바꾸기)
await farmArtifacts('http://farm:4723/wd/hub', sessionId, 'out', { token });   // { files: [{ name, bytes, path }], errors } — artifacts 와 같다
```

## 연결

| 값 | 옵션 | 환경값 |
|----|------|--------|
| Appium 주소 | `--url` | `PLATFORM_APPIUM_URL` (없으면 `http://127.0.0.1:4723`) |
| 팜 토큰 (Bearer) | `--token` | `PLATFORM_APPIUM_TOKEN` |
| 앱 — apk 경로 또는 URL. 폰에 스토어로 깐 앱은 패키지 이름(`com.shop.app` — 깔지 않고 `appium:appPackage` 로 켠다) | `--app` | `PLATFORM_APP` |
| 폰 지정 | `--udid` | `PLATFORM_DEVICE_UDID` |
| `hold` 가 팜 화면에 보일 요청한 사람. 앞뒤 공백을 지우고 40자로 자른다. 줄바꿈 · 보이지 않는 문자가 있으면 안 싣는다 | — | `PLATFORM_APPIUM_REQUESTED_BY` |
| `hold` 가 팜 화면에 보일 용도. `authoring`(테스트 작성) · `run`(실행)만 싣는다 | — | `PLATFORM_APPIUM_PURPOSE` |
| 팜 폰 고르기 (`os>=13,model=SM-*`) | `--filter` | — |
| API 줄 꼴 (모임 둘: method · url) | `--api-pattern` | — |
| capabilities 더하기 (`open`, 여러 번 · 값이 JSON 이면 JSON · 기본값을 덮는다) | `--cap <키=값>` | — |

팜 · 컨테이너는 `adb reverse` 를 못 쓰니 앱 서버 주소 같은 값은 `--cap` 으로 준다(데모마켓 예).

```bash
npx appium-cli -s=probe open --app https://farm/demo-market.apk \
  --cap appium:optionalIntentArguments='--es server http://host:3002' \
  --cap appium:autoGrantPermissions=true \
  --cap appium:logcatFilterSpecs='["OkHttp:D","*:S"]'
```

Jetpack Compose 앱(`testTagsAsResourceId` — resource-id 가 `login_id` 처럼 꾸러미 없이 온다)은 `--cap appium:disableIdLocatorAutocompletion=true` 를 더한다.
UiAutomator2 가 꾸러미 없는 id 에 `<pkg>:id/` 를 붙여 찾아서 `id=login_id` 가 안 찾힌다. 같은 이름의 `~login_id` 는 입력칸이 아니라 그 안의 View 라 `fill` 이 안 된다(실측 — 데모마켓).
케이스를 돌리는 쪽(kit)도 같은 capability 가 있어야 `id=` 선택자가 통한다. `crawl` 은 이 경우 좌표로 누른다.

에이전트 지침은 [`skill/SKILL.md`](skill/SKILL.md), 결정과 실측은 [`context-notes.md`](context-notes.md), 진행판은 [`docs/wbs.md`](docs/wbs.md).

## 개발

```bash
npm test          # vitest
npm run typecheck
npm run build     # dist/
```
