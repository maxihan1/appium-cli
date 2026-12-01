---
name: acx
description: appium-cli 저장소의 코드 · 문서 작업 입구. 브랜치 → 커밋 → PR → merge → 판 태그까지 끝까지 간다. "CLI-F8-01 진행해줘", "hold 에 옵션 더해줘", "README 고쳐줘" 처럼 이 저장소에서 무언가를 만들거나 고치라고 할 때 쓴다. 읽기만 하는 질문 · 코드 설명에는 쓰지 않는다.
---

# /acx

PR #15 ~ #17 에서 해 온 방식을 그대로 적었다. 일 하나 = 브랜치 하나 = PR 하나 = 판 하나다.
진행 알림 · 커밋 · PR 은 평소 한국어 해요체로 쓴다. 정한 것과 이유는 `context-notes.md` 끝에 날짜 절로 덧붙인다.

## 1. 시작

1. 이어 달리기로 시작한 세션이면 맨 먼저 relay C 를 한다(아래 "이어 달리기")
2. 작업 폴더를 만든다. 배경 세션은 `EnterWorktree`, 아니면 `git worktree add .claude/worktrees/<이름> -b <이름> origin/main`. 이름은 하는 일을 짧은 영어로 쓴다(`hold-exclusive` · `crawl-no-cap`). 브랜치 이름은 짐작하지 말고 `git rev-parse --abbrev-ref HEAD` 로 읽는다
3. 진행판 줄이 있는 일이면 `docs/wbs.md` 에서 그 줄을 읽는다. 진행판에 없는 일이면 진행판 · 이어 달리기는 건너뛴다

## 2. 구현

1. 이어 달리기 세션은 구현 전에 relay A 를 한다
2. 결함 수정은 재현 테스트를 먼저 쓰고 실패를 확인한다. 기능과 테스트는 한 커밋이다
3. 패키지에 실리는 것(`src` · `skill/SKILL.md`)을 바꾸면 같은 커밋에서 판을 올린다. 새 기능 · 동작 변경은 minor, 결함 수정은 patch 다. `package.json` · `package-lock.json` 둘 다 바꾸고, 쓰는 법이 바뀌면 `README.md` · `skill/SKILL.md` 도 고친다. 하네스 · 문서만 바꾸면 판은 그대로 둔다
4. 커밋 제목은 `<영역>: <무엇> (v<판>)` 이고 본문에 왜(근거 ADR · 진행판 번호)를 적는다
5. 확인은 `npm run typecheck` 와 바꾼 테스트 파일만 `npx vitest run <파일>` 로 한다

## 3. 끝 검사

1. 진행판 줄이 있는 일이면 그 줄을 `[x]` 로 바꾸고 다음 줄에 `  - 근거 commit <작업 커밋 7자> · <오늘>` 을 달아 커밋한다. `--merge` 로 합치니 브랜치 커밋 해시가 main 에서도 그대로다
2. `code-review` 를 한 번 부른다(범위 `origin/main...HEAD`). 지적은 고쳐서 커밋 하나로 더한다
3. `npm test` 를 한 번 돌린다

## 4. PR · merge · 태그

1. PR 본문에 남는 것 · 안 한 것 · 넘긴 것이 있으면 relay B-1 대로 진행판 `## 남은 일` 끝에 옮겨 커밋한다. merge 뒤에는 main 에 바로 커밋하게 되니 여기서 한다
2. `git push -u origin <브랜치>` → `gh pr create --title "<커밋 제목>" --body "<본문>"`. 본문은 `## 한 일`(무엇 · 왜) · `## 확인 방법`(테스트 수 · 폰 실측 여부), 있으면 `## 남는 것`, 판을 올렸으면 `## 머지 뒤`(태그)
3. `gh pr merge <번호> --merge --delete-branch` → `gh pr view <번호> --json state -q .state` 가 `MERGED` 인지 본다
4. 정리한다. `ExitWorktree` 를 `keep` 으로 불러 루트로 나온다 → 루트에서 `git pull --ff-only origin main` → `git worktree remove <작업 폴더>` → `git branch -d <브랜치>`. 앞 단계가 실패하면 아무것도 지우지 않고 보고한다
5. 판을 올렸으면 루트에서 `git tag v<판> HEAD`(merge 커밋) → `git push origin v<판>`. 받는 쪽(test_platform · Commander)은 `github:maxihan1/appium-cli#v<판>` 으로 올린다
6. 이어 달리기 세션이면 relay B-2 · B-3 을 한다
7. 보고한다. 한 일 · PR 번호 · 판 · 확인 방법 · 다음(띄운 줄 번호와 세션 id, 안 띄웠으면 그 이유)

## 이어 달리기

공통 규칙은 `~/.claude/skills/relay/SKILL.md`(이 맥의 전역 이어 달리기 규칙)에 있다. Read 로 열어 A · B · C 를 따르고, 같은 규칙을 여기 다시 적지 않는다. 이 저장소에서 정한 것은 아래뿐이다.

- 부르는 곳. C 는 1단계 맨 앞, A 는 2단계 구현 전, B-1 은 4단계 1(merge 전), B-2 · B-3 은 4단계 merge · 정리 · 태그 뒤다
- 진행판은 `docs/wbs.md` 의 `## CLI` 아래 `###` 영역이다. 앞 줄이 만든 것은 그 줄의 `근거 commit` 해시를 `git show <해시>` 로 본다
- 다음 줄은 이번 줄이 든 `###` 영역에서 이번 줄 아래 체크 안 된 첫 `CLI-` 번호다. 영역 끝에서 다른 영역으로 넘어가지 않는다. 그 줄에 `(사용자:` 가 있으면 사용자가 정해야 하는 줄이라 띄우지 않는다
  ```bash
  awk -v id="<이번 번호>" '/^##/{f=0} f && /^- \[ \] `CLI-/{split($ 0,a,"`"); print a[2]; exit} index($ 0, "`" id "`") == 7 {f=1}' docs/wbs.md
  ```
  `$ 0` 은 일부러 띄어 썼다. 붙여 쓰면 스킬을 인자와 함께 불렀을 때 `$0` 자리에 인자가 들어간다
- 남은 일 자리는 진행판 `## 남은 일` 끝이다. `- [ ] <무엇> (PR #<번호> 남은 것)` 형태로 번호 없이 적는다. 위 awk 는 `###` 영역 안만 보니 이 줄은 저절로 시작되지 않는다. 맡을 때 영역에 `CLI-` 번호를 새로 주고 옮긴다
- 입구 명령은 `/acx <줄 번호>` 이고 덧붙일 말은 ` · 해요체로 쓴다` 다
