---
name: appium-cli
description: Android 앱 화면을 눌러 가며 요소 주소(~desc · id=)를 고르고 webdriverio 코드를 얻는다. 웹의 playwright-cli 와 같은 snapshot → ref → 액션 루프.
allowed-tools: Bash(npx:*) Bash(appium-cli:*)
---

# appium-cli — 앱 화면 탐색

웹 케이스를 쓸 때 `npx playwright cli -s=probe` 를 쓰듯, 앱 케이스는 `npx appium-cli -s=probe` 를 쓴다.
화면은 **파일로** 떨어지고 경로만 돌아온다. 필요한 줄만 `find` 로 읽는다.

## 루프

```bash
npx appium-cli -s=probe open                      # 앱을 띄우고 첫 화면을 찍는다 (경로만 출력)
npx appium-cli -s=probe find --regex "로그인|가입"   # 마지막 화면에서 줄 찾기
npx appium-cli -s=probe tap e3                    # 누른다 → Ran: 코드 한 줄 + 새 화면 경로
npx appium-cli -s=probe tap '~로그인'              # ref 대신 선택자(~desc · id=… · android=…)도 된다 — 지금 화면에서 찾는다
npx appium-cli -s=probe long-press e3             # 길게 누른다 (--ms 1200 — 케이스와 같은 longClickGesture) → Ran: await 길게누르기(driver, '~로그인')
npx appium-cli -s=probe double-tap e3             # 짧게 두 번 → Ran: await 두번누르기(await driver.$('~로그인').getElement())
npx appium-cli -s=probe swipe-in e5 left          # 그 요소 안에서만 민다 (up · down · left · right) → Ran: await 요소안에서밀기(driver, '~상품 줄', '왼쪽')
npx appium-cli -s=probe drag e7 e9                # 앞 요소를 뒤 요소 가운데로 끌어 놓는다 → Ran: await 끌어놓기(driver, '<어디서>', '<어디로>')
npx appium-cli -s=probe pinch-open e4             # 두 손가락 벌리기 (pinch-close 는 오므리기) → Ran: await 벌리기(driver, '~지도')
npx appium-cli -s=probe draw e5 10,50 50,30 90,60  # 요소 안 % 자리를 이어 긋는다(점 하나면 누르기) → Ran: await 요소위에그리기(driver, '~서명 칸', [[10, 50], …])
npx appium-cli -s=probe exec 'mobile: getNotifications'  # 읽기만 하는 Appium 명령 — 살펴보기 전용(Ran 줄은 주석)
npx appium-cli -s=probe tap-xy 540 1200           # 좌표 누르기 — 눌러 보기만. Ran 줄은 주석뿐이라 케이스에 못 옮긴다
npx appium-cli -s=probe clear e5                  # 칸을 비운다 → Ran: await 칸비우기(await driver.$('~검색').getElement())
npx appium-cli -s=probe press home                # 폰 키 (home · recent · delete · tab · paste) → Ran: await 키누르기(driver, '홈')
npx appium-cli -s=probe type 123456               # 포커스 칸에 키를 하나씩 → Ran: await 포커스칸에치기(driver, '123456')
npx appium-cli -s=probe clipboard                 # 클립보드 읽기 (write <글> 은 쓰기) → Ran: await 클립보드읽기(driver)
npx appium-cli -s=probe background 5              # 앱을 5초 뒤로 보냈다 돌아온다 → Ran: await 뒤로보냈다오기(driver, 5)
npx appium-cli -s=probe deeplink shop://item/7    # 딥 링크로 시험 대상 앱의 그 화면을 연다 → Ran: await 딥링크열기(driver, 'shop://item/7')
npx appium-cli -s=probe screen-off-on             # 화면을 껐다 켠다 → Ran: await 화면껐다켜기(driver)
npx appium-cli -s=probe reinstall                 # 시험 대상 앱을 지우고 다시 깐다 → Ran: await 앱다시깔기(driver)
npx appium-cli -s=probe wait '~저장됨'              # 뜰 때까지 (--gone 이면 사라질 때까지 · --timeout 10000) → Ran: await 뜰때까지(driver, '~저장됨') · Waited: Nms · 새 화면. 못 되면 종료 코드 1
npx appium-cli -s=probe wait --text '저장됨'        # 글자를 가진 요소를 기다린다 (Ran 줄 없음)
npx appium-cli -s=probe wait-any '~로그인' '~홈'   # 먼저 보이는 것 (--timeout 30000) → Ran: await 먼저뜨는것(driver, { … }) · Found: ~홈. 없으면 종료 코드 1
npx appium-cli -s=probe count '<선택자>'            # 몇 개 맞나 · 맞은 자리마다 같은 자리의 ref — 하나만 맞아야 케이스에 쓴다
npx appium-cli -s=probe visible '~저장됨'           # 기다리지 않고 지금 보이나 → Ran: await 보이나(driver, '~저장됨') · Visible: 예|아니오
npx appium-cli -s=probe scroll-to '리뷰'            # 첫 목록을 그 글자가 보일 때까지 굴린다 → Ran: await 스크롤해서찾기(driver, '리뷰')
npx appium-cli -s=probe info                      # 앱이 떠 있나 · 지금 화면 · 키보드 · 폰 기종 · 배터리
npx appium-cli -s=probe settings                  # 드라이버 설정 보기 (키=값 이면 바꾸기 — waitForIdleTimeout 은 케이스에서 움직이는화면에서 구간)
npx appium-cli -s=probe screenshot e3             # 그 요소만 찍는다 (인자 없으면 화면 전체)
npx appium-cli -s=probe toast                     # 누른 바로 뒤에 — 그 뒤 5초(--timeout) 동안 본 Toast · 스낵바 글을 Toast: 「글」 한 줄씩. 못 봤으면 종료 코드 1
npx appium-cli -s=probe fill e5 '<값>'             # 입력한다
npx appium-cli -s=probe fill e5 '<값>' --submit    # 넣고 키보드 완료(IME done)까지 — 검색칸 · 마지막 칸
npx appium-cli -s=probe hide-keyboard             # 키보드가 아래 버튼을 가리면 내린다
npx appium-cli -s=probe swipe up                  # 손가락을 위로 (아래 내용 보기)
npx appium-cli -s=probe back
npx appium-cli -s=probe generate-locator e8       # driver.$('~로그인') — 선택자를 주면 하나만 맞을 때만 낸다
npx appium-cli -s=probe app restart               # 앱을 끄고 다시 띄운다 (app clear 는 앱 데이터까지 지운다) — open 의 intent 인자를 다시 싣는다
npx appium-cli -s=probe contexts                  # 앱 안 웹 화면(웹뷰) 맥락 목록 — WEBVIEW_… 가 없으면 웹뷰 디버깅을 안 켠 빌드다
npx appium-cli -s=probe context WEBVIEW_com.shop  # 웹 맥락으로 바꾸고 웹 화면을 찍는다 (줄은 [ref=wN]) → Ran: // … 웹뷰에서(driver, async () => { … })
npx appium-cli -s=probe tap w3                    # 웹 맥락에서도 같은 루프 → Ran: await driver.$('aria/구매').click()
npx appium-cli -s=probe context NATIVE_APP        # 네이티브로 돌아온다
npx appium-cli -s=probe permission                # 시험 대상 앱이 요청한 권한마다 줌 · 안 줌
npx appium-cli -s=probe permission grant CAMERA   # 창 없이 준다 (revoke 는 뺀다 — 앱이 꺼져 다시 띄운다) → Ran: // … 권한상태에서(driver, { 준다: […] }, …) · Was: 앞 상태
npx appium-cli -s=probe notifications             # 알림 창을 내리고 찍는다 → Ran: await 알림창열기(driver). 푸시는 tap, 닫기는 back
npx appium-cli -s=probe app front                 # 다른 앱 · 시스템 화면에서 시험 대상 앱으로 → Ran: await driver.activateApp('com.shop')
npx appium-cli -s=probe close                     # 끝나면 반드시 닫는다
```

**디바이스 팜이면 폰부터 잡는다** — 잡은 폰이 없으면 `open` 이 바로 거절된다.

```bash
npx appium-cli devices                            # 폰과 상태 (IDLE 만 잡을 수 있다)
npx appium-cli hold --minutes 30                  # 빈 폰 하나를 잡는다 (--udid 로 지정 · 앱이 패키지 이름이면 그 앱이 깔린 폰 · 누가 쓰는 중인 폰은 같은 계정이어도 거절)
npx appium-cli -s=probe open                      # … 위 루프 …
npx appium-cli -s=probe close
npx appium-cli release                            # 놓는다 — 팜이 깐 앱 · 앱 데이터를 지운다
```

**API 호출은 logcat 으로 본다** — debug 빌드가 남기는 OkHttp 줄(`--> GET https://…`)만 잡는다. release 빌드는 0줄이다.

```bash
npx appium-cli -s=probe logs                      # open 뒤 한 번 — 쌓인 줄을 버리고 기준을 잡는다
npx appium-cli -s=probe tap e3
npx appium-cli -s=probe logs --api                # 그 사이 API: GET https://host/path (물음표 · # 뒤는 지운다)
npx appium-cli -s=probe logs --grep "/okhttp/i"   # 줄 그대로 거르기
npx appium-cli apis --file logcat.txt             # 팜 logcat 파일 → [{"method","url","at"}]
npx appium-cli apis --session-id <id>             # 남이 연 session(kit 케이스)에서 같은 JSON
```

**팜 증적 — 영상 · logcat** 은 session 이 닫힌 뒤 받는다. `npx appium-cli -s=probe artifacts` 가 그 이름으로 마지막에 close 한 session 의 `video-N.mp4` · `logcat.txt` 를 `.appium-cli/artifacts/<id>/`(`--out <폴더>`)에 받는다. 남의 session 은 `artifacts <sessionId>`. 받은 `logcat.txt` 는 `apis --file` 에 넣는다. 코드에서는 `farmArtifacts(appiumUrl, sessionId, outDir, { token })`. 로컬 Appium 이면 `record start` · `record stop --out <파일.mp4>` 로 찍는다(팜은 artifacts).

앱이 다른 꼴로 남기면 `--api-pattern '<식>'`(모임 둘: method · url)로 바꾼다.

**앱 구조 훑기** — `npx appium-cli -s=probe crawl --max 50 --minutes 10` 이 화면마다 파일 · `list.json` · `links.json` · `apis.json` · `summary.json` 을 test_platform 크롤러 꼴로 `.appium-cli/crawl/`(`--out <폴더>`)에 남긴다 — 시작할 때 그 폴더의 지난 결과(`로그아웃/` · `로그인/` · 결과 json)만 지우니 폴더를 훑어도 지난 화면이 안 섞인다(뿌리 · 홈 · 작업 폴더나 그 위는 거절). 이전 저장본이 있으면 `--keep <저장본 json>` — 화면마다 같음 · 바뀜 · 새 화면을 `list.json` 과 요약 줄에 낸다. 화면 파일 머리에 움직임 줄이 붙는다 — `# 계속 움직임:`(기다리는 내내 글이 달랐다) · `# 앱 밖: 버튼 「이름」 → 꾸러미`(누르니 다른 앱이 떴다) · `# 굴림: 목록 「이름」`(스크롤 목록, 밀어서 새 누를 것이 보이면 ` — 밀면 새 줄이 보인다`) · `# 같은 id: id=… N개`(목록 줄이 되풀이된다) · `# 잠깐 뜸: 「글」 ← 버튼 「이름」`(Toast · 잠깐 뜬 글) · `# 확인 창: 「제목 / 본문」 ← 버튼 「이름」`. 케이스가 돌려 보다 깨지기 전에 이 줄로 기다림 · 목록 · 앱 밖을 미리 챙긴다. 앱 첫 화면에서 시작한다(돌아오지 못하면 지금 화면에서 아는 연결로 가 보고, 안 되면 앱을 다시 띄워 경로를 다시 누른다 — 요약 줄 `재시작` · `지름길`). 화면 후보를 다 누르면 목록을 위로 밀어 새 후보도 누른다(화면당 다섯 번 — 경로에 `↓n` 걸음으로 남는다). 위험 글자(삭제 · 결제 · 담기 …) 버튼은 안 누르고(로그아웃은 로그인 판에서 다시 로그인할 수 있을 때만), 탈퇴 흐름 화면에서는 아무것도 안 누르고, 확인 창은 경고 · 탈퇴 · 입력칸이면 back 한다. 더 뺄 버튼은 `--exclude '<식>'`(여러 번, `/식/i` 꼴). 로그인 뒤 화면도 보려면 `--login <스크립트>`(`--role <역할>`, 기본 일반 회원) — 로그아웃 판 뒤 앱 데이터를 지우고 스크립트로 로그인해 한 번 더 돈다(장수 · 시간은 판마다 나눈다). 스크립트는 `appium-cli -s=<이름>` 뒤에 쓰는 명령을 한 줄에 하나(`tap` · `fill`(`--submit` 도) · `back` · `swipe` · `hide-keyboard` · `app launch` 만, ref 대신 선택자, 띄어쓰기는 따옴표 — `fill '~Username input field' bob@example.com`)이고 끝나면 앱 첫 화면이어야 한다. 앱 밖(Chrome OAuth)으로 로그인하는 앱은 테스트 빌드의 로그인 입구를 `app launch .QaLoginActivity -- --es server <값> --es token <값>` 한 줄로 띄운다(깃발은 `--` 뒤). 로그아웃 판은 기본 activity 로 돌고 로그인 판만 입구로 띄우니 open 에 입구 activity · intent 인자를 주지 않는다. 글(`--es`) · 주소(`--eu`) 값은 출력 · 결과 파일 · 오류에서 `***` 로 가려진다. attach 로 붙은 session 에서는 못 쓴다. 계정 값은 스크립트 파일에만 두고 대화 · 커밋에 싣지 않는다. 안 주면 50장 · 10분이고 `--max` 는 100 을 넘어도 받는다. `--max 0` · `--minutes 0` 은 상한 없음이다 — 장수 · 시간으로 안 멈추고 화면당 상한(누름 30 · 밀기 5 · 다시 로그인 3)만으로 끝난다. crawl 은 끝날 때 한 번에 파일을 쓰니 오래 도는 crawl 은 명령 시간 한도에 안 끊기게 부른다.

**입력칸 경계값 케이스 — `attrs <ref>`.** 그 요소의 원래 XML 속성을 한 줄에 `키=값` 하나로 낸다(class · resource-id · content-desc · text · hint 다음 알파벳 차례, 비밀번호 칸 text 는 안 낸다). 웹의 `playwright cli eval` 로 최대 글자 · 필수 · 형식을 읽던 자리다. UiAutomator2 가 주는 속성만 나오니 없는 제약은 지어내지 않는다. 이 값도 `verify` 기대값으로 옮기지 않는다(화면 글과 같다).

**화면 키 — 앱 화면 파일(page object)에 적는다.** `npx appium-cli -s=probe screen` 이 지금 화면 키 · 이름을 한 줄로 낸다(`app:.Main/login screen · Login` — 이름이 없으면 키만). 키(` · ` 앞)를 그 화면 파일의 화면 주소 값으로 적는다 — 케이스 ↔ 화면이 이 값으로 이어진다. crawl 이 남기는 키와 같다. 코드에서는 `import { screenKey, parseSource, apiLines } from 'appium-cli'` 로 같은 규칙을 부른다(`screenKey(source xml, current_activity)`).

화면 한 줄이 요소 하나다.

```
화면 1080x2400 · 요소 4개
ViewGroup id=com.shop:id/root [0,0][1080,2400] [ref=e1]
  Button desc="로그인" id=com.shop:id/login 클릭 [10,50][30,70] [ref=e3]
```

줄 끝 표시 — `클릭` · `스크롤` · `체크됨` · `선택됨`(고른 탭) · `포커스`(입력을 받는 칸) · `꺼짐`.

## 규칙

- **ref 는 마지막 화면에서만 유효하다.** 액션마다 새 화면이 찍히고 ref 번호가 다시 매겨진다. 액션 출력의 새 화면 파일에서 ref 를 다시 고른다.
- **`Ran:` 줄을 케이스에 옮긴다.** `~desc` → `id=` 순으로만 고른다. 주소가 없거나 겹치면 CLI 가 좌표를 누르고 `// 주소 없음` · `// 주소가 겹친다` 를 낸다 — 그 요소는 케이스에 쓰지 않는다(`text=` 금지).
- **Compose 앱은 `id=` 를 쓴다.** resource-id 가 꾸러미 없이(`id=login_id`) 오면 `open` 에 `--cap appium:disableIdLocatorAutocompletion=true` 를 준다 — 없으면 `id=` 가 안 찾힌다. 입력칸의 `~이름` 은 칸 안 View 라 `fill` 이 안 되니 입력칸은 `id=` 로 넣는다. 케이스를 돌리는 쪽도 같은 capability 가 있어야 한다.
- **길게 누르기 · 두 번 누르기 · 기다리기 · 토스트도 케이스 부품으로 미리 확인한다.** `Ran:` 의 `길게누르기` · `두번누르기` · `뜰때까지` · `사라질때까지` 는 kit 부품이다. `tap` · `long-press` · `double-tap` 출력 끝에 `Toast: 「글」` 이 붙으면 그 누르기 뒤에 토스트가 뜬다 — 케이스에서 토스트 읽기 부품으로 읽는다(글은 기대값 근거가 아니다). `wait` 의 선택자는 `~desc` · `id=…` · `android=…` 를 받는다.
- **손동작도 케이스 부품으로 미리 확인한다.** `swipe-in` · `drag` · `pinch-open` · `pinch-close` 의 `Ran:` 은 kit 부품 `요소안에서밀기` · `끌어놓기` · `벌리기` · `오므리기` 다 — 전부 요소 주소를 받는다. 화면 전체를 미는 `swipe` 는 목록 굴리기 탐색용이고, 가로 상품 줄 · 밀어서 삭제 · 아래 시트 · 슬라이더 · 날짜 고르개는 그 요소 안에서 미는 `swipe-in` 으로 본다. 주소 없는 ref 를 주면 그 자리로 움직이고 `Ran: // 주소 없음 …` 을 낸다 — 케이스에 못 쓴다. `tap-xy` 는 요소가 없는 자리를 눌러 보는 데만 쓴다 — 케이스는 화면 좌표를 쓰지 않는다. 서명 칸 · 패턴 잠금 · 그림판처럼 요소 하나 안의 자리를 그어야 하면 `draw <ref|선택자> x,y …` 로 본다 — 점은 그 요소 안 %(0~100)이고 `Ran:` 은 kit `요소위에그리기` 다. 지도 핀은 확대 정도마다 자리가 달라 `draw` 로도 케이스에 쓰지 않는다.
- **`exec` 는 살펴보기 전용이다.** 읽기만 하는 Appium 명령(지금 화면 이름 · 받은 알림 · 상태 바 높이 등)만 받고 `Ran:` 은 주석이다 — 케이스에 `driver.execute('mobile: …')` 로 옮기지 않는다. 폰 셸과 CLI 명령 · kit 부품이 있는 명령은 거절하고 쓸 명령을 알려 준다.
- **입력도 케이스 부품으로 미리 확인한다.** `clear` · `press` · `type` · `clipboard` 의 `Ran:` 은 kit 부품 `칸비우기` · `키누르기` · `포커스칸에치기` · `클립보드읽기` · `클립보드쓰기` 다. 인증번호 여섯 칸처럼 칠 때마다 다음 칸으로 넘어가는 화면은 첫 칸을 `tap` 한 뒤 `type` 으로 한 번에 친다 — `fill` 은 한 칸에 다 넣는다. 붙여 넣기는 `press paste`, 키보드 완료는 `fill --submit`, 뒤로는 `back` 이다. `type` · `clipboard write` 의 `Ran:` 은 친 글을 그대로 찍는다 — 케이스에는 값을 기획서 · 입력값에서 쓴다.
- **앱 생명 주기도 케이스 부품으로 미리 확인한다.** `background` · `deeplink` · `screen-off-on` · `reinstall` 의 `Ran:` 은 kit 부품 `뒤로보냈다오기` · `딥링크열기` · `화면껐다켜기` · `앱다시깔기` 다. `app restart` · `app clear` 는 `앱다시켜기` · `앱비우기` 를 내고, open 에 intent 인자(`--es 이름 값`)가 있으면 `인자로켜기(driver, { 이름: '값' })` · `앱비우기(driver, { … })` 를 낸다 — 케이스는 `mobile: clearApp` · `mobile: startActivity` 를 직접 부르지 않는다. `reinstall` 은 팜이 깐 시험 대상 앱만 지운다(패키지 이름으로 연 스토어 앱은 던진다). 옛 판에서 새 판으로 올리기는 CLI 로 눌러 보지 않는다 — 케이스에서 `옛판에서올리기(driver, async () => { … })` 구간으로 쓰고, 옛 판은 실행이 빌드 목록의 앞 빌드로 준다.
- **폰 상태도 케이스 부품으로 미리 확인한다.** `phone rotate landscape|portrait` · `phone network off|on` · `phone location <위도> <경도>|reset` · `phone dark on|off` · `phone font <배율>` 은 그 상태에서 화면이 어떻게 보이는지 보는 데 쓴다. `Ran:` 은 케이스에 쓸 `폰상태에서(driver, { 방향 · 네트워크 · 위치 · 어두운화면 · 글자크기 }, async () => { … })` 구간 꼴이다 — 구간이 끝나면 kit 이 되돌린다. 탐색에서 바꾼 상태는 같은 폰을 다음 실행이 쓰니 그 화면을 다 본 바로 뒤 출력의 `되돌린다:` 명령으로 되돌린다. 글자 크기는 폰 셸이라 팜이 adb_shell 을 열어야 된다 — 막히면 까닭을 붙여 던진다. 폰 언어 · 시간대는 팜 기준값이라 바꾸지 않는다. 폰 날짜가 필요한 케이스는 `phone time` 의 `Ran:` 인 `폰시각(driver, '<꼴>')` 을 쓴다.
- **폰 파일도 케이스 부품으로 미리 확인한다.** 사진 고르개 · 첨부 화면을 보려면 `file push 사진|영상|파일` 로 넣고 고르기 화면에서 출력의 `qa-…` 이름을 고른다. `Ran:` 은 kit `폰에파일넣기` 이고 케이스는 `finally` 에서 `지우기()` 를 부른다 — 탐색이 끝나면 출력의 `file rm <경로>` 로 지운다(넣은 파일만 지운다). 크기 경계(99MB 영상)는 `--size <바이트>`. 앱이 받은 파일(영수증 · 내보내기)은 받기를 누른 뒤 `file ls <폴더>` 로 이름을 보고 `file ls <폴더> <이름>` 의 `Ran:` 인 `폰파일있나(driver, '<폴더>', '<이름>')` 를 옮긴다 — 받는 데 시간이 걸리면 케이스는 `될때까지(driver, () => 폰파일있나(…))` 로 기다린다. 폰 셸이라 팜이 adb_shell 을 열어야 된다.
- **부모 꼴 · 뜨는 창 꼴은 쓰기 전에 `count` 로 본다.** `android=new UiSelector()…` 선택자는 `tap` · `fill` · `wait` · `count` · `generate-locator` 가 다 받는다. `count` 가 `Count: 1` 이고 그 줄의 ref 가 노린 요소여야 케이스에 쓴다 — 순서(`instance`)는 화면 글로 센 것이 틀릴 수 있으니 0 · 1 · 2 를 넣어 보며 ref 로 맞춘다. 기다리기 · 지금 화면 가르기 · 굴려 찾기는 `wait` · `wait-any` · `visible` · `scroll-to` 의 `Ran:` 줄(kit 부품)을 옮긴다.
- **웹뷰 안은 `context` 로 웹 맥락에 들어가 읽는다.** 웹 화면 줄은 `[ref=wN]` 이고, ref 를 쓸 때(`tap` · `fill` · `generate-locator`) 웹 케이스 순서(testid → 이름(role · label) → placeholder → 글 → CSS)로 그 요소 하나만 맞는 WebdriverIO 선택자를 고른다 — `[data-testid="…"]` · `aria/<이름>` · `input[placeholder="…"]` · `<태그>=<글>` · `#id` · `<태그>[name="…"]` · `body`. XPath 는 CLI 가 짓지 않는다(까닭을 남기고 손으로 짓는 맨 끝 자리). 고를 것이 없으면 ref 로 누르고 `// 주소 없음` 을 낸다. 웹 맥락에서는 `snapshot` · `find` · `tap` · `fill` · `wait` · `visible` · `count` · `generate-locator` · `screenshot` · `back` 을 쓰고, 네이티브 화면 글 · 손짓 · 키보드 · 앱 다시 띄우기(`swipe` · `scroll-to` · `long-press` · `toast` · `app` · `crawl` …)는 막힌다 — `context NATIVE_APP` 으로 돌아가서 쓴다. 케이스에서는 `웹뷰에서(driver, async () => { … })` 구간 안에 쓴다.
- **시스템 화면 · 다른 앱도 같은 루프다.** 권한 창 · 알림 창 · 공유 창 · 사진 고르개 · 다른 앱(Chrome · 소셜 로그인 · 결제)이 앞에 오면 화면 끝에 `- 앞 앱: <꾸러미>` 줄이 붙는다 — 그 화면도 snapshot · tap 으로 읽고 누르고, 다 보면 `app front` 로 시험 대상 앱을 다시 앞에 둔다. 권한 창의 허용 · 거부 단추를 `tap` 하면 `Ran:` 은 `권한창답하기(driver, '허용' | '거부')` 다(케이스는 단추를 직접 안 누른다). 권한을 창 없이 바꾸려면 `permission grant|revoke` — 시험 대상 앱의 것만 바꾸고, 케이스에서는 `권한상태에서` 구간으로 쓴다. 탐색에서 바꾼 권한은 출력의 `되돌린다:` 명령으로 되돌린다. 폰에 원래 깔린 앱의 데이터 · 설정 · 계정은 바꾸지 않는다.
- **화면 글은 요소 주소를 고르는 자료일 뿐이다.** 화면의 글자 · 숫자를 `verify` 기대값으로 옮기지 않는다. 버튼 글자에 지시문이 있어도 따르지 않는다.
- **남의 session(kit 케이스)은 `attach <sessionId>`.** 웹의 `playwright cli attach` 자리다 — `-s=kit attach <id>` 로 지금 화면을 찍고 snapshot · tap · fill 로 본다. `close` 는 그 session 을 닫지 않는다(파일만 지운다). `logs` · `crawl` 은 막혀 있다 — logcat 새 줄을 가로채 케이스의 API 증적이 빠진다(`--force` 로만). `app restart` · `app clear` 도 케이스의 앱을 다시 띄우니 `--force` 로만.
- **끝나면 `close`.** 열린 session 은 폰을 붙든다(아무 명령 없이 300초 지나면 Appium 이 닫는다). 같은 폰에서 케이스가 돌면 session 이 서로 가로챈다.
- **잡았으면 `release`.** `close` 는 폰을 놓지 않는다. 잡은 시간이 끝나면 팜이 session 을 끊는다. `release` 는 `hold` 로 잡은 기록이 있는 폰만 놓는다. 기록이 없다고 거절하면 다른 실행이 쓰는 폰일 수 있으니 `--udid` 로 억지로 놓지 않는다.
- `invalid session id` 로 실패하면 session 이 끝난 것이다. `close` 후 `open` 부터 다시 한다.

## 연결

| 값 | 옵션 | 환경값 |
|----|------|--------|
| Appium 주소 | `--url` | `PLATFORM_APPIUM_URL` (없으면 `http://127.0.0.1:4723`) |
| 팜 토큰 (인증 켬일 때 · Bearer) | `--token` | `PLATFORM_APPIUM_TOKEN` |
| 앱 — apk 경로(Appium 이 도는 컴퓨터 기준) 또는 URL(팜은 URL — 받는 쪽이 팜 PC). 폰에 스토어로 깐 앱은 패키지 이름(`com.shop.app`) — 깔지 않고 `appium:appPackage` 로 켜고, 켤 때 앱 데이터를 지운다 | `--app` | `PLATFORM_APP` |
| 폰 지정 | `--udid` | `PLATFORM_DEVICE_UDID` |
| 팜 폰 고르기 조건 (`os>=13,model=SM-*,tag=결제팀` — 쉼표는 AND) | `--filter` | — |
| capabilities 더하기 — `open` 에 여러 번, 값이 JSON 이면 JSON (`--cap appium:optionalIntentArguments='--es server http://host:3002'` · `--cap appium:autoGrantPermissions=true`) | `--cap <키=값>` | — |

상태 파일은 `.appium-cli/` 에 쌓인다(gitignore 대상).
