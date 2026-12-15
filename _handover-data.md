# 핸드오버 데이터 (HEAD = 8375d65 (step652, main) + 이 갱신 문서 커밋(step653). ⚠️번호 중복 4건(10/28~30 병렬): 649(spell 1b42105 복합어분리 / main 7607417 신고 사유 칩) · 637(spell bfbdd5a 문체 한 방향 / main 2cf6264 학생 진입 A) · 641(spell 4b713eb 학년 인자 / main e6ac481·b822e64 auth-bounce) · 644(spell fac04c4 교정 규칙 정합 / main 1aede54 429 판정). 640은 spell e485d18 단독(main의 640 작업은 641로 번호 이동). 616~635 구간 0건. 이전 중복 step611 spell c88edb0(핸드오버 문서) / main 8fd8149(전국 주제 카드) · step608 spell f957602(규칙 (타)(파)) / main fb7dc11(lib/changeFacts.js·notationOnly). 597·598은 §1 595~601 블록, 590·591은 §1 582~593 블록 참조. 해시가 권위)

> 살아있는 마스터 인수인계서. 파일명 `_handover-data.md` 유지.
> ⚠️ 이 문서는 요약이다. 커밋 단위 상세는 항상 `git log`로 교차검증할 것(문서가 뒤처질 수 있음).

## 0. 작업/보고 폼 (★ 항상 이렇게 — 퍼니훈님이 좋다고 확정한 방식)
**Code 작업 결과를 받으면 이 순서로 보고 (v2 — CLAUDE.md "보고 규칙 (v2)"와 동일):**
1. 첫 줄: 커밋 해시 · push 여부(origin/main 반영 확인) · step 번호
2. 변경 요약: 무엇이 어떻게 됐는지. 요구사항 대비 제약·미충족이 있으면 숨기지 말고 명시
3. 안전장치: 지시문의 제약(접근 금지 파일·로직 불변·PII 등)을 지켰는지 항목별로
4. 확인할 것: 사용자가 눈으로 대조할 수 있게 기대값(숫자·건수·색·문구)을 구체적으로 명시. 예: "탭에 (7) 표시" (X: "탭이 보이는지 확인")
5. 다음 순서: 남은 것 + 제안. 제안이 다른 세션 전담 파일(lib/koreanRules.js·lib/prompts.server.js)에 걸치면 반드시 그 사실을 표기

**작업 지시(Code 지시문) 전에는:**
- 추측 금지. 코드/데이터(스냅샷·grep·SELECT) 먼저 확인하고 지시.
- 지시문에 안전 제약을 명시적으로 박기(불변 대상, PII 보호, 가드 유지 등).
- 큰 작업·민감 영역은 plan mode 먼저(분석→승인→구현).
- 커밋 지시 시 반드시 "커밋하고 push까지" 명시 — Code가 push 빠뜨리는 경우 있음(step299에서 실제 발생).
- 배포 확인은 Vercel 대시보드에서 커밋 해시 Ready 직접 확인(`/api/version`은 stale, Code는 Vercel CLI 없음).
- **검증 원칙(10/15 확정)**: 6975는 **장난 글 재현 전용**. 일상 검증 = **엿보기(보기) + 본인 반(누르기)**. UI 커밋은 verify-ui-change 스킬 + 실제 화면 열어보기(빌드 통과만으로 완료 보고 금지).

**소통 톤:** 결정·지시·결론은 짧고 직설. 원인 분석·설계 설명은 쉽고 자세하게(구조·예시). 존댓말·비서 포지션.
> 스냅샷 4개(`_snapshot/SNAPSHOT-{pages,components,lib,migrations}.md`)는 `node scripts/make-snapshot.js`로 최신화(로컬 산출물, step356에서 추적 제거 — gitignore라 커밋 불가).
> 💻 컴퓨터 경로 리마인드: 집 PC 워킹디렉토리는 `C:\Users\ddh91\Documents\GitHub\literacy-class` (학교 PC와 폴더 경로 다름 — 세션 시작 시 pwd 확인).

## 1. 현재 HEAD
> **[다음 세션 시작 안내 — spell]** (10/15 갱신: spell 622 문체 통일 결정화·623 띄어쓰기 글자 보존 + main 624 styleUnify 표식 — 아래 §1 616~625 블록과 §13 10/8 블록 게이트 현황이 최신. spell 백로그 1건 = 체크리스트 ④ 수정본 무감점 범위에 문법·활용 오류 명시.) spell 백로그 0건, 관찰 모드. **관찰 대상 최신판은 §13 [★spell 갱신 2026-08-24] 블록이 권위**(이 줄의 구판 목록 대체). ✅step560 '문체역행' dropped 기록은 8/21 송림초에서 첫 등장 확인(필터가 실제로 막는 정상 신호 — 이중 방어 검증 완료·종결). 잔여 관찰: step521 종합의견 사유 / '거→것' 재발 / step542 불가능형태 / step550·555·556·559 효과(만점·95점 이상 비율 추이, '완벽'류 소멸) / 섞인 문체 재검출(step577) / 신규 규칙 7종(step575) / '밖에' 소멸(step576). 새 재료 나오면 기존 순환(확인→원류 차단→게이트 편입)대로. **수단 A(미검출 전수조사)는 월 1회 재실행 권장 루틴.**
> ⚠️ **문체 오교정 방어 변천 요약(step393~409→560)**: 프롬프트 규칙 11(예방)과 koreanRules `isStyleChange`(fail-safe 차단+기록)의 왕복이 있었다. isStyleChange 필터는 step409에서 최종 제거(옳은 통일 지적·맞춤법 교정까지 오차단). 이후 프롬프트 측 방어는 규칙 11 step403판(4원인 차단)+규칙 12(NO_CORRECT_LIST, step443~485 — 반말→존댓말 단정 금지 편입)로 확장. **현재 상태(step560) = 프롬프트 예방에 더해 코드 레벨 결정적 차단이 재도입됨. 단 과거 필터와 달리 문장 단독 판정이 아니라 essay 문체 다수결(countSentenceStyles, 반말 압도일 때만) — 섞인 글 통일 지적·오타 교정은 보존.** 아래 개별 항목은 이력이므로 최신 결론만 볼 거면 이 줄과 §7·§13을 보라.
- **★step706·707 (2026-12-15 저녁, 제출 구조 1·2단계. 로컬 커밋, push는 사용자가 말할 때. 3단계는 사용자가 이 보고를 본 뒤)**
  - **지금 상태: 아무 화면도 새 길을 쓰지 않는다.** 스위치 기본값이 off이고(`lib/submitServer.js` `SUBMIT_SERVER_DEFAULT`), 학생 화면(`pages/student/index.js`)은 706·707에서 한 글자도 바뀌지 않았다. 서버 경로를 직접 불러도 꺼진 반은 403(`SUBMIT_SERVER_OFF`).
  - **706(1단계, 순수 함수)**: `lib/submitServer.js`(스위치 `isServerSubmitClass`, 회차·수정 횟수 `nextAttemptOf`, 제출 전 확인 `precheckSubmit`, 멈춤 문구 `submitStopText`, 먼저 저장하는 행 `firstSaveRow`, 채점 중 판정 `isGradingNow` 90초, 저장 상태 `savedStateOf`, 새 길 표식 `isServerSubmitted`), `lib/submitKey.js`(시도 번호 보관. 같은 주제·단계·같은 글이면 같은 번호, 기기에는 글의 지문만), `scripts/gate-submit-server.js` 62건(옛 길 계산과 112가지 표 대조, 멈춤 문구 글자 일치, 옛 길 코드 고정).
  - **707(2단계, 서버 경로)**: `pages/api/submit-essay.js`(maxDuration 300).
    - 순서: 토큰 → 학생·학급 → 스위치 → 같은 번호의 글이 있으면 그 글을 돌려줌 → 주제(그 학급 것만) → 제출 전 확인(이미 낸 글·704 같은 글·수정 불가·횟수 소진) → 시도 기록 start → **점수 없는 행 먼저 저장** → 같은 요청에서 채점 → 같은 행에 점수 저장 → 수정본이면 이전 글 최종 처리.
    - 응답 status: `done`(sub·result·path·client) / `pending`(구글 혼잡·한도·시간 초과. 사유 적고 선점 풂 = 종전 보류 글) / `blocked`(안전 필터. 담임 알림은 서버가) / `replay`(같은 번호가 이미 저장됨) / `stop`(저장 안 하고 멈춤 + 옛 길과 같은 문구). 그 밖의 실패(열쇠 무효 등)는 방금 넣은 행을 지우고 `/api/ai`와 같은 코드·본문.
    - `action:'status'` + submitKey: 저장 여부만 묻는다(없으면 `none`).
    - 시간 잠금·변화 검사(90%·7%)·글자 수·704 화면 검사는 종전처럼 학생 화면이 요청 전에 한다(서버로 옮기지 않았다).
  - **기존 파일 변경**:
    - `pages/api/ai.js` 조건 1줄: 서버 내부 표식에 `req.internalSubmit`을 더했다. `internalBackfill`과 달리 시험 반 `#보류시험`과 보류 사유 계산이 켜진 채다. 본문으로는 켤 수 없다.
    - `lib/gradePending.server.js`: "채점 → 보정 → 조건부 저장"을 `gradeClaimedRow`로 뽑음. **학생 알림은 `gradeWaitingSubmission`(버튼·자동 채점)에만 남겼다.** 제출 경로는 알림을 보내지 않는다. `WAITING_SUB_COLS`에 `grade_reason` 추가.
    - 학급 상한 조회 2곳(`lib/gradePending.server.js`, `pages/api/grade-backfill.js`)에 `.gte('grade_tries', 1)`. 제출 요청이 채점 중인 글(시도 0)은 상한에 넣지 않는다. 기존 대기 글은 잡힐 때 시도가 1 이상이 되므로 종전과 같다.
    - `lib/gradeSweep.server.js`: 지금 채점 중인 글(`isGradingNow`)은 자동 채점 대상에서 뺀다. 90초가 지나면 다시 대상.
    - `migrations/step707-submit-key.sql`(12/15 적용 완료분의 기록).
  - **게이트**: `gate-grade-internal` 63 → 116. 가짜 DB·가짜 구글로 새 경로를 실제로 돌려 옛 길(학생 토큰 → `/api/ai`)과 견준다.
    - 프롬프트·모델 설정·열쇠가 글자 단위로 같다(수정본 1번, 첫 글의 맞춤법 전용 검사 + 채점 2번).
    - 저장된 행의 칸·값, 점수 역전 기록 줄, 멈춤 문구, 열쇠 오류의 코드·문구가 옛 길과 같다.
    - 같은 번호는 한 번만 저장, 바로 채점된 글에는 학생 알림 0건, 보류 뒤 자동 채점이 채우면 1건.
    - 스위치 off·값 없음이면 403에 쓰기 0, test면 시험 반만.
    - 가짜 DB(`scripts/gate-stubs/supabase.mjs`)에 제출 행 id·저장 시각 채우기, submit_key 중복 거절, 실제 삭제를 더했다. 가짜 구글에 안전 필터 흉내를 더했다.
  - **새 길로 낸 글의 표식**: `submissions.submit_key`가 비어 있지 않음. 시도 기록(`grading_attempts`)은 종전과 같은 표·같은 칸이고 `submission_id`로 이어진다.
  - **3단계에서 할 것(아직 안 함)**:
    - 스위치 기본값을 test로, 학생 화면 두 제출 함수에 분기(시험 반만), 시도 번호 보관, 응답을 못 받았을 때 저장 여부 묻기, 다시 들어올 때 같은 글 초안 정리.
    - done 신호에 채점 시간(`grading_ms`) 합치기. 진짜 대기는 화면이 잰 값과 서버가 잰 값 중 큰 값.
    - 서버에 닿지 못한 시도는 서버가 기록할 수 없다. 화면이 실패를 알았을 때 start 신호를 따로 보내는 것으로 보완한다(한계는 3단계 보고에).
  - **4단계에서 할 것**: 교사·관리자 목록과 대기 건수에서 채점 중인 행 숨기기(`isGradingNow`), 운영 보고·즉시 경보의 대기 글 세기에서 채점 중인 행 제외 확인. **본인 반 적용 전에 끝내야 한다.**
  - **알려 둘 한계**: 수정본 요청이 채점 도중 죽으면(행은 대기로 남아 90초 뒤 자동 채점) 이전 글의 최종 처리(`is_final`)가 빠진다. 다음 수정본을 낼 때 함께 처리되고, 회차·수정 횟수 계산에는 영향이 없다(새 행 기준으로 센다).
  - **다음은 708(3단계, 사용자 승인 뒤).**
- **★step705 (2026-12-15 저녁, 문서만: 701 실측 2차·submit_key 적용·제출 구조 착수 승인)**
  - **[701 실측 2차(12/15 15:21~15:22), 통과]**: `grade_sweeps` 3줄 모두 trigger version, state done. 1차 10.5초에 이어 15.0초(15:21:24 → 15:21:39), 21.9초(15:22:32 → 15:22:54). 각 줄 waiting 1, graded_test 1. 시험 학생 1(`6963fae6`, 40점)·시험 학생 2(`cd48e85a`, 35점)의 `#보류시험` 첫 글이 버튼 없이 채점됨(메인 모델, 시도 1번, 학생 알림 각 1건). 깨운 쪽이 10.0초에 연결을 놓은 뒤 5.0초·11.9초를 더 돌았고 끊긴 줄 0, 대기로 남은 글 0. **아직 못 본 것: 한 회차가 여러 편(대기 3편 이상)을 30초 넘게 차례로 채점하는 경우.** 확인 방법은 제출 구조 3단계 보고에 넣는다.
  - **[submit_key SQL 적용 완료(12/15, 사용자가 SQL Editor에서)]**: `submissions.submit_key uuid` 칸 있음, 채워진 행 0(조회 확인). 유일 인덱스 `submissions_submit_key_uniq`(submit_key가 있을 때만). 마이그레이션 파일은 제출 구조 2단계 커밋에 넣는다.
  - **[제출 구조 구현 착수 승인(12/15)]** 진행 규칙:
    - 계획([★제출 구조 계획])대로 step을 나눈다. 각 step은 커밋까지만, push는 수업 밖 시간에 사용자가 말할 때.
    - 1단계(순수 함수·게이트, 동작 변화 없음)와 2단계(서버 경로 `/api/submit-essay`, 스위치 꺼짐 = 아무도 안 씀)는 이어서 진행. **3단계(학생 화면이 새 길을 쓰는 변경, 시험 반 6975 한정)는 1·2단계 보고를 사용자가 본 뒤 시작.** 본인 반(7420)·전체 적용은 그때마다 승인.
    - 지킬 것: 프롬프트는 옛 길과 새 길이 글자 단위로 같게(첫 글·수정본·맞춤법 전용 검사). 회차 계산·수정 횟수 제한·시간 잠금·변화 검사(90%·7%)·704 같은 글 막기·점수 역전 기록·조언 이행 계약 재료(prevEssay·prevScores·changeFacts)를 게이트로 고정. 바로 채점된 글에는 "기다리던 점수가 나왔어요" 알림 없음. 채점 중인 행은 교사 목록에서 90초까지 숨김, 넘으면 "⏳ 채점 대기". submit_key로 같은 시도는 한 번만 저장. 스위치가 꺼진 반은 지금 코드 그대로. 측정(grading_attempts)과 운영 보고가 새 길에서도 이어지게, 새 길로 낸 글을 구분하는 표식. spell 전담 파일에 걸치면 멈추고 보고.
    - 3단계 보고에 넣을 것: 사용자가 시험 반에서 눌러 볼 순서(화면 문구 포함), 자동 채점이 여러 편을 차례로 채점하는 경우의 확인 방법.
  - **다음은 706(제출 구조 1단계).**
- **★step704 (2026-12-15 저녁, 완전히 같은 글 다시 내기 막기 + 결정·실측 기록. `d624cff`, 12/15 저녁 push 완료)**
  - **무엇**: 수정본을 낼 때 띄어쓰기·줄바꿈을 뺀 글자가 그 주제에서 이미 낸 글과 100% 같으면 AI를 부르기 전에 멈춘다. 주제의 "수정본 변화 필수" 설정과 무관. 한 글자라도 다르면 종전과 똑같다(변화 필수 90%·7% 차단, 꺼진 주제의 85% 확인 창 "그래도 이대로 제출할까요?" 포함).
  - **근거(11/16~12/15)**: 같은 글이 다시 저장된 행 20개가 전부 변화 필수가 꺼진 학급 주제(켜진 주제 0, 챌린지 0). 18개는 바로 앞 회차와 같고 2개는 한 회차 건너 앞 글과 같다. 19개는 결과를 본 뒤 그대로 다시 낸 것, 1개(12/15 sch5602)는 저장 응답을 못 받아 다시 낸 것.
  - **검사 위치 2곳(`pages/student/index.js` submitRewrite)**:
    1. 화면 검사: 글자 수 확인 바로 뒤, "다시 제출하면…" 확인 창과 종전 변화 검사보다 앞. 화면이 아는 바로 앞 글(`essay`)과 견준다. 같으면 "✋ 앞에 낸 글과 똑같아요. 조금이라도 고쳐서 내 주세요." 조회·잠금·AI 호출 없음.
    2. 조회 검사: 제출 직전 회차 조회(종전 조회에 `essay_text`만 추가, 10초 제한 그대로) 바로 뒤, 수정 횟수 계산·시도 기록·AI 호출보다 앞. 이미 낸 글 전부와 견준다.
       - 가장 최근 회차가 같은 글인데 화면은 그 글을 모르면(저장 응답을 못 받고 다시 낸 경우) "이 글은 이미 제출됐어요. 결과를 보여 드릴게요." → 기기 초안 정리 → `loadTodayTopic`으로 저장된 글의 결과 화면.
       - 그 밖(한 회차 건너 앞 글과 같음 등)은 ✋ 안내.
  - **새 파일**: `lib/sameEssayGuard.js`(순수 함수 `isSameEssay`·`sameEssayVerdict`, 문구 2개), `scripts/gate-same-essay.js`(신규 게이트). `gate-save-stage`·`gate-net-retry`의 회차 조회 기대 문자열을 같은 커밋에서 갱신(조회 칸에 essay_text 추가).
  - **서버 쪽 검사는 넣지 않았다(의견)**: 화면이 제출 직전 DB를 직접 읽고 판정하므로 정상 사용에서는 충분하다. 우회하려면 화면 코드를 고쳐야 하고 얻는 것은 자기 회차 낭비뿐이다. 지금 `/api/ai`는 제출 행을 쓰지 않아 서버에 넣으면 채점 경로에 조회가 하나 는다. 제출 구조 공사에서 서버가 회차를 계산하게 되면 그 자리에 같은 순수 함수를 붙인다.
  - **첫 글은 손대지 않음**: 첫 글은 이미 낸 글이 있으면 종전 안내("이 주제에는 이미 제출한 글이 있어요. 화면을 새로 불러올게요.")로 저장된 글 화면에 간다.
  - **불변**: 채점·프롬프트·저장 순서·회차 계산·수정 횟수 제한. spell 전담 파일 미접촉. SQL 없음.
  - **[701 실측 1차(12/15 15:08)]**: `grade_sweeps` 1줄(trigger version, state done, 15:08:34 → 15:08:44, 10.5초, waiting 1, graded_test 1). 시험 반 `#보류시험` 수정본(`16dd8aa0`)이 저장 75초 뒤 버튼 없이 채점됨(40점, 메인, 시도 1번), 학생 알림 1건. 깨운 쪽이 10.0초에 연결을 놓은 뒤에도 끝났다. **단 표본 1편, 놓은 뒤 돈 시간 0.5초 남짓.** 2차(여러 편, 수십 초)는 사용자가 시험 학생 1·2로 `#보류시험` 2~3편을 연달아 내고 알릴 때 조회한다. 끊기면(finished_at 빔, 글이 대기로 남음) 원인과 수리안(기다리는 시간 늘리기 또는 깨우는 방식 바꾸기)을 보고.
  - **[오늘 결정(12/15)]**: ① 미제출로 남은 첫 글 8건은 담임에게 따로 알리지 않는다(오늘 송림 1편만 사용자가 쪽지로 알림). ② 같은 글 다시 내기는 제출 구조 공사와 별개로 이번 step에서 막는다. ③ 옛 방식 2편(`86ee1cc8…`·`e6a97ac0…`)은 다시 채점하지 않고 종결, 백업 보관. ④ 제출 구조 공사는 방향 승인, **구현 착수는 사용자가 701 여러 편 실측 결과를 알린 뒤**.
  - **[제출 구조 0단계 준비(12/15, 코드 수정 0)]**: `submit_key` 칸은 아직 없다(SQL은 사용자가 적용). 같은 학생·주제·회차 중복은 삭제 안 된 글 기준 51묶음(남는 행 56), 모두 5월~10/27이고 11월 이후 0(step575 뒤 재발 없음). 그래서 (user_id, topic_id, attempt) 유일 제약은 과거 행 정리 없이는 못 건다 → 계획대로 보류, 중복 방지는 submit_key로.
  - **다음은 705.**
- **★step702 (2026-12-15, 12/15 🔴 판독 뒤 판정 기준 + 문서 정정. `daa0d03`, 12/15 오후 703과 함께 push)**
  - **12/15 판독 요지**: 결과를 못 받은 5번은 전부 송림초 5-6, 10:16:53~10:19:18(수업 끝 직전). 그중 4번은 글이 서버에 저장됐는데 응답과 완료 기록이 기기로 못 돌아갔다(`grading_ms`·`grading_path` 빈 행). 1번(sch5601, 챌린지 주제 수정본)만 저장 안 됨. sch5602는 결과를 못 받고 다시 내서 같은 글 95점이 3·4회차로 두 번 저장됐다. 서버 안 채점 시간은 정상, 느린 건 기기↔Supabase 왕복(제출 확인 p95 2.5초·저장 p95 6.1초, 송림 제외 0.62·0.39초). 학생 의견 "인터넷이 안 잡혀요". 같은 시각 다른 반 시도는 0건이라 대조군 없음(앞뒤 도덕초 6-5 정상). 700·701 경로는 이 왕복을 거치지 않는다. 같은 반이 12/10에도 혼자 느렸고 12/14는 정상.
  - **① 판정 기준(표시만)**: `lib/opsReport.js`. 결과 못 받음을 (가) 글이 서버에 저장되지 않음 `openLost`, (나) 저장됐는데 결과가 화면에 못 감 `openSaved`로 가른다(`splitOpenAttempts`: 같은 학생·주제·회차 글이 누른 시각 5초 전 이후에 있으면 저장됨. 학생·주제·회차가 없는 시도는 저장 안 됨으로 본다). 🔴는 (가)만(`OPS_RULES.open` 값 그대로 노랑 5·한 반 3, 빨강 10·한 반 5), (나)는 `OPS_RULES.openSaved` 노랑 5·한 반 3, 빨강 없음. `oneClassNetOf`: 못 받음+1분 넘음이 모두 한 반이고, 앞뒤 30분 그 반 서버 채점 p95 20초 안, 같은 시간 다른 반 시도가 1번 이상이며 모두 1분 안, 그 사이 받아 둔 글 없음 → 사유 끝에 "한 반 인터넷 문제로 보여요."(다른 반이 없으면 붙이지 않는다). 카드 "결과를 못 받은 경우" 아래에 두 줄. 가르기 전 보고는 `openLost` 없음 → 종전 open으로 판정(저장된 보고 판정 불변). 운영 보고 조회에 `topic_id, attempt, server_ms` 추가(`lib/opsReport.server.js`). 즉시 경보(`ALERT_RULES.no_result`)는 그대로.
  - **30일 재연(11/16~12/15, 실제 자료로 buildReport)**: 판정이 바뀐 날은 12/15 하루(🔴 → 🟡: 저장 안 됨 1·저장됨 4·한 반 4, 1분 넘음 4/182, 두 사유 모두 "한 반 인터넷"). 못 받음이 있던 다른 날(11/18·20·23·24·25·27·30, 12/8·9·10)은 저장 안 됨 최대 2(한 반 2), 저장됨 최대 1이라 그대로. 12/15 저장 행은 15시 크론이 옛 코드로 만들면 빨강으로 남는다(새 코드 배포 뒤 다시 만들면 노랑).
  - 게이트 gate-ops-report 213 → 233. 30종 PASS, build 통과.
  - **② 701 실측 대기**: 사용자가 15시 이후 시험 반으로 확인(시험 학생 첫 글 → 수정본 `#보류시험` → 탭 닫기 → 버튼 없이 6분). 알리면 `grade_sweeps`(trigger·state·started_at·finished_at·graded_test)와 그 글 상태를 조회하고 "깨운 쪽이 10초 뒤 놓아도 끝까지 도는가"를 판정한다.
  - **③ 옛 방식 2편 종결(사용자 결정 12/15)**: `86ee1cc8-0ed5-4e49-b5c8-47030d995802`(87점)·`e6a97ac0-c8c5-4853-aa29-67126ed6b5b4`(86점)은 다시 채점하지 않는다. 백업 파일은 보관.
  - **④ 계획만(구현 금지)**: "제출을 누르면 서버가 글을 먼저 저장하고 같은 요청에서 채점까지". **방향 승인(12/15). 착수는 701 실측 결과를 본 뒤 사용자가 다시 승인할 때.** 요지는 바로 아래 [★제출 구조 계획] 블록(원본 계획 파일은 사무실 PC `C:\Users\user\.claude\plans\wise-toasting-harbor-…md`에만 있어 여기가 원본).
- **[★제출 구조 계획 — 서버가 먼저 저장하고 같은 요청에서 채점 (12/15 방향 승인, 구현 전)]**
  - **피해 크기(11/16~12/15 운영 반, SELECT)**:
    - 글이 저장되지 않은 경우 **11번**. 나중에 같은 학생이 다시 내서 기록이 생긴 경우 **0번**, 끝내 없음 **11번**.
      - 그중 첫 글 **8번은 지금도 담임 화면에 미제출로 남아 있다**: 11/20 인천산곡 6-3 hcsgc6310, 11/23 송림 5-6 sch5604, 11/24·11/25 송림 sch5606(2번), 11/27 영화초 4-1 hhc4110, 12/8·12/9·12/10 인천산곡 6-3 hcsgc6317·6316·6313.
      - 수정본 3번은 앞 회차만 남음: 11/25 언주초 6-5 shhjc6556, 12/8 인천산곡 hcsgc6305, 12/15 송림 sch5601.
      - 인천산곡 6-3의 4번이 모두 08:46~08:59(1교시 전)인 점이 눈에 띈다(원인 미조사).
    - 같은 학생·주제에 **같은 글이 두 번 이상 저장된 중복 행 19개, 전부 회차를 잡아먹었다**(같은 회차 중복 0).
      - 이 가운데 **앞 글 결과를 못 받고 다시 낸 것은 1개(12/15 sch5602 3→4회차)**뿐이다.
      - **18개는 앞 글 결과를 받은 뒤 같은 글을 그대로 다시 낸 것**이다(간격 13초~하루, 송림 5-6이 14개). 점수는 대부분 같고, 99→100처럼 오른 것이 3번.
      - 즉 네트워크 중복은 드물다. "고치지 않고 다시 내기"가 회차를 먹는 것은 다른 문제다(제품 결정 대상, 이번 계획 밖).
  - **왕복**: 지금 첫 글은 기다리는 왕복 3(제출 전 확인 SELECT, /api/ai, insert)과 기다리지 않는 3(시도 start, done, grading_ms). 수정본은 이전 글 is_final update가 더해져 기다리는 왕복 4. 바꾼 뒤에는 `POST /api/submit-essay` 1번(토큰 → 확인·회차 → 시도 start → **점수 없는 행 먼저 insert** → 채점 → 같은 행 update → 수정본이면 is_final)과 done 신호 1번(grading_ms 합침, 702 "저장됐지만 결과 못 감"을 계속 재는 용도).
  - **재사용**:
    - 671 `pendingRowFields`(grade_reason 비움, `grade_claimed_at=now`, `grade_tries=0` = "채점 중" 표식).
    - 696 `req.internalSubject`(before = 새 행 created_at) + 새 표식 `req.internalSubmit`(시험 반 #보류시험·보류 사유 계산을 살림. 본문으로 못 켬).
    - 701 본체에서 "채점 → 보정 → 조건부 저장"을 `gradeClaimedRow(admin, sub, classId, { notify, internalSubmit })`로 추출(선점·학급 상한은 기존 함수에 그대로).
    - 학급 상한 조회 2곳에 `.gte('grade_tries', 1)`(제출 경로의 채점 중 행이 상한을 막지 않게).
    - 치명 오류(열쇠·잔액·로그인)는 방금 넣은 행을 지우고 종전 오류. 안전 필터는 같은 행을 `blockedRowFields`로 바꾸고 담임 알림은 서버가 보냄.
  - **중복 방지 submitKey**: [제출] 때 `crypto.randomUUID()`. 기기에 `{topicId, phase, 글 해시}`와 함께 두고 같은 글로 다시 누르면 같은 번호를 쓴다(677 자동 재전송, 새로 고침, 다른 탭 포함). 서버는 유일 인덱스에 걸리면 그 행을 돌려준다(done이면 AI 0번, pending이면 노란 카드). 결과를 화면에 보인 뒤에는 번호를 버리므로 위 18개 같은 "같은 글 다시 내기"는 막지 않는다. 회차 계산은 순수 함수 `nextAttemptOf`로 빼서 옛 길과 공유. SQL 초안: `alter table submissions add column if not exists submit_key uuid; create unique index if not exists submissions_submit_key_uniq on submissions (submit_key) where submit_key is not null;`. (user_id, topic_id, attempt) 유일 제약은 보류.
  - **다시 들어올 때**: 결과 복원은 지금도 된다(`loadTodayTopic`가 마지막 행을 보임). 더할 것은 ① 저장된 행과 글자가 같은 기기 슬롯 정리 + submitKey 삭제 ② 응답을 네트워크 오류로 못 받았으면 같은 번호로 `action:'status'` 한 번 물어 결과나 노란 카드를 바로 보이기.
  - **(a) "✅ 기다리던 점수가 나왔어요" 알림**: 지금 이 알림을 넣는 곳은 2곳이다. `lib/gradePending.server.js`(버튼·701 회차)와 `pages/api/grade-backfill.js`(학생 화면 폴링). 추출한 `gradeClaimedRow`는 알림을 넣지 않고 `{ saved }`만 돌려준다. 알림은 부르는 쪽이 정한다: `gradeWaitingSubmission`(버튼·회차)은 종전처럼 저장 성공 때 알림, 제출 경로는 알림 없음. 그래서 같은 요청에서 바로 채점된 글에는 알림이 안 가고, 요청이 끊기거나 보류돼 701·버튼·학생 화면이 나중에 채운 글에만 간다. 게이트: 제출 경로 정상 채점 → notifications insert 0건, 보류 → 회차 채점 → 1건.
  - **(b) 교사 목록에서 숨기는 기준 = 90초(`CLAIM_MS`와 같은 값)**: 근거는 30일 서버 채점 시간 3,368건(p50 5.0초, p95 13.2초, p99 28.2초, 최대 60.4초, 90초 넘음 0). `isGradingNow(sub, now)` = pending이면서 사유 없고 시도 0이며 `grade_claimed_at`이 90초 안. 90초가 지나면 이 함수가 거짓이 되어 **그대로 "⏳ 채점 대기"로 보인다**(종전 표시 코드 그대로). 같은 시각 선점도 풀려 701·버튼이 잡을 수 있다. 요청이 90초 넘게 살아 있다가 늦게 저장하면 조건부 저장(대기일 때만)이라 둘 중 하나만 저장된다.
  - **(c) 같은 요청 안에서 기다리는 시간과 학생 화면**: 채점 호출 규칙은 지금 `lib/congestionPolicy.js` 그대로다.
    - 구글이 거절하지 않으면 한 번에 최대 60초(예산 없음).
    - 거절(503·분당 429)을 한 번이라도 받으면 그때부터 합계 30초, 메인 단건 15초, 503은 2·4·6초 간격 재시도, 429는 다음 모델.
    - 그 안에 안 되면 보류 사유가 붙는다.
    - 보류 사유면 행은 이미 저장돼 있으니 사유만 채우고 `status:'pending'`을 돌려준다. **학생 화면은 지금 보류 카드와 같다**("⏳ 글은 잘 냈어요" + "구글 AI 서버가 지금 많이 바빠요. 글은 잘 저장됐어요. 점수가 나오게 다온클래스가 계속 챙기고 있어요." + GradePendingBadge 폴링).
    - 기다리는 동안 문구도 같다(0~6초 맞춤법 확인, 6초 글 평가, 15초부터 "⏳ 채점 중이에요. 조금만 기다려 주세요").
    - 다른 점은 하나다. 지금은 보류 뒤 학생 기기가 insert를 해야 해서 그게 실패하면 오류 창이 떴다. 바꾼 뒤에는 그 실패가 없다.
    - `GRADE_DEFER_OFF`로 보류를 끈 반은 종전처럼 오류 창(행은 지움).
  - **(d) 되돌리기(사용자가 Vercel 화면에서)**:
    1. Vercel 대시보드 → 이 프로젝트 → 위쪽 **Settings** 탭 → 왼쪽 **Environment Variables**.
    2. 이름 `NEXT_PUBLIC_SUBMIT_SERVER`, 값 `off`, 환경은 **Production** 체크 → **Save**. 이미 있으면 그 줄 오른쪽 **⋯ → Edit**에서 값만 `off`.
    3. 위쪽 **Deployments** 탭 → 맨 위 Production 배포 줄 오른쪽 **⋯ → Redeploy** → 창에서 **Redeploy**.
    4. 2~3분 뒤 그 배포가 **Ready**가 되면 학생 화면은 옛 길로 제출한다. 이 이름은 화면 코드에 빌드 때 박히므로 Redeploy가 꼭 필요하다(저장만으로는 안 바뀜).
    5. 다시 켜려면 값을 `test`(시험 반만)·`all`·학급 id 쉼표 목록으로 바꾸고 똑같이 Redeploy.
    - submit_key 칸·인덱스는 남겨도 무해.
  - **불변 고정**: 프롬프트·모델 설정·열쇠(gate-grade-internal에 제출 경로 글자 비교 묶음), 회차·수정 횟수(`nextAttemptOf` 표), 맞춤법 전용 검사 칸(`strict_status`·`strict_at`), 점수 역전 기록(ai.js 그대로), 조언 이행 계약(rewriteGrading 그대로), 저장 칸 목록.
  - **단계**: 0단계 SQL 적용·701 실측·중복 건수 확인 → 1단계 시험 반(`NEXT_PUBLIC_SUBMIT_SERVER` 기본 test) 시연 4종(정상 첫 글·수정본, #보류시험, 제출 직후 탭 닫기 → 다시 열기, 오프라인 뒤 같은 글 다시 제출 → 행 1개) → 2단계 본인 반 하루 → 3단계 all.
  - **크기·위험**: 큰 작업, step 4~5개. 새 파일 `pages/api/submit-essay.js`·`lib/submitServer.js`·gate-submit-server. 고칠 곳 ai.js(표식 1개), gradePending.server.js(추출), grade-backfill.js(상한 1줄), grading-attempt.js(done에 grading_ms), student/index.js(두 제출 함수 분기, 다시 들어올 때 슬롯 정리), 교사·관리자 3~4쪽(select·필터). **spell 전담 파일 접촉 없음.**
  - **⑤ [spell 세션 전달 메모] 문장 끝이 기호일 때 문체 수 세기가 빈다**: 12/15 문체개입 의심 '생각한다❗️❗️❗️❗️ → 생각합니다.'(4bec0212 반, 12/14 글, 199자)에서 `lib/koreanRules.js` `countSentenceStyles`가 존댓말 0·반말 0으로 셌다. 문장 끝이 ❗️·이모지 같은 기호로 이어지면 끝맺음을 못 찾는 것으로 보인다. 그러면 다수결 차단과 styleUnify 표식이 둘 다 비어 반말 글의 존댓말 교정이 그대로 통과한다. 함께 본 사례: '보있다 → 보았습니다'(b0c78938 반, 존댓말 2·반말 2 반반 글, 오타 교정과 문체 변경이 한 교정에 섞임). main은 읽기만 했다(spell 전담 파일).
- **★완료 트랙 step696~698 (2026-12-08, spell 청유형·문장 조각 판정 / main 대기 글 채점 / styleUnify 정합)** — 전부 push 완료. 12/8 사고와 693~696 상세는 §13 [★12/8 구글 78분 장애·15편 방치 + step693] 블록.
  - `fa45871` step696(spell): **존댓말 청유형 '-ㅂ시다/-십시오'를 존댓말로 분류**(청유→명령 오교정 차단). `lib/koreanRules.js` `isPoliteEnding`.
  - `1af1b84` step697(spell): **문체역행 판정을 문장 조각 단위로**(문장 경계에 걸친 교정이 판정을 피하던 것 차단).
  - `571bbd9` step696(main): 점수 대기 글을 담임·관리자가 평소 방식으로 채점(`pages/api/grade-pending.js`, `req.internalSubject`). **⚠ 번호 중복: 696은 spell `fa45871`과 main `571bbd9` 두 개다(해시가 권위).**
  - `75ef6fd` step698(main): **styleUnify 끝맺음 판정에 청유형 추가(spell 696 정합)** — `lib/styleUnify.js` `endsPolite`('읍시다'·'십시오' 끝, 또는 '시다' 끝이면서 앞 글자 받침 ㅂ)를 endsFormal 참·endsPlain 거짓으로. `isPoliteEnding`과 같은 식. '아니다' 예외·TAIL_RE·표식 조건·순서·필드 불변. gate-style-unify 17→22.
  - 이력 순서는 835572a→fa45871→1af1b84→571bbd9→75ef6fd. 이 문서 커밋이 699.
  - `6bf8dc2` step700(main, **push 완료. origin/main 반영을 12/15에 확인. 아래 "로컬 커밋·push 대기"는 12/8 당시 표기였다**): **구글 혼잡 알림 띠(표시만).** `lib/congestionNotice.js`(순수: 10분 창에 눌렀을 때 실패 5번 또는 보류 5편이면 busy. 경보 ALERT_RULES의 전체 합계와 같은 값, 한 반 기준은 안 씀. 기준이 내려가도 마지막 신호 뒤 채점 성공 흔적이 없으면 busy 유지, 성공이 확인되면 30분 recovered, 성공 없이 2시간이면 말없이 ok. 30분 안에 다시 몰리면 같은 혼잡으로 이음) + `lib/congestionNotice.server.js`(읽기만, 인스턴스마다 1분 보관, 시험 반 제외, 실패 가르기는 경보와 같은 `splitGradeFailures`) + `pages/api/congestion.js`(GET, 로그인 확인 없음, 답은 state·since·clearedAt뿐) + `components/CongestionBanner.js`(교사 홈·학생 글 보기 Header 바로 아래, 2분마다, 엿보기 동일, `?congestionDemo=busy|recovered`로 모양 확인). 학생 노란 카드 문구는 `STUDENT_PENDING_CARD_MESSAGE`·`STUDENT_PENDING_CARD_NOTE`(기록 화면의 `STUDENT_PENDING_MESSAGE`는 그대로). 게이트 `gate-congestion-notice` 48 신설(총 29종). 12/8 실제 기록에 대 보면 12:02 혼잡 띠(12:01부터) → 12:31~12:32 잠깐 풀림 띠 → 13:13 풀림 띠 → 13:43 사라짐.
  - **⚠ 700의 문구는 아직 사실이 아닌 약속을 담고 있다**: "풀리면 자동으로 채점돼요", "다온클래스가 계속 챙기고 있어요". 지금은 학생 화면이 열려 있을 때와 담임·관리자가 버튼을 누를 때만 채점된다. 서버가 알아서 채점하는 장치(계획 (가), `/api/grade-sweep`)와 함께 또는 그 뒤에 push하길 권했다. → **12/15 정정: 701과 함께 push됐다. 약속을 받쳐 주는 701 자동 채점은 아직 실제로 돈 적이 없다(아래 702 블록 ②).**
  - `57ed6d3` step701(main, **push 완료. origin/main 반영을 12/15에 확인**): **점수 대기 글을 서버가 알아서 채점 + 담임 안내 2종.**
    - 본체 이동: 696의 `pages/api/grade-pending.js` 안 "선점 → 채점 → 저장 → 학생 알림"을 `lib/gradePending.server.js` `gradeWaitingSubmission(admin, sub, classId)`로 옮겼다(로직 그대로). 버튼 경로는 권한 확인 뒤 이 함수만 부른다. `req.internalSubject`를 쓰는 곳은 이제 이 파일 한 곳.
    - 회차: `lib/gradeSweep.js`(순수: 하루 안 된 글을 오래된 것부터 → 하루 넘은 글, 240초 예산, 구글 거절 2번이면 멈춤, 하루 한도에 걸린 반만 제외, `minuteKey`) + `lib/gradeSweep.server.js` `runGradeSweep`(대기 글 없으면 끝 → `grade_sweeps`에 분 단위 기본 키로 자리 잡기(충돌이면 물러남, 표 없으면 무동작) → 글마다 다시 읽어 본체 호출 → 편수 기록). 시험 반 글도 채점하고 편수는 `graded_test`에 따로. `lib/pendingBatch.js`에 선택 인자 `order`·`shouldStop` 추가(없으면 종전 동작).
    - 경로: `pages/api/grade-sweep.js`(POST, `CRON_SECRET` 필수, 본문 안 읽음, 한도 300초), `pages/api/cron-grade-sweep.js`(vercel.json `0 19 * * *` = 04:00 KST. 회차 뒤 `sendStuckNotices`: 24시간 넘게 대기인 글이 있는 반 담임에게 "⏳ 점수를 아직 못 받은 글이 있어요" 1건, 반마다 7일 1회, 시험 반 제외).
    - 깨우는 곳 3곳(`lib/gradeSweepKick.server.js`, 인스턴스마다 1분 1회, 10초 뒤 연결을 놓음, 주소는 `VERCEL_PROJECT_PRODUCTION_URL`만. 없으면 무동작. 덮어쓰려면 `GRADE_SWEEP_BASE_URL`): ① `grade-backfill.js` 저장 성공 직후 1줄 ② `grading-attempt.js` 완료 기록(받아 둠·안전 필터 제외) ③ `version.js`.
    - 혼잡이 끝난 날 담임 안내: `lib/congestionDayNotice.server.js`. `cron-ops-report.js`(15:00 KST)가 보고를 만든 뒤 부른다. 지난 24시간에 풀린 혼잡이 있으면 그동안 받아 둔 글이 있던 반 담임에게 "📮 구글 AI 서버가 혼잡했던 날이에요" 1건(반마다 20시간에 1통, 15:00에 아직 혼잡이면 다음 날 "어제"로). 700의 계산을 `congestionEpisodeOf`로 꺼내 같이 쓴다.
    - 운영 보고: "서버가 알아서 채점한 글 N편" 줄(운영 반만, 판정 색 없음). 키 `sweepGraded`·`sweepSkipped`.
    - 게이트: `gate-grade-sweep` 47 신설, `gate-grade-internal` 38 → 63(⑥ 회차를 가짜 DB·가짜 구글로 실제 실행: 학생 직접 제출과 프롬프트 동일, 1분 1회, 표 없으면 무동작, 거절 2번 멈춤, 시험 반 따로, 경로 보호, 깨우기). 총 30종 PASS, build 통과.
    - SQL `migrations/step701-grade-sweeps.sql`: **적용 완료**(12/15 조회에서 표가 읽힘. 줄은 0. 12/8 18시 이후 받아 둔 글이 0편이라 회차가 할 일이 없었다).
    - **push 뒤 실측할 가정**: 깨운 쪽이 10초 뒤 연결을 놓아도 `/api/grade-sweep`이 끝까지 도는가. 확인법은 `grade_sweeps`의 `finished_at`·`graded`가 채워지는지(회차가 10초보다 오래 걸린 줄에서). 안 채워지면 Vercel 요청 취소가 켜져 있다는 뜻이므로 `SWEEP_KICK_WAIT_MS`를 회차 길이만큼 늘리는 안으로 바꾼다.
    - 미접촉: `pages/api/ai.js`, `lib/prompts.server.js`, `lib/koreanRules.js`, `lib/gradeRow.js`, 학생·교사 화면. `grade-backfill.js`는 1줄만.
  - **다음은 702.** → 12/15: 702는 위 블록. 703은 문서 커밋([★제출 구조 계획] 블록 추가). 704~707은 최상단 블록. **다음은 708.**
  - **게이트 현황(12/8, 28종 전체 PASS)**: gate-korean-rules **237** / gate-prompts **215** / gate-style-unify **22** / gate-grade-internal 38 / gate-ops-report 213 / gate-pending-batch 49 / gate-change-facts 20. build 통과.
- **★완료 트랙 step673~675 (2026-11-11, 관리자 시험 학생 / 시험 반 보조 / 채점 보류 전 학급 적용)** — 전부 push 완료. 판독·조사·실검증 기록은 §13 [★11/11 판독·시험 학생·671 실검증·전 학급 적용] 블록.
  - `3f12088` step673: **관리자 "🧪 시험 학생으로 열기".** 원칙은 "관리자 권한을 학생 쓰기 경로에 풀지 않고 진짜 학생 세션으로 바꿔 탄다". `lib/testStudent.js`(순수: 시험 반 6975 `TEST_CLASS_ID`, 시험 학생 아이디 `sihum6975a`·`sihum6975b`, `isTestStudentProfile`, `testStudentRefusal`, `isTestTab`) + `pages/api/admin-test-student.js`(입력은 accessToken·slot뿐, 학생 id를 받지 않음 → 프로필·인증 계정 대조 → `test_student_opens` 기록(실패하면 발급 거부) → 일회용 로그인 링크 → 링크 계정 재대조) + `pages/test-student.js`(착지, 토큰 로그인 뒤 /student) + `lib/supabase.js`(착지 주소로 들어온 탭만 sessionStorage·별도 저장 이름. 다른 탭은 종전과 같음) + `components/AdminTestStudentButton.js`(관리자 머리줄). SQL `migrations/step673-test-student-opens.sql` **적용 완료**, 계정 2개는 `node scripts/make-test-students.mjs --apply`로 **생성 완료**(닉네임 "시험 학생 1"·"시험 학생 2", 번호 98·99, 실명 없음). 게이트 `gate-test-student`.
  - `01c89ad` step674: **시험 반 보조 3종.** ① 버튼을 누를 때 6975에 오늘 날짜 학급 주제가 없으면 가장 최근 학급 주제를 "[시험] …"으로 복사(`ensureTodayTestTopic`, 실패해도 창은 열림) ② 관리자 집계 제외 스위치 `EXCLUDE_TEST_CLASS_FROM_ADMIN_STATS`(켜짐): 합산 카드 학생·누적 글쓰기·오늘, "⏱ 채점 시간" 표, 시도·구간 표에서 6975 전체를 뺌(종전 조회는 그대로 두고 따로 세어 빼기) ③ `pages/api/admin-test-cleanup.js` + [🧹 시험 글 정리]: 입력 없이 시험 학생 1·2의 글만 휴지통으로(완전 삭제 아님).
  - step675(이 문서와 같은 커밋): **채점 보류 전환을 전 학급에 적용 + 시험 학생 붙여넣기 허용.**
    - `lib/gradeDefer.js`: 스위치를 "기본 켜짐 + 끄는 목록"으로 뒤집음. `DEFER_DEFAULT_ON=true`, `DEFER_OFF_CLASS_IDS=[]`, `parseDeferOff`, `isDeferClass(classId, offRaw)`. 서버(`pages/api/ai.js`)만 `process.env.GRADE_DEFER_OFF`를 넘긴다. **끄는 법**: 전체는 Vercel 환경변수 `GRADE_DEFER_OFF=all` 저장 뒤 Redeploy(코드 수정 없음). 특정 반은 같은 변수에 학급 id를 쉼표로 적고 Redeploy, 또는 `DEFER_OFF_CLASS_IDS`에 id 추가 후 push. Vercel 환경변수는 새 배포부터 적용되므로 Redeploy가 꼭 필요하다(완전한 무배포 끄기는 아님. DB 값으로 옮기려면 SQL이 필요해 이번에는 하지 않음).
    - `#보류시험` 강제 실패는 `FORCE_DEFER_CLASS_ID`(시험 반 6975)에서만. 7420 포함 실제 학급은 글에 문구가 있어도 효과 없음.
    - 켜진 학급의 채점 2타입은 메인 모델만 쓴다(보조 전환 없음). **교사 재평가도 같은 서버 경로라 메인만 쓴다**(671 시범 때와 같은 동작이 전 학급으로 넓어짐). 혼잡 중 재평가는 실패할 수 있다.
    - 교사 대기 설명 `TEACHER_PENDING_HINT` = "구글 AI가 바빠서 글을 먼저 받아 두었어요. 학생이 화면을 켜 두면 자동으로 채점돼요. 급하면 재평가를 눌러 주세요." 배지 title 전부 + 학생 글 보기 상세에는 보이는 한 줄로. 교사 홈 "오늘 N건 제출" 펼침 미리보기는 대기 글을 "⏳ 채점 대기"로 표시(숫자 줄에 대기 건수는 따로 없음, 제출 건수에는 포함).
    - 대기 글 폴링(`GradePendingBadge`)을 내 글 기록(`pages/student/history.js`) 상세에도 추가. 학생 홈은 재진입 시 오늘 주제의 대기 글이 결과 화면으로 복원되며 폴링이 다시 돈다.
    - 붙여넣기: `pages/student/index.js` `handlePaste` 맨 앞에서 `isTestStudentProfile(user)`면 통과(차단·복붙 판정 둘 다 없음). 막는 곳은 글쓰기 칸 2곳(첫 글·수정본)뿐이고 같은 함수를 쓴다. `components/Header.js`는 실명이 없을 때 시험 학생만 닉네임으로 표시.
    - 게이트: `gate-grade-pending` 39 → 46, `gate-test-student` 46 → 52.
- **★완료 트랙 step665~669 (2026-11-10, 663 회귀 수리 / 측정을 "제출 시작" 기준으로 / 혼잡 시 포기·문구·연타 / 구간 계측 / 채점 보류 표식 기반)** — 전부 push 완료. 판독·사고 기록은 §13 [★663 판정·11/10 사고·근본 원인 분석] 블록.
  - `7111908` step665(10:44 배포, 긴급): **663의 15초 끊기를 "구글이 거절한 뒤"로 한정.** a5e43b0은 메인 단건 15초·합계 30초를 503/429 수신 여부와 무관하게 적용했다(11/4 지시 "거절 뒤에만"이 빠짐). 수리: `lib/gemini.js` `cgSignaledAt`(이 호출의 첫 503/429 분당 수신 시각) 전에는 단건 60초·예산 없음(663 이전과 동일), 예산 30초 시계는 첫 거절 시각부터. `attemptTimeoutMs`에 `congested`·`hasNextModel` 인자 — 넘어갈 모델이 없으면 15초 상한 없음. gate-congestion-policy 27→38.
  - `dec559a` step666: **채점 대기 측정을 "제출 시작" 기준으로.** `grading_attempts`(1행 = 첫 누름부터의 한 시도, 30분 안 재누름은 tries+1, finished_at null = 결과 못 받은 시도. RLS 켜고 정책 없음 = 서비스 롤 전용, 본문·실명 없음. SQL **적용 완료**) + `pages/api/grading-attempt.js`(start/done, 실패는 200으로 삼킴) + 학생 홈 `markGradingAttempt`(발사 후 망각) + `pages/api/admin-grading-attempts.js`(관리자 전용, 원인은 서버에서 붙이고 학생 id 제외) + 관리자 "⏱ 채점 시간" 칩 "🖐 처음 누른 뒤 결과까지" 구획. step654의 추측 해석 줄("구글 혼잡일 가능성")은 제거하고 사실 문장("결과 못 받은 시도 N건, 그중 503 M건·한도 초과 K건·(시간 초과 T건·)원인 불명 J건")으로. 원인은 error_logs 매칭(같은 학생, 첫 누름 5초 전~마지막 누름 2분 뒤의 마지막 1건). gate-grading-timing 29→49.
  - `05893a6` step667: ① 넘어갈 모델이 없을 때 503이면 2회에서 포기하지 않고 예산 안에서 2·4·6초 간격 재시도(실제 최대 3회, 모델당 시도 상한 4가 먼저 걸림) ② "구글 AI가 지금 바빠요"는 서버 오류 응답 `code: 'AI_CONGESTED'`(503·429 분당, 일일 한도·타임아웃 제외)일 때만. 15초 경과 문구는 "⏳ 채점 중이에요. 조금만 기다려 주세요" ③ 오류 모달 뒤 [제출]·[수정본 제출] 재누름 30초 대기(남은 초 표시, 로그인 만료 제외). gate-congestion-policy 38→43.
  - `9da2bff` step668: **채점 구간별 시간 계측.** `grading_attempts`에 `queue_ms`(쓰로틀 대기)·`strict_ms`(맞춤법 전용 검사 구간)·`grade_ms`(채점 호출 구간)·`server_ms`(/api/ai 전체) — SQL `migrations/step668-attempt-timing.sql` **적용 완료**(컬럼 17개). `lib/gemini.js` `callGeminiStructured`는 계측 래퍼(안쪽 `callGeminiStructuredInner`가 종전 본문), 결과 메타 `__queueMs`·`__callMs`, 실패 에러 `timing`. `pages/api/ai.js` 채점 2타입 응답 `__timing`, 실패 로그 `context.upstream.timing`. 관리자 칩 "⏳ 구간별 시간" 표 + 사실 문장("15초 넘은 시도 N건: 가장 오래 걸린 구간이 채점 호출 A건·쓰로틀 대기 B건·맞춤법 검사 C건·그 밖 D건", 한 번 눌러 결과 받은 시도만, 그 밖 = 대기 − 세 구간). gate-grading-timing 49→59, congestion 43→45.
  - `8d72ddc` step669: **채점 보류 표식 기반(표시 정리, 보류 행은 아직 안 만듦).** `migrations/step668-grade-status.sql`(11/10 **적용 완료**, 파일 이름은 668 그대로): `submissions.grade_status`(pending|done|failed)·`grade_reason`·`grade_tries`·`grade_claimed_at`. `lib/gradeStatus.js`(순수: isPendingGrade·isFailedGrade·noScoreLabel/Hint·exportScoreCell·pendingRowFields — **total_score는 반드시 null**, 0 금지) + gate-grade-pending 21. 표시 분기: 학생 홈 결과 화면·글 기록·교사 학생 글 보기(배지·엑셀)·제출 현황·신고함·StudentFeedbackCard·관리자 목록. 로직 수리: 챌린지 열람 잠금(점수 없는 글만 낸 학생도 제출로 봄 — **안전 필터 글만 낸 학생도 이제 열람 가능**)·순위 동결(48시간 안 된 보류 글이 있으면 확정 미룸)·재평가(보류·실패면 grade_status done, 점수 없던 글은 previous_* 백업 생략)·맞춤법 60초 가드(보류 글 제외).
  - `0c64cd2` step671(11/10 16:45 배포): **채점 보류 전환과 접속 시 채점 — 배포됨, 학급 스위치는 하랑초 뽀로로반(7420) 한 반만 켜져 있다. 실제 앱에서는 아직 한 번도 돌려 보지 못했다.** `lib/gradeDefer.js`(학급 스위치 `DEFER_PILOT_CLASS_IDS`, 보류 판정 `deferReasonOf`, 강제 실패 표식 `#보류시험`, 선점 90초·학급 60초 창 4건·폴링 20초/30초/30회) / `pages/api/ai.js`(켜진 학급의 채점 2타입은 메인 모델만 `opts.model`, 혼잡·한도·시간 초과로 끝나면 오류 응답에 `defer:true`·`deferReason`, 서버 내부 호출 표식 `req.internalBackfill`) / `lib/aiClient.js`(`err.defer`) / 학생 홈 `savePendingSubmission`(`saveBlockedSubmission` 틀 + `pendingRowFields`, grading_path 'deferred') + `components/GradePendingBadge.js`(폴링) / `pages/api/grade-backfill.js`(글 주인만 채점 유발, 선점·학급 상한 → **ai.js 핸들러를 서버 안에서 그대로 호출** → `lib/gradeRow.js` 보정 → `eq(grade_status,'pending')` 조건부 저장 → 학생 알림 'message'). **전 학급에 영향이 가는 변경 1건**: 학생 홈에 두 벌 있던 보정 코드를 `lib/gradeRow.js`(`normalizeGradingResult`·`gradedRowFields`)로 교체 — gate-grade-row 61(이전 인라인 코드를 기준 구현으로 27사례 × 첫 글·수정본 대조). gate-grade-pending 21→38. 계획과 달라진 점: 채점 본체를 `lib/grading.server.js`로 추출하지 않고 ai.js 핸들러 직접 호출(그래서 학생 토큰이 있을 때만 채점 가능 — 담임 화면은 배지만, 새벽 크론은 추출 필요).
  - step672(11/10 저녁, 이 커밋): 문서만(코드 수정 없음). 671·긴급 확인·"조언 먼저" 계획·결정 기록·집에서 이어갈 순서.
  - ⚠️ **671이 켜진 채 미검증이라는 점**: 7420 반이 실검증 전에 수업을 하고 그때 구글이 혼잡하면 새 경로(글 먼저 저장 → 화면이 열려 있는 동안 자동 채점)가 처음으로 실제 동작한다. 문제가 보이면 `lib/gradeDefer.js`의 `DEFER_PILOT_CLASS_IDS`를 빈 배열로 바꾸고(게이트 `gate-grade-pending.js`의 "시범 학급은 한 반(7420)뿐" 줄도 같은 커밋에서 수정) 배포하면 종전 동작으로 돌아간다. 이미 pending으로 저장된 글은 교사 학생 글 보기의 재평가 버튼으로 채점할 수 있다(669에서 재평가가 grade_status를 done으로 정리).
  - ⚠️ **번호**: 계측이 668을 써서 채점 보류는 669(표시)·671(전환과 접속 시 채점). 670·672는 문서. 사용자가 부르는 "672(새벽 안전망)·673(3편 비교)"는 이 문서가 672를 써서 **실제 커밋 번호로는 673·674부터**가 된다(커밋할 때 origin 최대 번호 +1). 혼동을 피하려면 이름으로 부를 것. 계획 파일(`C:\Users\user\.claude\plans\partitioned-zooming-bengio.md`) 본문의 668A·B·C = 669·671·672로 읽는다.
  - ⚠️ **실데이터 미검증**: 666·668·669 모두 배포 뒤 제출이 0건이라 실제 앱에서 행이 쌓이는지 미확인. 11/11 첫 수업이 첫 실데이터(체크리스트 ①).
- **★완료 트랙 step663 (2026-11-04, 구글 혼잡(503/429) 시 대체 경로 전환 단축)** ⚠️ **11/10 판정: 실패·회귀(§13 블록 참조). 아래 "쓰로틀 주원인 아님"은 유효, "보조 모델로 구제"라는 전제는 무효(보조 성공률 10%).** — 배경 실측(11/3 08:20~59): 메인 모델 503 4회 연속이면 `callGeminiStructured`가 보조 모델로 안 넘어가고 throw(채점 503 오류 111건), 보조 모델은 60초 TIMEOUT으로만 선택돼 성공 글도 100~159초. 1분 넘음 22/1,117편(2.0%) 전부 503 재시도·폴백 경로, 정상 경로 0건.
  - `lib/congestionPolicy.js`(순수, 신설): 503 1회째 2초 뒤 1회 재시도·2회 연속이면 다음 모델 / 429(분당) 즉시 다음 모델(마지막 모델은 예산 안 1회 대기) / 합계 예산 30초(쓰로틀 대기 포함)·메인 단건 타임아웃 15초·보조는 남은 예산 / `quotaLineOf`(429 quotaId 1줄). gate-congestion-policy 27.
  - `lib/gemini.js` callGeminiStructured: `opts.congestion={deadlineMs,mainTimeoutMs}`가 있을 때만 혼잡 분기(없으면 종전 그대로). 예산 소진·마지막 모델 혼잡은 종전 TIMEOUT 문구 오류(`[congestion …]` 원인은 upstream 속성). 혼잡 전환(503·429·15초 매달림)은 결과 `__congestion`('busy503'|'rate429'|'timeout'). 429면 `e.quotaLine` 동봉 + 서버 콘솔 `[quota]`·`[congestion]` 1줄.
  - `pages/api/ai.js`: grading·rewriteGrading 2타입만 `congestion: GRADING_CONGESTION_OPTS`(보조 모델 키당 하루 20회 보호 — 예시·챗봇 등은 종전 재시도). error_logs context.upstream에 `quota` 1줄(체크리스트 ⑤ 판정 재료).
  - `lib/gradingTiming.js` 경로 'congestion'(error_then_retry > congestion > fallback > retry_N > pending > inline), gate 25→29. 관리자 칩 라벨 "구글 혼잡 전환".
  - 학생 홈: 제출 버튼 3단계 문구 20초→15초 "⏳ 구글 AI가 지금 바빠요. 잠시 기다려 주세요" / 결과 카드 상단 1줄 "⚡ 구글이 혼잡해서 다른 AI가 채점했어요"(제출 직후 `__congestion`, 재진입 `grading_path`) / 교사 학생 글 보기 같은 문구 배지. 쓰로틀 14 RPM·피크 가드·프롬프트(spell 파일)·안전 필터·일일 한도 기억 불변.
  - 11/4 쓰로틀 꼬리 검증(503 없는 날 11/2·11/4, 20~60초 50건): 같은 학급 60초 창 최대 11건으로 14 미달, 20초 대기 의심 ≤4건, retry_N 11건(상류 재시도 성공). **쓰로틀 주원인 아님 → 키 추가·대기 분할 보류.**
- **★완료 트랙 step653~661 (2026-10-30 오후, 가시성 3건 / 관리자 엿보기 상위 글 창 수리·열람 계측 / spell 문체 방향 왕복 종결·'아니다' 정합)** — 커밋 단위 요약(전부 push 완료, git log 8375d65..origin/main **11건** 전수 대조로 미기재 0):
  - `a557215` step653(main): 핸드오버 추가(637~652 트랙 + §13 [★초안 유실 사고] + 배포 규칙 09~15시 밖 + ⑪ 서버 측 초안 저장 검토). 문서만.
  - `b52ed9c` [spell] step653: **문체 통일 방향을 존댓말 우선으로 고정(존댓말→반말 금지)** — 반말 다수 글에서도 존댓말 소수 문장은 두고, 반말→존댓말 통일 문구를 허용. (→ 656에서 철회.)
  - `1f2bf55` step654: **관리자 "⏱ 채점 시간" 칩 가독성** — 전문 용어 제거: 머리 한 줄 문장(`lib/gradingTiming.js` headlineOf·interpretTimings·fmtSecKo), 열 이름 보통(절반)/거의 모두(95%)/가장 오래/1분 넘음 + ⓘ 툴팁, 경로 칩 툴팁, 0은 초록, 표 아래 한 줄 해석. gate-grading-timing 22→25. 집계 로직 불변.
  - `424904b` step655: **교사 글 모음 가시성** — 학생 글 보기 주제 상단 "📚 지금 반 친구들에게 보이는 글 (N)" 묶음(순위·실명·닉네임·점수·자동/선생님 선택·🙈 빼기=기존 togglePeerShare) + 👀 학생이 보는 화면 미리보기(PeerShareCard, 닉네임만) + 교사 홈 "오늘 N건 제출" 펼침에 "📚 친구들에게 보이는 글 N편 → 학생 글 보기". 선정 알고리즘·API 불변.
  - `d1f114d` [spell] step656: **반말 위주 글 문체 교정 양방향 금지로 복귀(653 허용 문구 철회)** — 637 원칙(반말 다수 글은 문체 교정 0)으로 되돌림. 10/30 반말 위주 글 "아니다→아니에요" 10건이 계기.
  - `5d33f2c`+`1009513` step657(main): **관리자 오류 탭을 사람이 읽는 형식으로** — `lib/errorHumanize.js`(순수: mergeLogs 같은 사용자·작업·60초 안 클라 ai_call+서버 api_error 쌍·반복을 한 카드 "N번 시도", 대표 로그=upstream 동봉 서버 로그 우선, 번역표 happenedOf 안전/네트워크/타임아웃/503/429/JSON/진입 사유, seenOf 학생 체감 문장, groupByDay KST·같은 학급 3건 이상 묶음 머리, daySummary) + gate-error-humanize 19. 탭: 오늘 요약 줄·날짜 구분선·조치 필요만 펼침·무시 가능 `<details>`·영어 원문·JSON은 "자세히 ▸". 기록 구조·분류기·필터 불변. 1009513은 주석 번호 정정(spell 656과 충돌).
  - `be31a9d` [spell] step658: **문체역행 필터를 반말 다수 글 전체로 확장**(발동 조건 formal≤1 → plain>formal) — 반말 다수 글의 반말→존댓말 교정을 코드 레벨에서 전부 차단(drop_reason '문체역행').
  - `aadfef2` [spell] step659: **'아니다'를 반말 종결로 분류** — countSentenceStyles·isStyleRegression에서 '아니다' 끝을 '니다' 존댓말 규칙보다 먼저 반말로(분포·문체역행 사각지대 제거). 핸드오버 §13 "아니다→아니에요" 10건의 원류.
  - `86ea654` step660(main): **관리자 엿보기 상위 글 창 0편 수리 + 학생 열람 계측** — 원인: `supply-ranking.js` admin 분기(step582)가 동결본 없으면 `winners: []` → 관리자 소개 글 패널 12편(승인 11·거절 1)인데 학생 엿보기 창은 "아직 소개할 글이 없어요"(학생 본인 계정은 3편 정상, 김서환 조건 재현). 수리: `lib/showcaseRanking.server.js` peekShowcase(aggregateShowcase를 rankPool·attachEssays·loadShowcaseRows로 추출, 같은 풀·순서·후보, showcase INSERT·AI 검토·동결 쓰기 0) → admin도 승자 3명 + `adminPreFreeze` 유지 → 학생 모달·TeacherShowcaseModal 안내 1줄 "엿보기 화면이에요. 아직 검토 전인 글은 여기 표시되지 않아요." 계측: 학생 본인 토큰 + `view:true`(창 열기만, fetchMyRank·history 제외) + winners≥1 → `supply_showcase_views` 1행(student_id·supply_topic_id·created_at) + `migrations/step660-supply-showcase-views.sql`(**적용 완료** — 11/4 확인: 테이블 존재, 11/1~4 열람 25행) + 관리자 패널 "👀 학생 열람 N회". 소개 창 성공 열람 기록은 이전엔 없었음(peer_share_views는 글 모음 전용).
  - `b4d2be7` step661: **styleUnify 끝맺음 판정에 '아니다' 예외·끝 기호 ; : 추가(spell 659 정합)** — `lib/styleUnify.js` endsFormal/endsPlain '아니다' 끝=반말, TAIL_RE에 ; :("할것이다.;" 표식 누락 3건 해소). 표식 조건·순서·필드 불변. gate-style-unify 12→17.
  - ⚠️ **번호 중복 3건(해시가 권위)**: 653(spell b52ed9c · main a557215) · 656/657(spell d1f114d=656, main 5d33f2c는 656으로 커밋 뒤 657로 주석 정정) · 658(spell be31a9d. main의 "step658 지시"는 660으로 이동). 이력 순서는 b52ed9c→a557215→1f2bf55→424904b→d1f114d→5d33f2c→1009513→be31a9d→aadfef2→86ea654→b4d2be7.
  - 10/30 분석(커밋 없음, `_last-report.md` 참조): ⓐ 소개 창 선정 조건 전수표·깔때기(뽀로로반 33→16 approved, 0 되는 단계 없음) ⓑ 동의 기준 불일치 consent_received(ConsentPanel) vs realname(소개 창) — 현재 1명 ⓒ 날짜 비교는 전부 KST(`lib/kstDate.js`·`showcaseRanking.server.js:13-16`).
- **★완료 트랙 step637~652 (2026-10-28~30, 진입 속도·튕김 수리 / 채점 지연 분석·측정·수리 / spell 문체 한 방향·무감점 범위·학년 인자·교정 규칙 정합·복합어분리 / 신고 가시성·빠른 엿보기·신고 사유 구조화 / 초안 유실 사고 → 저장 슬롯)** — 커밋 단위 요약(전부 push 완료, git log e32f673..origin/main **21건** 전수 대조로 미기재 0):
  - `2cf6264` step637(main): **학생 진입 수리 A** — `/api/supply-adopt`를 비차단으로(응답 adopted에 방금 받은 오늘 주제에 없는 id가 있을 때만 챌린지 카드 1회 재조회, 주제 선택·글 불변) · `lib/entryAuth.js` 신설 `queryWithAuthRetry`(진입 profiles 조회가 401/PGRST30x/JWT면 refreshSession 1회 → 같은 조회 1회 재시도, 학생 홈·getEffectiveProfile·관리자 홈 3곳) · `logAuthBounce`(로그인으로 보내기 직전 error_type `auth_bounce`, 분류기 "🟤 진입 튕김" 조치 필요, gate-safety-block 59) · `Promise.allSettled` 1건 → `Promise.all(map catch)`(iOS 12).
  - `06fd1f7` step638: **교사·관리자 진입 수리 B** — 교사 홈 직렬 11왕복 → 2라운드 병렬 3왕복(topics count 중복 제거, 조회별 safe 분리) · 관리자 loadAll 직렬 14 → 첫 배치 13 병렬(15→2왕복), 담임·작성자 학급은 첫 배치 전량에서 매핑, 추천 공유·주제 공유 추적·비번 요청·에러로그 학생 번호는 해당 탭 첫 진입 때 로드(loadAll 재호출은 로드된 것만 갱신). error_logs는 "24h 에러" 카드 때문에 첫 배치 유지(지시 대비 차이) · getUser → getSession(getEffectiveProfile·관리자 checkAuth, 소비자 25곳 확인. 교사 홈 복구 이메일 판정만 getUser 유지).
  - `4b64165` step639: **진입 측정 C** — `@vercel/speed-insights` ^2.0.0 + `_app.js` `<SpeedInsights />` · 교사·관리자 홈에 학생 홈과 같은 `[perf]` 로그(profile·라운드·총계).
  - `bfbdd5a` [spell] step637: **문체 통일 강제를 반말→존댓말 한 방향으로 제한** — `buildStyleLine` minority==='formal'(반말 다수·존댓말 소수) 분기 신설: "반말 위주의 글입니다. 문체 교정을 하나도 만들지 마세요. … 독자에게 말 거는 문장·부탁·인용은 존댓말로 둬도 됩니다." 반환. 존댓말 다수→반말 소수 통일 강제·동률·단일 문체 분기 불변. 배경 10/14~28 반말 위주 글의 반말→존댓말 10건·존댓말→반말 어색 7건. gate-prompts 163→168.
  - `e485d18` [spell] step640: **수정본 신규 무감점 범위에 문법·활용 오류 명시** — 수정본 채점 (마) 첫 문장 "맞춤법·띄어쓰기·문장부호 오류" 뒤에 "와 문법·활용 오류(어미나 조사를 잘못 쓴 것. 예: '놀는게', '먹을려고')" 삽입(계약 2.0 원칙 ③, 10/15 하락 1건 70→65 '놀는게'). gate-prompts 168 유지(계약 문구 39→40), korean 200 유지.
  - `e6ac481` step641(main): **진입 튕김 익명 기록 API** `pages/api/auth-bounce.js` — 토큰 불필요(세션 없음·토큰 거절 튕김도 기록), 서비스롤 insert, step165 api_rate_limit 패턴 버킷 `auth_bounce` 분당 30·일 300/IP, 입력 화이트리스트(reason·screen·status·code 40·error 200·role), user_agent는 요청 헤더, role 'unknown'·user_id null(PII 없음) · `logAuthBounce`를 이 API 호출로 교체(발사 후 망각·같은 screen|reason 60초 1회) · 세 홈 no_session도 기록 · `cron-trash-cleanup` api_rate_limit 2일 정리.
  - `b822e64` step641: 주석 번호 정정(e6ac481 안의 'step640' → 'step641', 병렬 세션 640과 충돌 해소). 주석만.
  - `d9d50cb` step642: 핸드오버 갱신(637~641 트랙 7건 + §13 문체개입 판정 정정 블록 + 체크리스트 ⑤⑥ 종결 + 게이트 10/29 + 번호 규칙). 문서만.
  - `2b404cc` step643: **채점 대기 시간 실측** — `migrations/step643-grading-ms.sql`(submissions.grading_ms integer·grading_path text, 선택 적용·멱등, **10/29 적용 완료**) · `lib/gradingTiming.js`(순수: deriveGradingPath 우선순위 error_then_retry>fallback>retry_N>pending>inline, summarizeTimings 일별 KST·학급별 n/p50/p95/max/60초 초과, nearest-rank) + gate-grading-timing 22 · `lib/gemini.js` 성공 반환에 `__attempts` 메타(총 시도 수, 로직 불변) · 학생 홈: 측정 시작=확인 대화상자 통과 직후(연타 잠금 자리), 종료=callAI 반환, insert 뒤 별도 update(컬럼 미적용이면 실패 무시), gradeFailRef로 실패 후 재시도 판정, 안전 필터 차단 저장은 미측정 · 관리자 의심 교정 탭 "⏱ 채점 시간" 칩(최근 14일, class_id만, 3,000건 상한 — 머리 요약·경로 분포·일별/학급별 표, 60초 초과 빨강). 지시 대비: 시작점을 버튼 클릭이 아닌 대화상자 통과 직후로.
  - `4b713eb` [spell] step641: **채점·수정본 채점·예시 글 프롬프트의 "초등 5학년" 고정을 학급 학년 인자(grade)로** — `gradeWords(grade)`(1~6 정수 외·미전달 → 5), gradingPrompt·rewriteGradingPrompt·exampleEssayPrompt에 `grade = null` 인자, correctionsRules에 `{ grade }` 옵션(규칙 5). 미전달 시 바이트 동일. gate-prompts 168→175. 호출부 연결은 main 645.
  - `1aede54` step644(main): **AI 429 판정을 errorDetails로 + 일일 한도 서버 기억 + 수정 화면 예시 버튼** — `lib/quotaError.js`(순수: classifyQuotaError — quotaId PerDay=일일·PerMinute=분당, 메시지 꼬리 JSON 복구, legacy 'per day'만; retryWaitSec — retryDelay 올림·상한 20초, 없으면 3·6·9; nextPtMidnightMs) + gate-quota-error 19 · `lib/gemini.js` callGeminiStructured: 일일 판정·대기 교체(분기 구조·maxRetries·타임아웃 불변 — 바뀐 동작은 "분당 429가 즉시 폴백 대신 백오프"와 대기 시간뿐), 한도 기억을 서버 모듈 Map `${hashKey(apiKey)}|${model}` → PT 자정 TTL(키별, 종전 window 가드 no-op 수리), getQuotaHitModels(apiKey)·markQuotaHit(apiKey, model) 서명 변경 · 학생 홈 `showDeferredExample` 공용 핸들러 + 수정 화면(step 'rewrite') 예시 블록 3분기(만드는 중/본문/보류 안내+📖 예시 작품 보기). gate-safety-block 59 유지. 503→폴백 전환은 보류. **작업 2 보고 정정**: SDK는 details를 메시지에도 덧붙이며 실제 버그는 분당→일일 오판이었다.
  - `fac04c4` [spell] step644: **수정본 채점 corrections 규칙을 첫 글 correctionsRules 단일 소스로 정합** — 자체 7항 + 헤더 [문체 분포]/[띄어쓰기] 주입 제거, `correctionsRules(rewriteEssay, { grade, subject: '수정본' })` + "13. 같은 오류가 여러 번 나오면 각각 다 잡으세요" 로 교체(최소 교정 (라)·표현 제외 (다)·규칙 4·9·10·11 포함). correctionsRules에 `subject` 옵션(기본 '학생 글'이라 grading·grammarStrict·grammarOnly 불변). 직전 지적 재포함 (아) 유지. gate-prompts 175→200(REWRITECORR 6 + BUILD/RULES 합류).
  - `6228b28` step645: **pending 적체 해소 + 학급 학년 서버 조회 전달** — `lib/strictCheck.server.js` partitionSweep(순수: 24시간 지난 pending은 교사당 상한 무관 전부 만료, 보완 대상만 교사당 4) + sweepPending 2단계(ⓐ 만료 일괄 skipped update 1회·in 절 500·summary.expired ⓑ 24시간 안·10분 지난 pending 오래된 순 30건 보완) + gate-strict-sweep 5. 배경: 오래된 pending 30건 중 24건이 한 교사라 밤마다 4건만 종결 → 95건 적체 · `pages/api/ai.js` getClassRow(classId: classes.teacher_id·grade, 인스턴스 메모 10분) — grading의 getClassTeacherId 조회를 대체(재조회 0), rewriteGrading·exampleEssay 1회, 세 프롬프트에 `grade`(1~6 정수, 아니면 null) 서버 전달, 클라이언트 payload 학년은 받지 않음(지시 변경으로 학생 홈 payload 수정은 되돌림).
  - `42eaf9a` step646: 핸드오버 갱신(637~645 트랙 13건 + §13 블록 4개 + 체크리스트 ①~⑨ + 게이트 10/29 마감). 문서만.
  - `e7e5b9b` step647: **관리자 "🚨 학생 신고" 행 인라인** — 칩 열 때 1회 조회에 topic_id·report_reason·feedback_overall·total_score·max_score·attempt 추가(글 본문·실명 미조회). 각 행 2줄: 1줄 기존 배지·라벨(담임 엿보기/학생 글 탭, 클릭 불변)·시각 + **"👁 학생 화면"**(새 탭 `/student?as={user_id}&topic={topic_id}` — 633 학생 엿보기 + `?topic=` 딥링크로 그 글의 피드백 화면) + "✅ 해결"(미해결만). 2줄 💬 사유 80자 · 🤖 종합의견 60자 · 점수/만점·N회차(점수 null "🟣 점수 없음").
  - `690a4b5` step648: **관리자 빠른 엿보기 검색** — `pages/api/admin-peek-search.js`(admin-last-logins 인증 관행: getUser → role admin 아니면 403, POST 외 405, 토큰 없음 401. q 2자 미만 → items [], 공백 토큰 전부 포함 일치, 교사 먼저 최대 20건. 교사 `학교 반 · 이름 선생님` → `/teacher?as=` / 학생 `학교 반 N번 · 닉네임` → `/student?as=`. **학생 실명 미반환**) + `components/AdminPeekSearch.js`(SchoolAutocomplete 관행: 300ms 디바운스·2자 최소·늦은 응답 폐기·바깥 클릭·↑↓ Enter Esc, 클릭 → 새 탭) + 관리자 제목 줄 오른쪽 배치. 실검증: GET 405·토큰 없음/잘못된 토큰 401(curl). 관리자 양성 경로는 미검증.
  - `7607417` step649: **피드백 신고 사유 구조화** — `lib/reportReason.js`(순수: REPORT_TAGS 5 = 점수가 이상해요 / 맞춤법 지적이 틀렸어요 / 내 글에 없는 말을 해요 / 무슨 말인지 모르겠어요 / 기타, `buildReportReason` → "[태그] 상세"(40자 절단, 목록 밖 null), `parseReportReason`(구 자유 입력 tag null), `isDailyLimitReached(3)`) + gate-report-reason 9. 학생 홈 "🚨 이 피드백 이상해요" → prompt() 대신 칩 모달(1개 필수, 선택 입력 40자, 엿보기 비활성). 글당 1회(reported)·**하루 3회**(본인 행 reported_at ≥ KST 자정 count, 조회 실패 시 막지 않음) 초과 안내. 저장 컬럼·담임 종·관리자 알림(631) 불변, SQL 없음(report_reason 재사용). 관리자 신고 행 태그 배지. 담임 신고함 표시 불변("[태그] 상세" 그대로).
  - `832e388` step650: 핸드오버 추가(637~649 트랙 17건 + §13 [★신고 144건 판독] + 체크리스트 ⑦ 교체·⑩ spell 이관 3건). 문서만.
  - `1b42105` [spell] step649: **사전 등재 합성어 분리 교정 차단(복합어분리)** — `lib/koreanRules.js` COMPOUND_WORDS 13(어린아이·매일매일·가전제품·여름방학·겨울방학·우리나라·하나하나·이것저것·점심시간·집안일·생일선물·생일잔치·학교생활, 표준국어대사전 등재 합성어만) + `isCompoundSplitCorrection`, mergeCorrectionsDetailed에 복합어분리 필터(drop_reason '복합어분리', 붙이는 방향은 허용 → 왕복 종결). `lib/prompts.server.js` NO_CORRECT_LIST 복합명사 줄을 COMPOUND_WORDS 단일 소스로. 배경: 10/29 신고 판독 오교정 왕복 26건(⑩ⓐ 종결).
  - `6e229f6` step651: **초안 금고 → 게임식 저장 슬롯** — `lib/draftSlots.js`(순수, storage 주입): 키 1개 `draftSlots:{userId}`, upsertSnapshot(현재 슬롯 갱신 / |글자 수−baseChars|≥80 또는 3분 경과면 새 슬롯 / 빈 글 저장 안 함), prune(주제·단계별 5·전체 20), loadSlots(구 `draft:*`·`essay_backup_*` 1회 이관), saveSlots(용량 초과면 절반 재시도, 실패 false) + gate-draft-slots 14. 학생 홈: 구 초안 함수 7개·복원 배너·readDraft 블록 제거, 자동 저장(1.5초·pagehide·**visibilitychange**)은 현재 슬롯 갱신, 제출 성공·차단 저장·수정본 제출 때 그 주제·단계 슬롯 삭제, 저장 실패 1회 안내. **"📂 저장된 글 (N)"** 첫 글·수정본·"주제 없어요" 카드 상시 → 목록(제목·시각·글자 수·첫 60자)·미리보기·같은 주제·단계면 [불러오기](지금 글 있으면 confirm 후 먼저 저장) 아니면 [복사하기]. **오늘 주제 조회 error를 throw → 재시도 화면**(종전 0행 오판 → 빈 화면).
  - `8375d65` step652: **글쓰기 중 새로고침·전환 방지** — `components/VersionChecker.js` isWriting: `body[data-writing="1"]`이면 글자 수 무관 true(자동 새로고침 금지, 배너만). 학생 홈: step write/rewrite+주제 있음이면 body.dataset.writing='1'. `confirmLeaveDraft`(쓰던 글 먼저 저장 → "쓰던 글이 있어요. 다른 주제로 넘어갈까요?") + `switchTopic`으로 주제 전환 버튼 4곳 교체, 쿼리 감시자(종 알림)는 취소 시 URL을 지금 주제로 되돌림.
  - ⚠️ **번호 중복 4건(해시가 권위)**: 637(spell bfbdd5a · main 2cf6264) · 641(spell 4b713eb · main e6ac481·b822e64) · 644(spell fac04c4 · main 1aede54) · **649(spell 1b42105 · main 7607417)**. 640은 spell 단독. 이력 순서는 2cf6264→06fd1f7→4b64165→bfbdd5a→e485d18→e6ac481→b822e64→d9d50cb→2b404cc→4b713eb→1aede54→fac04c4→6228b28→42eaf9a→e7e5b9b→690a4b5→7607417→832e388→1b42105→6e229f6→8375d65.
- **★완료 트랙 step627~635 (2026-10-15, 채점 지연 수리 3 + 운영자·교사 가시성 6)** — 커밋 단위 요약(전부 push 완료, git log b0775cc..HEAD 9건 전수 대조로 미기재 0, 번호 중복 0):
  - `3cecc16` step627: **피크 시 호출 1회화** — `lib/peakWindow.js`(학급별 요청 시각 창 60초, 이번 포함 3건째부터 피크, 인스턴스 메모리) → grading 분기에서 피크면 전용 검사 인라인 생략(pending, 보완 큐 그대로) + `INLINE_GUARD_MAX=3`(인라인 전용, 백필 GUARD_MAX=5 유지) + 응답 `__exampleDeferred`로 예시 작품 자동 생성 보류 → 학생 카드 "📖 예시 작품 보기" 온디맨드(`lib/exampleDefer.js`). `[strict-inline]` 로그에 `peak=`. gate-peak-window 12. 베껴쓰기 감지(예시 비교) 코드는 원래 없음.
  - `07e13cb` step628: **쓰로틀 학급 키별 분리** — `lib/apiThrottle.js` 전면 교체: 키 해시(djb2) 버킷·14 RPM·요청 안 대기 1회 최대 20초(재귀 없음, 초과는 상류 429 백오프) · `computeWait`/`capWait` 순수 export · 머리 주석을 "서버 실행·인스턴스 메모리"로 정정. gemini.js 3곳 `throttleApiCall(apiKey)`. gate-api-throttle 14. 오류 분류기 변경 없음(그 로그는 console 전용).
  - `3a136aa` step629: **대기 안내 3단계 + 잠금 유예** — 제출 버튼 spell(0~6초)→grade(6~20초)→queue(20초~ "⏳ 친구들 글이 함께 줄 서 있어요. 조금만 기다려 주세요", 인원 수 없음). `checkTimeLock`에 `code` 추가, `lib/lockGrace.js` canUseLockGrace: 버튼 시점 통과 기억 → 채점 실패 뒤 종료 이후 재시도도 5분 안 1회 허용(저장 성공 시 기록 삭제, 서버 불변). 교사 잠금 옵션 아래 "제출이 한꺼번에 몰리면 AI 채점이 1~2분 줄을 설 수 있어요. 종료 시각에 3분 여유를 두면 좋아요." gate-lock-grace 10. 수정본 버튼은 단계 문구 없음(미적용).
  - `32e4b44` step630: 교사 홈 "✉️ 운영자에게 쪽지" 카드 — 헤더 💬 의견과 같은 FeedbackModal·feedback 테이블 재사용. prop `replyHint`로 교사 홈 경유에만 "답장은 🔔 알림으로 와요."(학생 의견엔 답장 경로가 없어 거짓 안내 방지). 엿보기는 assertWritable로 차단.
  - `c831171` step631: 학생 피드백 신고 → 관리자 종 + 카드 — `pages/api/feedback-report-notify.js`(service role, 본인 제출·reported=true·2분 이내 재검증, type `report` 재사용 — CHECK 11종, 제목 "🚨 피드백 신고 · 학교 반 번호", 링크 담임 엿보기 신고함, 본문·실명 없음). 대시보드 "🚩 신고(미해결)" 카드(reported=true·미삭제, 그리드 8열). "🙋 알리기"는 담임 전용 유지(긍정 신호, 관리자 소음).
  - `bbb6c2e` step632: **교사 글 카드 전국 소개 배지** — `pages/api/showcase-status.js`(교사 본인 주제·admin 조회, 제출 id in 절 봉인) + `lib/showcaseStatus.js`(approved&!hidden 🌏 전국에 소개 중 / pending 🔍 검토 중 / rejected 🚫 보류 title=사유 120자·닉네임이면 "닉네임을 바꾸면 다시 검토돼요" / approved&hidden 🚫 비공개 안내 — 4번째 상태). 글 모음 배지 줄 끝에 나란히. 주제 상단 "🌏 전국 소개 N편 · 📚 반 친구들에게 N편". gate-showcase-status 13.
  - `86e3644` step633: **관리자 학생 화면 엿보기** — 학생 4페이지 `?as={student_id}`. 선행 전수표: submissions 쓰기 8·rpc create_notification 4(미차단)·callAI 4(미차단)·fetch POST supply-adopt/supply-report/strict-backfill(배지 폴링=서버 쓰기)·localStorage 초안·Tutorial·auth.updateUser·signOut. 처치: `getEffectiveProfile(select, { allowedRoles })`(기본값 종전) · `lib/supabase.js` Proxy rpc 차단(읽기 허용 목록 READ_RPCS 4종: grade_avg_stats·topic_copy_counts·topic_like_counts·admin_class_stats) · `callAI` 전역 throw · errorLog 무기록 · 배너 kind='student' · StrictPendingBadge disabled · 서버 `asStudentId`(peer-share list·supply-ranking locked/myRank, admin만, 열람 계측 미기록). 학생 본인 경로(?as= 없음)는 종전 getSession 그대로. 쓰기 버튼은 보이되 disabled, 닉네임·비밀번호·Tutorial·TutorChat 미렌더, logout→/admin. 진입점: 교사 학생 관리 이름 칸 "👁 학생 화면 엿보기"(관리자가 볼 때만) / 관리자 학생 글 탭 각 행 👁(학생별 탭 부재 대체). **교사 엿보기 회귀 확인 필요**(TOP5·성장 그래프 rpc).
  - `63b6570` step634: 학생 의견 답장 전달 — saveReply가 작성자 학생이면 admin_reply 제목 "운영자 답장이 왔어요"·링크 /student. 학생 홈 맨 위 파란 배너 "💬 운영자 답장이 왔어요 (N건)" + 답장 보기/✕ 닫기(=/api/feedback-mark-read 본인 행만). 교사 경로 불변. `classes.feedback_reply_visible_to_students`(step205, 미사용)는 게이트로 안 씀(백로그).
  - `c2029bc` step635: **학생 신고 전체 이력** — 선행 확인: 담임 ✓ 확인 완료가 reported_at·report_reason을 **지우고 있었음** → reported=false만(둘 보존, 10/15 이전 해결분 복구 불가). `migrations/step635-report-resolved-at.sql`(선택, 해결 시각 컬럼 — 코드는 별도 update 시도·실패 무시). 의심 교정 탭 칩 "🚨 학생 신고"(의심 교정 0건이어도 칩 표시): 총/미해결 건수·필터 전체/미해결/해결·한 줄 = 상태·학교 반 번호·주제·신고 시각(·해결 시각)·본문 없음. 미해결 클릭 → 담임 엿보기 신고함 `?as=&sub=`(ring 강조·스크롤), 해결 → 학생 글 탭. "✅ 해결"(관리자, sub_update admin 허용). 🚩 카드 클릭 → 이 칩.
  - 번호 중복 없음. 이력 순서는 3cecc16→07e13cb→3a136aa→32e4b44→c831171→bbb6c2e→86e3644→63b6570→c2029bc.
- **★완료 트랙 step616~625 (2026-10-12~15, 챌린지 배너 문구·우리 반 글 모음 1단계·문체 통일 결정화·열람 계측)** — 커밋 단위 요약(전부 push 완료, git log 177abbd..HEAD 10건 전수 대조로 미기재 0):
  - `9a5336c` step616: 챌린지 안내 문구 정리 — 교사 홈 배너 제목 "🌏 전국 글쓰기 챌린지"("새 기능" 제거) + "최근 주제: '…' (M/D)" 1줄(614 fetchSupplyList 재사용·pickLatestSupply, 없으면 생략) + 설명 교체 + 버튼 "🔔 새 주제 자동으로 받기"/"나중에" 유지. 발행 목록 조회는 checkAuth 1회로 배너(엿보기 포함)·원클릭 카드 판정 공용(페이지당 API 1회). 교사 화면 '발행' 표현 전부 "올라와요" 계열로 교체.
  - `dc86204` step617: 배너 설명을 **좋은 점 2줄** 앞세우기("✅ 주제를 직접 만들지 않아도 돼요 … 자동으로 들어와요." / "✅ 아이들이 다른 학교 친구들의 잘 쓴 글을 읽어볼 수 있어요 (닉네임으로 소개돼요).") + 마지막 회색 한 줄 "지난 주제는 주제 관리에서 언제든 가져다 쓸 수 있어요." 문구만(조건·동작·계측 불변).
  - `8dff4a3` step618: 배너 첫 줄 대시(—)를 마침표로(문구 원칙: 대시 금지). 문구만.
  - `acc22e5` step619: **우리 반 글 모음 1단계 ① 배관(화면 없음)** — `migrations/step619-peer-share.sql`(classes.peer_share_enabled·peer_share_show_score 기본 false + peer_share_overrides add|exclude, RLS 정책 없음=서버 전용, **10/12 적용 완료**) + `lib/peerShareSelect.js`(주제별 학생 최고점 attempt≤2 상위 5·동점 선착, 제외=점수 null·paste·숨김·미동의(realname 공백)·삭제·작성자 미존재; exclude는 자동에서 뺌, add는 자격 재검증) + `pages/api/peer-share.js`(POST list|show|hide, 학생=담임 주제만·OFF→enabled:false·본인 제출 없음→locked, 응답=순번·닉네임·본문·mine(+설정 시 점수)만, student_id·실명·submission_id 미포함) + `lib/peerShareClient.js` + gate-peer-share 11. **선행 확인 ⓐ: submissions RLS(sub_select, step147)가 같은 학급 행을 이미 학생에게 열어 두므로 이 API는 본문 숨김이 아니라 열람 조건 강제·선정 단일화 역할(§13 글 모음 블록·체크리스트 ⑤).**
  - `2215506` step620: ② 교사 화면 — 학생 글 보기 주제 상단, OFF && 채점 글 5편 이상이면 켜기 카드("📚 이 주제 잘 쓴 글 5편을 반 친구들에게 보여줄까요? …" + "📚 우리 반 글 모음 켜기"=classes.update 학급 전체 ON) → ON이면 상태 줄 "✓ 우리 반 글 모음이 켜져 있어요. 자동 N편 + 선생님 선택 M편." 글 카드 도장 행 아래: 동의 전 회색 / "🙈 글 모음에서 빼기"(+"📚 자동 선정" 배지) / "📌 글 모음에 추가". 엿보기는 버튼 비활성·배지만. ClassSettings "📚 우리 반 글 모음" 토글 + 하위 "친구 글에 점수도 보여주기"(기본 OFF). 교사 홈 "오늘 N건 제출" 펼침 끝에 OFF 학급만 안내 1줄.
  - `a45fbb9` step621: ③ 학생 화면 — `components/PeerShareCard.js`("📚 우리 반 친구들 글 (N편)", 닉네임(+"(나)")·<details> 📖 글 읽기·점수(설정 시)·"🙋 선생님께 알리기"(본인 제외, 세션 1회), 0편이면 미렌더). student/index.js 제출 후·재진입·수정본 직후 loadPeerShareFor(반 주제만, 챌린지 제외) → 피드백 블록 안 챌린지 상위 글 뒤·다시 쓰기 앞. history.js 상세 진입 시 1회(주제별 캐시). 알리기=create_notification type 'message' 재사용, 제목 "📚 N번 학생이 친구 글을 선생님께 알렸어요", 링크 /teacher/submissions?topic=.
  - `d6bee95` [spell] step622: **문체 통일 검출 결정화** — koreanRules `countSentenceStyles` 반환 확장(minority·minoritySentences ≤5, 따옴표 안 마스킹 제외·대화문 오교정 차단) + prompts `buildStyleLine(essay)` "[문체 분포 — 서버 계산, 사실로 취급] … 소수 문장 M개는 … 통일하는 교정을 반드시 포함 / 일관된 글: 하나도 만들지 마세요 / 동률: 한쪽으로만 / 판정 2문장 미만 생략"을 5종 프롬프트에 주입(CORRECTIONS_RULES const→`correctionsRules(essay)` 함수), 규칙 11(가) 재작성(2/3 문구 삭제·"[문체 분포]를 따르세요"), (나) 삭제·(라) 예외 단서, NO_CORRECT_LIST 중복 정리. 게이트 korean 174→183 / prompts 121→148. 배경: 존댓말 12+반말 1문장 글 통일 교정 미생성(10/12·8/20).
  - `a263a5f` [spell] step623: **띄어쓰기 교정의 글자 보존(이중 방어)** — koreanRules `hasLongNoSpaceRun(≥40)`·`checkSpacingIntegrity`(공백·문장부호 제외 글자열 동일 또는 편집거리 ≤2) → mergeCorrectionsDetailed '띄어쓰기변형' 폐기 + prompts `buildSpacingLine` "[띄어쓰기 — 서버 계산] … 글자를 하나도 빼거나 바꾸지 마세요 … 고유명사는 붙여 둡니다"(`buildFactLines`로 [문체 분포]→[띄어쓰기] 순, 5종). 게이트 korean 183→200 / prompts 148→163. 배경: 10/2 송림초 23번 공백 없는 글 통째 교정에서 "등등을"·"싶었다도" 삭제·"우리은행" 분리(고유명사 분리는 글자가 같아 코드로 못 잡음 → 프롬프트 몫).
  - `f37013c` step624: **문체개입 감시 오탐 제거** — `lib/styleUnify.js` `tagStyleUnify(corrections, essay)`: minority 있을 때 original이 소수 문장에 포함·correction 끝맺음이 다수 문체면 `{ styleUnify: true }` 표식(비해당 불변). ai.js 규칙 병합 직후(grading·rewrite·regrade·grammarOnly·grammarStrict 공통) + strictCheck.server backfillOne. `_sql/step624-scan-correction-alerts-style-unify.sql`(**수동 실행 — 적용 여부 커밋에 기록 없음, 다음 세션 확인**): scan_correction_alerts '문체개입' CASE·WHERE에 styleUnify≠'true'. gate-style-unify 12. 배경: 622 이후 옳은 통일 교정(10/8 송림초 "마쳤다→마쳤습니다")이 의심 교정 탭에 적재.
  - `12e36d5` step625: **글 모음 열람 계측** — `migrations/step625-peer-share-views.sql`(`peer_share_views` class_id·topic_id·view_date·created_at, FK 없음, RLS select admin만·쓰기 정책 없음) + /api/peer-share 학생 list 응답에 글 1편 이상 실릴 때 1행(학생 ID·본문·점수 없음, 실패 무시·응답 불변) + 관리자 통계 타일 아래 한 줄 "📚 우리 반 글 모음: 켜진 학급 N · 최근 7일 열람 M"(ON 학급 수는 이미 받은 classes 행에서, 열람은 head count). **SQL 미적용(10/15) — 적용 전엔 0·0.** 삭제 줄 0·lint Error 0·build 통과.
  - 번호 중복 없음(10건 전부 단일). 이력 순서는 9a5336c→dc86204→8dff4a3→acc22e5→2215506→a45fbb9→d6bee95→a263a5f→f37013c→12e36d5.
- **★완료 트랙 step611~614 (2026-10-08~12, 전국 챌린지 접근성·주제 공유 품질)** — 커밋 단위 요약(전부 push 완료, git log f774166..HEAD 15건 전수 대조: 603~610 10건은 아래 블록에 기재돼 있어 미기재 0):
  - `c88edb0` [spell] step611: 핸드오버 갱신 — 603~610 트랙 §1 병합(문서만).
  - `8fd8149` step611: **주제 관리 상단 "🌏 최근 전국 주제" 카드** — 표시=발행 이력 있음+학생 1명 이상+7일 숨김 아님. ①"📥 이 주제 가져오기": 오늘 발행분(published_at 오늘 KST 창)이면 step477 원클릭(/api/supply-adopt force)과 같은 경로, 지난 주제면 제목·설명·rubrics(합100 보정)·min_length만 폼에 채움(일반 주제, source_supply_id 없음, AI 0). 같은 원본·같은 제목이 있으면 "✓ 이미 등록된 주제예요". ②"🔔 새 주제 나오면 자동으로 받기"(OFF일 때만)=classes.auto_supply_enabled update+supply-adopt 즉시(교사 홈 ON 직후와 동일). ①② onboarding_responses 'challenge_topics_card'/'clicked' 1회. 교사 홈 505 배너를 같은 원클릭으로 통일(설정 이동 제거). **"매일" 7곳 교체**(ClassSettings 라벨·설명·confirm, 홈 배너·원클릭 카드, 랭킹 탭). 학생 "안 쓴 지난 글"에서 챌린지 복사본 제외(쿼리 `.is('source_supply_id', null)`). 신설 `pages/api/supply-list.js`(발행 목록, service role, 안전 컬럼만)·`lib/supplyBands.js`(bandsForGrade·pickLatestSupply — 같은 날 공통·학년별이면 학년별 우선)·`lib/supplyClient.js`(adoptTodaySupply·fetchSupplyList·fetchTopicSource — 교사 홈 joinSupplyTopic·maybeSupplyAdopt도 이걸로 교체).
  - `2190b5b` step612: 단일 등록 폼 안 **"🌏 전국 주제 모음 (N)" 접힘 섹션** — 발행일 내림차순 `M/D · 학년대 · 제목` + [📥 가져오기](오늘 배지·✓ 등록됨). 가져오기=611 함수 재사용. 같은 제목이면 confirm "같은 제목의 주제가 이미 있어요. 그래도 가져올까요?". 원클릭 완료 표시를 원본 id Set으로 통합.
  - `74321f5` step613: **공유 주제 선택 시 원 주제 기준·설명·최소 글자 수 재사용(AI 0)** — 신설 `pages/api/topic-source.js`(resulting_topic_id 있는 로그만, description·rubrics·min_length+학급 grade, 교사 실명·teacher_id·class_id 미반환). applyFromLog가 등록된 공유 추천이면 채우고 rubricGen 생략, 404·실패면 기존 AI 경로. copiedSource→topic_copies·notify_topic_copied·익명 표시 불변. 폼 위 "{N}학년 선생님이 만든 기준이에요. 필요하면 고쳐 쓰세요."(학년 없으면 "다른 선생님이…") + 합계≠100 경고 1줄. 운영 설정 미복사.
  - `3aa933a` step614: 교사 홈 원클릭 카드(step477 maybeShowSupplyCard)의 공급 원본 조회를 클라이언트 직접 SELECT(RLS top_select상 교사 0행 가능성)에서 `/api/supply-list`+isToday로 전환(노출 조건·클릭·계측 불변) + 관리자 온보딩 라벨 `challenge_topics_card: '🌏 전국 주제 카드'`. 전환 전 0행 여부는 교사 토큰 없어 미실측(정책 텍스트 근거).
  - ⚠️ **번호 중복 1건(해시가 권위)**: 611(spell c88edb0 문서 / main 8fd8149 카드). 이력 순서는 c88edb0→8fd8149→2190b5b→74321f5→3aa933a.
- **★완료 트랙 step603~610 (2026-10-02~10-08, 퀴즈 핫픽스·린트·AI 안전 필터·spell 규칙 4종·'표기만 변경' 내용 동결·문체역행 치환)** — 커밋 단위 요약(전부 push 완료, git log 34a03b8..HEAD 10건 전수 대조):
  - `e3c57a7` step603: 학생 퀴즈 'ruleKeys is not defined' 긴급 핫픽스(598 c96fd73 회귀, 10/1 19:44~10/2 전면 불능). / `71212e4` step603: 체크리스트 ④에 한 줄(문서만).
  - `f7e8b6f` step604: 린트 도입(.eslintrc.json + `npm run lint`, 빌드는 ignoreDuringBuilds라 Vercel 무영향). 기존 Error 3건(students.js clearSelection no-undef ×2·StudentLoginInfoCard rules-of-hooks)은 보고만.
  - `a55b305` [spell] step605: 규칙 4종 — ㄹ받침+수+있/없(공백 또는 조사 도·는·가·밖에·만 뒤만, 앞 글자 실·철·말·별·골·술 제외) · 이였→이었('아니였' + 받침 명사 16 화이트리스트, 고양이였다·종이였다·민준이였다 보호) · 방학때→방학 때(점심때·저녁때·그때·이때·한때·제때 NO_FP) · 안/않 조사 확장(이/가→이/가/은/는/도, -지/-치+보조사 뒤 '않나'는 제외). 게이트 138→170.
  - `0fd9595` step606: AI 안전 필터 차단 우아한 처리 — detectSafetyBlock(blockReason·finishReason SAFETY/PROHIBITED_CONTENT 등)→422 AI_SAFETY_BLOCKED 즉시(재시도·폴백 0), 글 보존(total_score null + graded_with_model 'safety_blocked'), 학생 보라 안내 카드, 담임 알림, 관리자 분류기 '🟣 AI 안전 필터'(lib/errorClassify.js 추출), migrations/step606(점수·피드백 DROP NOT NULL), gate-safety-block 56. / `877aecb` step607: 랭킹·통계·성장 그래프·생기부가 점수 null 행 제외(0점 왜곡 방지).
  - `f957602` [spell] step608: rewriteGradingPrompt 규칙 11에 **(타) 항목 점수 변경은 그 항목의 변경 문장 인용 필수·전 항목 일괄 ±1 금지 / (파) [변경 사실]이 '표기만 변경'이면 맞춤법·문법 항목만 조정·나머지 동결**(해당 항목 없으면 전부 동결). [변경 사실]에 '표기만 변경' 줄(changeFacts.notationOnly 우선, 없으면 added/removed 공백·문장부호 제거 비교로 자체 판정). 게이트 119→120.
  - `fb7dc11` step608(main): **`lib/changeFacts.js` 추출** — 글자 수가 공백·문장부호 제외, 문장 비교는 **포함 판정**(마침표 없던 한 덩어리 ↔ 나뉜 여러 문장도 같은 내용이면 추가·삭제 아님), notationOnly(정규화 동일 또는 편집거리 ≤ max(3, 1%)·최대 6 — 됬→됐·조사 교정 수준)·addedCount·removedCount·normEditDistance. gate-change-facts 20 + replay 스크립트.
  - `a9c2a8e` [spell] step609: 문체역행 필터 — '~입이다' 오타(입니다·이다 혼동) + '~입니다' 교정이 반말 압도 글에서 통째로 폐기되던 것을 **'이다'형 치환 통과**("말입이다→말이다", "때문입이다→때문이다"; 9/3·10/8 실사례). reason이 '입니다'를 말하면 반말 기준 문구로 교체. '~이에요' 교정은 기존대로 폐기, 반말 글 아니면 분기 안 탐. 게이트 170→174.
  - `7096fdf` [spell] step610: [변경 사실] 판정 순서 — **notationOnly === true가 '변경 없음'보다 우선**(메인 608 포함 판정으로 표기만 고친 글이 추가 0·삭제 0·글자 수 동일이 되어 맞춤법 항목까지 동결되던 것 수정), false+동일→'변경 없음', 필드 부재→폴백. 추가·삭제 줄은 'N개(앞 5개만 표시)' 실제 개수(addedCount·removedCount). 게이트 120→121.
  - (참조) `8690e20` [spell] step590 규칙 3종('-고 싶다' 띄어쓰기·관형사+곳·조사 '라는' 받침 가드)은 582~593 블록, `5271ae7` [spell] step596 계약 2.0(직전 본문·변경 사실 주입, 하락엔 인용 강제)과 598~601 메인(퀴즈 / 이중 호출: 맞춤법 전용 선행→채점 주입·교사 60초 가드 ≤5·pending 보완·일일 크론 스윕 / 학생 안내: 2단계 버튼·⏳ 배지·30초 폴링 — Vercel Hobby라 2분 크론 미구현)은 아래 595~601 블록에 등재.
  - ⚠️ **번호 중복 1건(해시가 권위)**: 608(spell f957602 규칙 (타)(파) / main fb7dc11 changeFacts.js). 이력 순서는 e3c57a7→71212e4→f7e8b6f→a55b305→0fd9595→877aecb→f957602→fb7dc11→a9c2a8e→7096fdf.
- **★완료 트랙 step595~601 (2026-09-16~10-02, 수정본 채점 계약 2.0 완성·첫 채점 이중 호출·퀴즈 안전화·실험 스크립트)** — 커밋 단위 요약(전부 push 완료, git log 9256b56..HEAD 9건 전수 대조):
  - `a1a89f9` step595: 수정본 채점 입력에 직전 글 본문 + 서버 계산 변경 사실 추가(배관) — fetchPrevGrading에 essay_text, computeChangeFacts(공백 제외 글자 수·deltaPct·추가/삭제 문장 각 5개·120자), rewriteGradingPrompt에 prevEssay(2000자 상한)·prevScores·changeFacts 3인자 전달. 배경: 9/16 6975 실사례(직전 본문 없이 "분량이 줄었다" 거짓 사유).
  - `5271ae7` [spell] step596: **수정본 채점 계약 2.0** — rewriteGradingPrompt가 595의 3인자를 받아 [직전 글 본문]·[직전 항목 점수]·[변경 사실(서버 계산, 사실로 취급)] 블록 주입. '첫 글'→'직전 글'(학생 대면 '지난 글'), 항목 점수 출발점=직전 항목 점수, 반영 판정 근거=추가된 문장 인용, 변경 없음→동일 점수+'지난 글과 같아요'. 신규 무감점은 기계적 오류(맞춤법·띄어쓰기·문장부호)로 축소, 내용 훼손 추가(장난·무의미 글자)는 인용 시 감점 허용. 하락 허용 4종 열거 폐기 → "하락 근거 규칙"(추가/삭제 문장 인용 필수·변경 사실 모순 금지·인용할 문장 없으면 하락 불가). gate-prompts FACTS 5케이스 114→119 PASS.
  - `a49b3f8` [spell] step597: 실험 스크립트 `scripts/experiment-strict-vs-grading.js` 신설 — 첫 채점(통합) vs 맞춤법 전용(grammarStrict) 검출 건수 비교(이중 호출 도입 근거). DB select만·lib import만. 당시 로컬 시스템 키 없어 AI 비교 미실행.
  - `e48e123` step597: score_drop_reason 스키마 설명을 계약 2.0에 맞춤 — "직전 글 대비 추가되거나 빠진 문장을 따옴표로 인용한 한 문장", 인용할 문장 없으면 빈 문자열 ""(지시의 'null' 대신 — 스키마가 non-nullable STRING+required이고 서버가 string만 사유로 읽어 문자열 "null"이 학생 종합의견 앞에 붙는 사고 방지). 설명 문구만.
  - `c96fd73` step598: 맞춤법 퀴즈 출제 재료 안전화(`pages/student/quiz.js`) — 10/1 학생 의견 3건(보기 동일 "여름 방학"·정답 "안 는"·문맥 없음). 저장 corrections에 mergeCorrectionsDetailed 재적용(현행 필터를 과거 저장분에도) + 정규화 키(NFC·특수공백) 비교 + correction_alerts 의심 기록 제외(fail-open) + 규칙기반 검출 쌍 우선 + findOriginalRange로 위치 확실한 것만 출제·앞뒤 40자 문맥 1줄(교정 위치 빈칸). "않는→안 는"은 현행 koreanRules가 정상 차단함을 확인(과거 저장분) — 규칙 변경 없음.
  - `130cdf7` step599: 실험 스크립트에 `--model`·`--list-models` 옵션 + 표현 다듬기 의심 집계(공백 제외 편집거리 ≥3, 어림값). **실측(15편)**: 저장 94 / strict 3.1-flash-lite 116(+23%) / strict 3.5-flash-lite 122(+30%). 눈으로 본 오교정·깨진 출력: 3.1 1건 / 3.5 7건(바받침할·1옮기고·내용 단어 교체 등) → **3.5 탈락, 3.1 유지**. 3.1 재실행이 기존 116과 정확히 일치(temp 0 재현성).
  - `df52b48` [spell] step598: 무의미 교정 정규화(저장 단계에서 "여름 방학"=NBSP 유형 원천 차단) + '않나+용언' 과차단 수정(9/30 동북초 "매연이 않나오면" ×5). gate-korean-rules 갱신.
  - `8f5820a` step600: **첫 채점 이중 호출 배관** — 신설 `lib/strictCheck.server.js`(runStrictCheck: grammarStrict 조건·모델 3.1-flash-lite 고정·재시도 0·타임아웃 8s/보완 20s, countRecentGradings 교사 60초 집계, unionCorrections 전용 검사 우선 dedup, ensureStrictColumn 컬럼 확인 캐시, backfillOne·sweepPending). ai.js grading: 컬럼 OK·교사 최근 60초 N≤5면 전용 검사 인라인 → 결과를 gradingPrompt ruleErrors에 주입 → 채점 후 union 병합 → 응답 `__strictStatus`(done/pending/skipped). 신설 `pages/api/strict-backfill.js`(폴링 트리거, 본인/담임/관리자). cron-trash-cleanup에 sweepPending 단계. student/index.js insert에 strict_status/strict_at(플래그 있을 때만). `migrations/step600-submissions-strict-status.sql`(10/2 적용 완료). **Hobby 플랜(크론 2개·일 1회 제한)이라 2분 크론 미구현 → 학생 폴링 + 일일 스윕으로 대체.**
  - `34a03b8` step601: 이중 호출 학생 안내 — 제출 버튼 2단계 문구("🔍 맞춤법을 꼼꼼히 확인하고 있어요…" → 6초 뒤 "📝 글을 평가하고 있어요…", 시간 근사) + 신설 `components/StrictPendingBadge.js`(pending 배지 "⏳ 맞춤법을 꼼꼼히 다시 보고 있어요. 잠시 뒤 밑줄이 더 추가될 수 있어요." + 10초 뒤 첫 호출·30초 간격·최대 10분 폴링 → done이면 밑줄 갱신·배지 제거) — 학생 피드백·글 기록(내 글 보기·원문 비교) 소비 + 교사 제출물 카드 회색 칩 "⏳ 맞춤법 보완 대기". 표시·폴링만.
  - ⚠️ **번호 중복 2건(해시가 권위)**: 597(spell a49b3f8 실험 스크립트 / main e48e123 스키마 설명) · 598(main c96fd73 퀴즈 / spell df52b48 정규화·않나). 이력 순서는 a1a89f9→5271ae7→a49b3f8→e48e123→c96fd73→130cdf7→df52b48→8f5820a→34a03b8.
- **★완료 트랙 step582~593 (2026-08-24~09-15, 엿보기 랭킹 수리·오류 분류기·보고 규칙·카테고리 통일·수정본 채점 정책 전환)** — 커밋 단위 요약(전부 push 완료, git log 580..HEAD 전수 대조):
  - **[main 트랙]**
  - `256df15` step582: 전국 랭킹 엿보기 403 수리 — admin 동결본 읽기 허용(쓰기·키소비 차단 유지) + 모달 실패 인플레이스 처리 + 오류 로그 적재.
  - `36ab534` step584: 전국 랭킹 모달 담임 실명 주석 — 우리 반 동의 완료 학생만 실명(닉네임) 병기. 서버 부착·학생 응답 불변·엿보기 화면 일치.
  - `397bc55` step585: 관리자 오류 분류기 보강 — Load failed(사파리/iOS)=⚪ 네트워크, Script error.(교차출처)=⚪ 외부 스크립트(무시 가능). 패턴 추가만.
  - `bf52487` step586: 서버 AI 호출 실패 로그에 상류 원인 동봉 — status·오류 발췌(200자, key= 마스킹)·타임아웃 여부를 error_logs.context.upstream에 기록, 분류기가 upstream도 판정(+RESOURCE_EXHAUSTED→🟠 한도).
  - `510cb2a` step587: 보고 전달 규칙 정착 — v2 보고를 `_last-report.md`(UTF-8)로 덮어쓰기 규칙(CLAUDE.md) + `/report` 커스텀 명령(클립보드 복사) + gitignore 등재. 코드 변경 없음.
  - `7b9783b` step588: 수정본 채점 점수 하락 사유 구조화 — rewriteGrading 전용 스키마(essayFeedback+score_drop_reason) 그릇 신설. 하락+사유 → 종합의견 첫 문장에 결합해 학생 화면 노출, 모든 하락을 점수역전 감시에 기록, 관리자 탭 점수역전 칩. **※그릇만 있고 프롬프트 지시가 없어 실제 준수율 약 1/3 — spell 591에서 지시 편입.**
  - `200c704` step589: 주제 카테고리 단일 상수·4묶음(optgroup) 통일 — 친구 관계/가족 분리, 내가 만든 세상 흡수, 골고루 모드 묶음별 추출 + 복수 주제 등록 힌트·도움말(최유라 교사 의견). 서버 프롬프트·추천/등록 로직 불변.
  - `deac07a` step590: 점수역전 감시 한글화 + 표시 정책 — 감시 기록 문구를 관리자용 한글로(개발자 마커 제거), 사유 없음은 suspect_type '점수역전(사유 없음)', 사유 있음+하락 5점 이하는 생성 시 resolved=true(기록 보존·탭 비노출), 관리자 탭 '사유 없음만' 칩·진한 파란 배지·'직전 글 보기' 라벨. 배경: 12일 만에 293건 적체로 경보 기능 상실.
  - `8a22156` step591: score_drop_reason 준수율 원인 분리 — 감시 기록 reason 끝에 '합계 확인: 이번 AI N / 실제 M, 직전 AI P / 실제 Q' 절(모델 total vs 서버 scores 합), 관리자 카드는 불일치일 때만 🧮 표시. 스키마 필드 설명을 'scores의 합' 기준으로 보강. **확인 사실: 서버가 total을 scores 합으로 덮어쓰는 보정은 없음(학생 화면은 AI total을 캡만 하고 저장) → 하락 판정 기준 비대칭(직전=AI total, 이번=scores 합). 1주 관찰 후 판단.**
  - `fdc23b2` step593: 수정본 채점 계약 배관 — fetchPrevGrading select에 feedback_improve·improve_examples 추가, rewriteGradingPrompt에 prevImprove·prevImproveExamples 전달(없으면 null → 총평 폴백). spell 591의 2인자를 실제로 채움.
  - **[spell 트랙]**
  - `711396d` [spell] step583: 핸드오버 갱신 — 562~582 트랙에 spell 상세 병합, 수단 A 월 1회 루틴 등재, 관찰 목록 교체, 게이트 99·106 기록.
  - `8690e20` [spell] step590: 맞춤법 규칙 3종 추가('-고 싶-' 띄어쓰기·관형사+곳·조사 '라는' 띄어짐) — 8/28 실사례(가고싶은·어떤곳·여행지 라는 0건 검출→첫 채점 94점/수정본 90점 널뛰기). '라는'은 앞 글자 받침 가드. 게이트 103→115 PASS.
  - `6caf31e` [spell] step591: **수정본 채점 정책 전환 — "엄격화"→"조언 이행 계약"** (5원칙 상세는 §13 최상단 블록). 첫 글 조언(improve·improve_examples 신규 2인자, 미전달 시 총평 폴백) 항목별 반영/부분/미반영 판정, 신규 오류 감점 금지, 하락 허용 4종 외 금지, 하락 시 score_drop_reason 필수+overall 첫 문장=사유. 555·556 주입은 수정본 모드(자기모순 방지만), 만점 억제는 gradingPrompt 원칙 11로 이전. 게이트 106→114 PASS.
  - `999d6cb` [spell] step592: '잘 않나' 과차단 수정(9/1 인천산곡초 ×4) — original을 "잘 않나"→"잘 안 나"로 넓혀 생성 + isInvalidAnhToAn 화이트리스트. '않아→안 아' 등 차단 유지. 게이트 115→119 PASS.
  - ⚠️ **번호 중복 2건(main/spell 경합 — 해시가 권위)**: 590(main deac07a / spell 8690e20) · 591(main 8a22156 / spell 6caf31e). 이력 순서는 8690e20→deac07a→6caf31e→999d6cb→8a22156→fdc23b2.
- **★완료 트랙 step562~581 (2026-08-19~24, 온보딩 개선·엿보기 완성·제출 중복 사고 종결·spell 판정 원칙)** — 커밋 단위 요약(전부 push 완료):
  - **[main 트랙]**
  - `e0a3e4f` step562: no_students 카드 행동요령식 문구 교체 — 2단계 안내+'학부모 동의' 부담 단어 제거(문구만, 계측 불변).
  - `b33d68d` step563: 다음 걸음 모달 오버레이 클릭 닫힘 제거 — 실수 닫힘이 평생 1회 안내를 소멸시키는 누수 차단(✕·ESC만).
  - `38ce386` step564: 신규 교사 홈 다이어트 — 유료 사전신청 카드 수업 3회+ 문턱, 챌린지 배너 학생 1명+ 조건.
  - `fa743cb` step565: 모달 ✕=오늘만 닫기 + '다시 보지 않기' 체크박스. **dismissed 의미가 '명시적 거부'로 변경 — 깔때기 해석 시 주의(이전 dismissed=실수 닫힘 포함).**
  - `b62e019` step566: 체크리스트 주인공화 — "처음이세요? 첫 수업까지 5단계" 개명·필수 배지·10분 표기·최상단 이동·미완료 시 오늘만 닫기.
  - `0619e4f` step567: 관리자 탭 간 이동 뒤로 가기 수정(글 보기 replace→push + popstate 탭 동기화).
  - `449b217` step568: 엿보기 화면 일치 모드 — 교사 홈 온보딩 UI 표시 동일화, 쓰기 전면 차단(엿보기 표식 포함).
  - `70d5fae` step569 · `fbcb3a4` step570: 엿보기 8페이지 ?as= 지원(도움말·현황·성장·휴지통·신고함 / 주제·생기부 평어·맞춤법 일괄) — 읽기 대상 교사 전환 + 쓰기·AI 호출 전면 차단(관리자 키 소비 방지).
  - `b2a11d2` step574: 휴지통 실명 잠금(displayStudentName) + NotificationBell 엿보기 읽음 처리 조용히 생략.
  - `b7377cc` step578: 학생 제출 중복 insert 차단 — insert 전 존재확인·조회 error 오판 봉쇄·수정 허가 동률 안전화·지난 글 목록 갱신.
  - `e89703c` step579: 제출 비교 뷰 시간순 통일 — 정렬·라벨·비교 좌우·isLast를 created_at 기준으로(중복 attempt에도 자기모순 없게) + 관리자 ← 문구 교체·휴지통 제외.
  - `a7dba28` step581: 유료 사전 신청 UI 전면 제거 — 제품 내 수익화 메시지 0(공과금형 전환, 데이터·admin 명단 보존). (step580은 마감 문서 커밋 `56b87b8`.)
  - **[병렬 트랙 — 메인 571~573]** `c2369ac` step571 초안 금고(1.5초 저장+pagehide 플러시·수정본 복원 갭 수리·복원 배너 HH:MM·고아 키 정리) · `b1ebc50` step572 로그아웃 로컬 스코프(공유 크롬북 타기기 세션 사망 차단, 비번 재설정·계정 삭제만 global 유지) · `691af59` step573 callAI 401 자동 복구(세션 갱신 신선 토큰+1회 재시도) = **8/20 교실 사고(타기기 로그아웃→세션 사망→작성 중 글 유실) 대응 3종 + 백로그 '세션 만료 UX' 과제 해소.**
  - **[병렬 트랙 — spell]** `222e880` step569: **corrections 판정 원칙 승격**("유일한 기준: 원문이 틀렸는가") + **높임 교체 금지**(집→댁·에게→께, 8/19 실사례) / `b4ed4b9` step575: **미검출 전수조사(수단 A) 기반 규칙 7종 일괄 편입** — 시각·날짜·한번·우리반·그러고나서(표준형)·이로인해·안된다(오탐 가드: 제안된·고안된·참 안됐다) / `f4ea75a` step576: **'밖에' 핑퐁 금지** — 전수조사 발견(물밖에↔물 밖에 양방향 교정 공존), 조사(붙임)/명사구(띄움) 양방향 차단 / `21786a8` step577: step569 판정 원칙에 **문체 통일 예외 명시** — 원칙-문체조항 모순으로 섞인 글 통일 교정 침묵(8/20 실사례) 해소 / `d623a14` step563: NO_CORRECT_LIST 축약형(상세는 아래 552~560 블록 말미).
  - ⚠️ **번호 중복 3건(main/spell 경합 — 해시가 권위)**: 562(main e0a3e4f / spell d623a14) · 564(main 38ce386 / spell 정정 910a093) · 569(main 70d5fae / spell 222e880).
  - **[8/20 제출 중복 사고 — 종결]** 증상: 12번 학생 attempt=1 3행(비교 뷰 시간 역전·자기모순 배지). 원인 확정 ①insert 응답 유실→재클릭 이중 저장(22초 동점 쌍둥이) ②제출 이력 조회 error를 "미제출"로 오판→빈 폼→attempt=1 재삽입. **교훈: "조회 실패=없음" 추측 금지 — §0 원칙의 실증 사례.** 조치: 578(생성 차단)·579(표시 시간순 통일)·쌍둥이 1행 soft-delete(id 5ca35163-…, 8/21 10:41 KST, delete_reason 'dup-cleanup'). 후속 백로그는 §13 [사고 후속] 참조.
- **★완료 트랙 step552~560 (2026-07-23~24, 등록 병목·홈 가시성·채점 신뢰)** — 커밋 단위 요약(전부 push 완료):
  - `353ca6a` step552(메인): 학생 등록 병목 개선 — 다음 걸음 no_students 카드 문구 교체("학부모 동의 없이도 지금 바로"+명렬표 직행 딥링크 /teacher/students?mode=register+자가 가입 대안 한 줄, card_type·계측 불변) + 학생 0명 홈 배너(닫으면 익일 재표시, localStorage KST 날짜 키). **판정 기준: 등록 카드 따라감 11%→25%+, 판정은 개학 주간.**
  - `346974e` step553(메인): 교사 홈 "오늘 N건 제출" 펼침 — 최근 5명 미리보기(표시명·시각·점수·다시쓰기 표기), 6명 이상 "외 N명→제출 현황", 학생 줄 클릭 글 직행(?topic=&student= 기존 딥링크). count와 동일 필터(KST·숨김 제외).
  - `5c7448e` step554(메인): 교사 랭킹 화면 "🌏 전국 챌린지" 섹션(탭 구조가 아니라 3카드 아래 전폭 카드) — 참여 이력 목록+지나간 동결 순위 열람(핵심 목적). 참여 0명 복사본은 청소(step479)로 소멸 감수. 모달은 TeacherShowcaseModal로 공용화(step544 추출).
  - `575c4f0` step555(spell): 검사·채점 자기모순 차단 — koreanRules 자동 검사 결과를 채점 입력으로 주입(**ai.js 1차·재작성 배선까지 이 커밋에 포함**) + corrections↔점수 일관성 규칙(만점 금지, 감점 강제 아님). 비면 미주입 폴백(하위호환).
  - `68f17f1` step556(spell): 검사 요약 주입 가드 — 대표 예시 3건 제한·절대 표현 확장·다른 항목 번짐 금지 + 실사례('쥐죽은듯이')·공존 게이트.
  - ※ 메인의 "556 채점 호출부 배선" 지시는 **불필요 판정으로 종결** — 배선이 555에 이미 포함돼 있음을 코드로 확인(중복 작업 방지). 이후 556 번호는 spell 가드 커밋이 사용.
  - `9c5dcd0` step559(spell): 재작성 항목 상승 인용 강제 + 종합의견 복붙 방지 — 항목 점수를 올리면 rubric_reasons에 달라진 대목 따옴표 인용 강제, 인용할 변화 없으면 직전 점수 유지, 맞춤법 수정만으로는 맞춤법 외 항목 상승 금지, 종합의견 이전 총평 복붙 금지. **'근거 없는 변동 금지' 4중 축 완성(521 하락 사유→550 미수정 칭찬 금지→555 맞춤법 모순 차단→559 상승 인용).** 게이트 확장 PASS(gate-prompts 81/81). ※마감 지시문의 "spell 558=59a4c1e"는 오기재 — 이 내용의 실제 커밋은 559=`9c5dcd0`(해시가 권위).
  - `b7712a5` step560(spell): 반말 일관 글 문체역행 오교정 **코드 레벨 폐기** — countSentenceStyles로 essay 문체 다수결, 반말 압도(formal ≤1 && plain ≥3)일 때만 반말→존댓말 교정을 dropped('문체역행')로 폐기. 프롬프트 금지(step485) 후 재발 4건(7/23 대구범어초·7/24 신리초 등) 대응. 과거 isStyleChange(393→409 제거)의 문장 단독 판정 실패와 달리 섞인 글 통일 지적·'습다' 오타 교정은 보존. 게이트 83/83 PASS(신규 MERGE 4·STYLE 3).
  - `d623a14` step563(spell, 2026-08-19): NO_CORRECT_LIST 구어체 축약형(거→것·게→것이·건→것은·~거지→~것이지) 문어체 변환 금지 명시 강화 + 띄어쓰기 오류면 띄어쓰기만("필요한거지→필요한 거지"로만). 게이트 86/86 PASS(신규 5: "필요한 거지" 문구 검사). ※커밋 메시지의 "step562"는 오기재 — 같은 날 메인 `e0a3e4f`가 step562(no_students 카드 문구) 사용, 해시가 권위.
  - **⚠️정정(8/19, step564)**: 563의 '재발' 근거는 허위로 판명(claude.ai 데이터 미수신 상태에서 생성된 오류 — 당초 인용된 8/17 백석초 "필요한거지→필요한 것이지" 사례는 관리자 탭 원본 대조 결과 실존하지 않음. 실존은 7/20 여수송현초 "사먹는게→사 먹는 것이" 1건뿐). 규칙은 실존 단발 사례 기반 선제 강화로 재분류. '거→것' 유형의 실제 재발 여부는 계속 관찰.
- **★메인 세션 완료 트랙 step536~549 (2026-07-21~22, 정책·성능·생태계·안전)** — 커밋 단위 요약(전부 push 완료):
  - `458a871` step536: 학생 붙여넣기 기본 차단 + classes.allow_paste 학급 토글(마이그레이션 실행 완료). ⚠️**정책 변경: 전 학급 기본 차단.**
  - `8cf4359` step537: 관리자 학생 글 탭 초록 diff — lib/textDiff.js 공용화(교사 인라인 step474에서 추출).
  - `b30f6fd` step538: 챌린지 상위 글 즉시 응답 — AI 검토를 waitUntil로 응답 후 분리(@vercel/functions 신규 의존성) + 전국 본문 select 축소(후보 5명만 재조회).
  - `4b07590` step539: 학생 랭킹 3구간 표시(1~10등 그대로/~상위 50% 퍼센트/하위 50% 격려·성장형 — lib/rankDisplay.js, supply-ranking에 rankedPool 필드). ⚠️**정책 변경: 하위권 등수 비노출.**
  - `cd051db` step540: Vercel 함수 리전 서울(icn1) — 로그 실측 "Routed to Washington" 해소, 309ms 확인.
  - `f7f478e` step541: 공유 주제 인기 TOP 5 + ❤️ 좋아요(topic_likes 마이그레이션 실행 완료) + 원작자 익명 알림(notify_topic_copied RPC — 같은 주제 하루 1건, N명은 body).
  - `3bb668c` step543: TOP 5 사용 수 숫자 숨김(정렬 기준으로만 사용).
  - `20865f2` step544: 교사용 챌린지 전국 랭킹 진입점 + 모달(참여 수+상위 3 글, 내 순위·신고 없음).
  - `9b380fb` step545: "오늘 제출" 집계 KST 확인 — 이미 정상(step319부터 KST, PT는 AI 사용량 전용). 오인 신고 종결, todayStr 공용화·주석 명확화.
  - `e04d5f9` step546: 관리자 소개 글 패널 학생별 1행·순위 재계산(supply_showcase 구 행 잔존이 1위 다수·중복의 원인 — 표시 계층만 수정).
  - `49bb736` step548: ❤️ 토글 확대·카드 우하단 재배치 + TOP 5 하트 토글화(TopicLikeButton 공용).
  - `c316a8d` step549: 닉네임 안전장치 — 10자 입력 제한(NicknameChangeModal) + 소개 검토 프롬프트 닉네임 판정(showcaseReview.server.js — prompts.server.js 아님).
  - **검증·사건 기록(7/21~22)**: ✅아침 검증 3종 전부 실데이터 종결 — 청소(7420 복사본 소멸)·순위 동결(시상식 22명, 7/22 08:57 lazy)·🏅 당시 순위. 예약 발행 파이프라인(발행→자동 등록→🌏 알림) 실전 통과. / 사건: 예약 발행 date=생성일 버그(531 수정, 시상식 조기 동결 SQL 복구) · 장난 신고 1건(예솔 글 복구) · 조롱 닉네임 1건(호평초 6-6=배우자 반, 가정 전달로 지도, 글 거절 유지 — step549 안전장치의 계기) · "유령 제출" 신고는 오인(실제 오늘 제출)으로 종결. / 라이브: 시상식 챌린지 실참여 22명(뽀로로반+호평초 6-6), supply-adopt Android UA 다수 — 학생 모바일 사용 확인.
  - ⚠️ **번호 매핑(spell 세션 병렬 — 해시가 권위)**: 534=`8639539`(핸드오버 소품) / 542=`3c2283b`('안 아서' 교정 누수 차단) / 547=`0edec2b`(핸드오버·게이트 76케이스) / 550=`fafbd55`(재작성 관대화 교정 — 미수정 지적 칭찬·가점 금지, 상승 근거 요구, 게이트 5문구 추가) / 555=`575c4f0`(검사·채점 자기모순 차단 — 채점 전 findRuleBasedErrors 실행해 ruleErrors 주입(ai.js 배선 포함) + corrections↔점수 일관성 규칙, 만점 금지≠감점 강제) / 556=`68f17f1`(주입 요약 3건 제한·'하나도 없다' 절대 표현 금지·다른 항목 번짐 금지 + '쥐죽은듯이' 실사례·step521/550 공존 게이트 — gate-prompts 78케이스. 지시문의 555=3f4c7f1·556=8e41d02는 오기재, 이 해시들이 정본).
- **★메인 세션 완료 트랙 step523~533 (2026-07-20~21, 공급 운영·키 경계·직행 UX)** — 커밋 단위 요약:
  - `10c9e14` step523: 공급 주제 보관(published_at null)·미공개 행 편집(역파싱).
  - `05c9e4f` step524: 후보 카드 원클릭 보관(buildSupplyRow·candidateToDraft 헬퍼화).
  - `47ed321` step525: 원버튼 실뉴스 — 그라운딩 스카우트 2단계 호출(구 SDK google_search 실증), 실패 시 시기 지식 폴백, 🔎 배지.
  - `d8ab214` step526: 스카우트 429 즉시 모델 전환 + opts.models(Lite 우선).
  - `620cd8f` step527: 스카우트 실패 로그에 키 끝4·classId 진단 — 이 로그로 keyedClass 오용 발견.
  - `42ad3bb` step528: 🚨 관리자 공급 도구 3곳(원버튼·키워드·의견 요약)이 classes.find(has_api_key)로 타 교사 학급 키를 오용하던 문제 → 본인 학급 우선으로 수정.
  - `b18a143` step529: 관리자 운영 3type을 SYSTEM_GEMINI_API_KEY 우선으로 전환(미설정 시 학급 키 폴백). feedbackSummary에 admin 403 신설(기존 무검증). resolveApiKey allowMissingKey·role 반환 확장.
  - `1977e7e` step530: 발행 목록 학급별 채택·참여 현황 패널(/api/supply-status, PII 경계: 참여 수만) + 자동 등록 시 담임 🌏 종 알림(type 'message' 재사용, 일 1회 도배 방지) — 알림은 7/21 아침 실전 통과.
  - `de1d9c8` step531: 예약 발행 원본 date=공개일 수정(생성일로 저장돼 공개 첫날부터 마감 판정되던 버그. 실사례: 시상식 조기 동결 → SQL로 date 2건 정정 + supply_final_ranks 1행 삭제 복구 완료).
  - `6745591` step532: 수정 기회 요청 배너 → 최신 요청 주제 학생 목록 직행(?topic= 진입은 기존 구현 재사용).
  - `f98f177` step533: submissions syncUrl의 ?as=(엿보기) 유실 수정.
  - ⚠️ **사고 기록 — 타 교사 키 오용(중요)**: step462~464(공급 도구 신설)부터 528 전까지 관리자 공급 생성·의견 요약이 임의 교사 학급 키로 호출됨. 발견 경위: 실뉴스 429 추적 중 527 진단 로그. 피해 범위: 관리자 단독 사용·기간 약 1주·전부 무료 한도 내(과금·데이터 노출 없음). 그라운딩은 무료 키에서 거절돼 검색 소모 0. 처리: 528 응급 수정 + 529 구조 분리(SYSTEM 키). 피해 학급 특정·통지는 실피해 없음 판단으로 종결.
  - **인프라(2026-07-21)**: Gemini ai literacy 프로젝트(gen-lang-client-0006325650)에 선불 크레딧 25,000원 구매(자동 충전 OFF, 1년 만료). 새 키(끝 JH9w)를 admin 두 학급 class_secrets + Vercel SYSTEM_GEMINI_API_KEY에 등록, 구 키 삭제 완료. Gemini API는 2026-04부터 선불 결제제(후불은 Tier3+). / 관리자 계정 2개 존재 발견: 뽀로로반(7420)·5학년 1반(1936) — 정리 여부 미결(§13 백로그). / Claude Code 2.1.215 업데이트. Fable 5는 7/19 프로모션 종료로 플랜별 크레딧 정책 변경(맥스 플랜은 포함).
- **★메인 세션 완료 트랙 step468~521 (2026-07-16~20, 챌린지 시리즈 마감)** — 커밋 단위는 git log 참조(468=d8a5238 ~ 520=70a9281). 요약:
  - **루브릭 배점 합계 100 강제(468~471)**: 편집 UI 저장 차단·라벨 경고 + 채점 감지 로그 + 공급 자동 보정 + ➗ 100점 자동 맞추기 버튼(비율 유지)·primary 강조·차단 alert 후 자동 스크롤. 직전 ⓪ 긴급 건(합 110 → 105/110 채점 실사례) 해소.
  - **전국 글쓰기 챌린지 전체(477·486~518)**: ①2차 배관(학급 설정 토글·lazy 자동 등록 `supply-adopt`·교사 원클릭 카드·🌏 배지 / 공급 원본 격리·전일 미제출 청소·재공개 버튼·갈래 안내) → ②3차 랭킹·AI 공개 검토·신고(`supply-ranking` 상위3·검토 게이트 / 학생 랭킹 UI 🥇🥈🥉·원터치 신고 / 관리자 소개 글 모니터링·학급 소개 허용 토글·집계 직접 실행·제외 사유 카운트) → ③분리 재설계 A·B·C(학생 홈 별도 카드+내 순위 / 교사 결과 조회 3단 필터 / 통계·문구 분리·참여 2회 제한·🌏 배지 전수 통일·풀네임 통일) → ④순위 동결(`supply_final_ranks` 그날의 순위 확정 저장·기록 페이지 당시 순위 🏅) → ⑤법적 안전선(랭킹·소개 대상을 학부모 동의 완료 학생으로 한정 / 동의서 글 공유 조항 v2-challenge 문구 / `consent_version` 저장+버전별 조항 분기 렌더 / `profiles.showcase_opt_out` 학부모 거부 학생 소개 제외) → ⑥신고 시 관리자 종 알림(showcase_report, step518). 부속: 신기능 안내 배너+[자동 받기 켜러 가기] 버튼, '우리 반에만 공개' 문구·즉시 툴팁.
  - **KST 날짜 전역 버그(497·498)**: KST 브라우저에서 오후 3시부터 '오늘'이 내일로 넘어가던 전역 버그 수정 + `lib/kstDate.js` 헬퍼 통합(동작 무변경 리팩토링).
  - **학생 URL 새로고침 내성(513·514)**: 학생 화면 보던 주제·기록 페이지 보던 글 상세를 URL 동기화로 새로고침에도 유지.
  - **수정 기회 요청 왕복 알림(512·515·516)**: 학생 요청 버튼(`rewrite_requested_at`) → 교사 배지·요청 학생만 일괄 허용·홈 알림 → 허용 시 학생 종 알림(rewrite_allowed) → 알림 클릭 시 다시 쓰기 버튼 직행+3초 시각 강조.
  - **API 키 무효 알림(519)**: 무효 감지 → 담임 즉시 알림(api_key_invalid, 24시간 내 1회 도배 방지) + 학생에게 원인 안내.
  - **관리자 개인 쪽지(520=70a9281)**: 교사 검색해서 관리자가 먼저 쪽지 보내기.
  - **notifications type 11종 적용 완료**(notifications_type_check, Supabase 수동 갱신): 기존 7종(grammar_done·report·admin_reply·stamp·teacher_comment·briefing·message) + 신규 4종(rewrite_request·rewrite_allowed·showcase_report·api_key_invalid). ※코드 생성처 기준 rewrite_request는 아직 미사용 — 학생 요청 측은 `rewrite_requested_at` 배지·홈 파생 계산(제약에는 선등록).
  - ⚠️ **번호 충돌: spell 473·475~478·520(0c477cf=핸드오버 문서 커밋) — 해시가 유일한 권위.** 517은 커밋 없음(결번). **521 정정(step535): 결번 아님 — `d345578`(spell 세션, 재작성 점수 하락 시 종합의견 사유 명시 강제. 시간순은 525 이후 push됨).**
- `8221bb0` — **step485: 반말 글 존댓말 오교정 금지(`lib/prompts.server.js`+`scripts/gate-prompts.js`).** NO_CORRECT_LIST 끝에 단정 문구("반말체는 글쓰기에서 완전히 올바른 문체", 문체 교정은 두 문체가 실제로 섞였을 때 다수 쪽 통일만) 추가 — 5개 프롬프트 전파. 규칙 11 다수결 지시를 AI가 뚫던 재발 대응(인천송담초 7/13·14: "좋아하셔다→좋아하셨어요"·"모셔다 드렸다→모셔다드렸어요", reason "높임말을 사용하면 더 정중한 글"). 게이트 67케이스(신규 5경로 검사).
- `be998a8` — **step484: 않나 화이트리스트 조사 구조 일반화(`lib/koreanRules.js`+`scripts/gate-korean-rules.js`).** step477의 명사 열거(기억|생각)를 구조로 일반화 — '명사+조사(이/가)+않나'→'안 나'는 항상 통과(보조용언 '않'은 반드시 '-지 않나' 꼴이라 조사 뒤 불가). 단 '-지가 않나'(믿기지가)·'-치가 않나'(만만치가)는 조사 '가'여도 정당한 '않'이라 제외(fail-safe). 문화초 7/15 ×4("실감이 않나"·"상상이 않나" 옳은 교정 차단) 구제. 게이트 71케이스. ⚠️**step484 번호 중복: spell=be998a8 / 메인=f626ae4(동의 대기 배지) — 해시가 권위.** step478도 메인(3ed0fc7)이 사용.
- (step478~483·486~520 메인 세션 상세는 위 ★완료 트랙 블록 + git log 참조.)
- `b4f272d` — **step477: 안/않 가드 과차단 구제(`lib/koreanRules.js`).** isInvalidAnhToAn에 '기억/생각 않나'→'안 나' 화이트리스트 — "기억 안 나"의 '나'는 1글자 용언이라 step405 가드(2글자 요건)가 면제 못 하던 한계(서울선곡초 ×6 실사례). → step484에서 조사 구조로 일반화됨.
- `e1cb5e3` — **step476: 수정본 채점 일관성 2항(`lib/prompts.server.js`).** ①원래 있던 결함을 수정본에서 새 감점 사유로 삼기 금지(step442 지시 누락 복원) ②의견·점수 방향 모순 금지. 인천산곡초 72→58 실사례(안 고친 글이 14점 폭락).
- `91a0cbe` — **step475: 규칙 2건(`lib/koreanRules.js`).** ㄹ받침+'때' 띄어쓰기(살때→살 때. 물때·볼때기·그때·한때·제때·오만원권 오탐 가드)·숫자+만원(150만원→150만 원). 김지우 실사례.
- `261f34b` — **step474: 표현 다듬기 오교정 금지(`lib/prompts.server.js`).** NO_CORRECT_LIST에 뜻 같은 표현 교체('거→것', '있어서→있기 때문에') 금지 — 원문이 문법적으로 틀리지 않으면 불변경(허서준 실사례).
- `c7684a6` — **step473: 수정본 채점 항목 단위 유지** — 점수 상승은 실제로 고쳐진 항목에만(step456 후광 방지). (한 줄 — 상세는 §13 완료 목록.)
- (step444~446·452~472 — 쪽지 직접 선택·모델 장애 해소·admin 4종·비밀번호 강제 설정·주제 자동 공급 1차 등. spell분: 6631ccc step455 보상 규칙 / f2948c6 step456 자리 잡다 핑퐁+재인용 가드 / 9029394·3f5bd8f·6089584 step449~451 튜터 챗봇 품질·호칭·형식. 상세는 §13 완료 목록·git log.)
- `b3d2a2e` — **step448: 규칙 12 금지 목록 단일 소스화(`lib/prompts.server.js`).** NO_CORRECT_LIST 상수 추출 — CORRECTIONS_RULES(3경로)에 더해 인라인 규칙을 쓰는 regradePrompt·rewriteGradingPrompt(핑퐁의 실제 무대)에도 반영. 이후 474·485가 이 상수 위에 누적.
- `9eeea88` — **step447: 규칙 2건(`lib/koreanRules.js`).** '다같은/다같이'(다 같은. '바다같이' 조사 오탐 가드)·'편한함→편안함' 오타. 김지우 실사례.
- `efc0da0` — **step443: 오교정 금지 규칙 12 신설(`lib/prompts.server.js`).** 조사 떼기·% 띄우기·어치·가운뎃점·복합명사 핑퐁 5유형(14회 채점 실데이터). → step448에서 상수화.
- (step410~442 — 두 세션 병렬 구간(번호 중복 다수): 게이트 신설(411)·규칙 확장(425·435)·정규화(426·427)·프롬프트 게이트(431)·날짜 주입(441)·작업 B 3인자(442) 등. §13 [완료 2026-07-09~10]의 해시 매핑표가 권위.)
- `c329053` — **step409: isStyleChange 필터 최종 제거(`lib/koreanRules.js` 단일).** correction_alerts 분석상 이 필터가 옳은 문체 통일 지적("모여 있다→모여 있어요")과 맞춤법 교정("해결했습다→해결했습니다", 글자 빠짐)까지 오차단해 함수·필터체인·주석을 전부 제거(23줄 삭제). 이후 문체 판단은 프롬프트 규칙 11(step403) 단독. 유지 필터: 안않오교정·불가능형태·무의미. **필터 왕복 종결(393신설→400제거→401복원→409최종제거).**
- `5fcf782` — **step408: 알림 종 개선(병렬 세션).** 개별 x 소프트 삭제(dismissed_at) + 타입 아이콘·여백 가독성.
- `1bdfc74` — **step407: 차단 교정 발췌 맥락 확대(`pages/api/ai.js` 단일, 메인 세션 영역이나 이 세션이 커밋).** `buildEssayExcerpt` 발췌를 original 앞뒤 40→100자, 못 찾으면 앞 100→200자, 상한 300→500자로. 관리자 의심 교정 탭 차단 기록(submission_id 없음)의 맥락을 문장 2~3개 담기게. buildEssayExcerpt 외 불변. ※step407 해시 2개(병렬 브리핑 `c511e7d`와 이 커밋 `1bdfc74`).
- `c511e7d` — **step407: 브리핑 프롬프트 강화(병렬 세션).** 지난 주제 소재 배제, 범용 글쓰기 기술 안내로.
- `b3b6887` — **step406: 브리핑 알림 문구 2층 구조(병렬 세션).** 교사용 문맥 + 학생 지도 문장(weakness/student_line).
- `d8f7a6f` — **step405: 안/않 과차단 수정(`lib/koreanRules.js` 단일).** `isInvalidAnhToAn`에 조기 가드 `if (/안\s[가-힣][가-힣]/.test(correction)) return false` 추가 — 부정부사 '안'+공백+2글자 용언("안 지나"·"안 고파")은 정당 교정으로 검사(1)(2) 모두 제외(호평초 6-5 이산 학생 실사례). "안 아"(1글자 어미)는 계속 차단. **알려진 잔여 누수 "안 아서"(2글자)는 감수** — 실전에 거의 없고 correction_alerts 감시로 사후 대응. 다른 함수·필터 불변.
- `43cb273` — **step403: 문체 오교정 4원인 차단 — 규칙 11 재교체(`lib/prompts.server.js` 단일).** 의심 교정 8건 분석 4원인 차단: ①일관된 글 다수결 판정(문체 교정 금지) ②표현 다듬기 금지 ③마침표 없는 문장중간을 문장끝으로 단정 금지 ④내용 단어 교체 금지. 규칙 1~10 불변, 세 프롬프트 공유.
- `f4367b2` — **step402: 교사 아침 브리핑 종 알림(병렬 세션).** briefing AI type·홈 lazy 생성·주제당 1회 캐시. `lib/briefingPrompt.server.js`(신설)·`migrations/step402-morning-briefing.sql`·`pages/api/ai.js`·`pages/teacher/index.js`. (방학 본공사 '교사 아침 브리핑' 1차 착수)
- `1c8c857` — **step401: 문체개입 필터(isStyleChange) 복원(`lib/koreanRules.js` 단일).** step400에서 제거했으나, 이 필터가 문체 오교정을 (1)학생에 안 나가게 막고 (2)dropped에 '문체개입'으로 실어 correction_alerts 분석 재료로 남기므로 되살림. **→ step409에서 최종 제거됨(현재 없음).**
- `d86ab1e` — **step400: 문체개입 필터(isStyleChange) 제거(`lib/koreanRules.js`).** 규칙 11(step397)이 "섞였을 때만"으로 바뀌자 문장 하나만 보는 필터가 정당한 통일 지적까지 버려 제거했음. **→ step401 복원됐다가 step409 최종 제거(현재 없음).**
- `9123bd9` — **step399: 관리자 의심 교정 탭에 차단 기록 학생·맥락 표시(`pages/admin/index.js` 단일).** `blocked_user_id`→profiles 배치 조인으로 학생 정보, `blocked_essay_excerpt`를 맥락에 표시. displayStudentName(미동의=닉네임). '글 보기'는 submission_id 있을 때만.
- `1ded9e2` — **step398: C-2 차단 기록에 학생·글 맥락 저장(`pages/api/ai.js` 단일).** `logDroppedCorrections`가 요청자 user_id + 원문 발췌를 correction_alerts에 저장. ⚠️**correction_alerts에 `blocked_user_id uuid`·`blocked_essay_excerpt text` 2컬럼 Supabase 수동 추가**(마이그레이션 파일 없음).
- `11cc58b` — **step397: 문체 지적 정책 "전면 금지"→"섞였을 때만 통일"(규칙 11).** → step403에서 재교체됨(이력).
- `813d0b9` — **step396: 핸드오버 step395 기준 최신화(문서만).**
- `be59ae0` — **step395: 문체개입 오교정 억제 — CORRECTIONS_RULES 규칙 11 강화(`lib/prompts.server.js` 단일).** 규칙 11을 더 단호·구체적으로 교체(❌ 예시 + "correction의 original과 correction은 종결어미(말투)가 서로 같아야"). 상수 하나라 세 프롬프트(grading·grammarStrict·grammarOnly) 자동 반영. 규칙 1~10 불변. step393 필터(fail-safe)와 이중 차단.
- `731b701` — **step394: 오른쪽 추천 패널에도 인기순 정렬+🔥 인기 배지(다른 선생님 탭).** 병렬 세션 작업. `components/SuggestionLogPanel.js`·`pages/teacher/topics.js`.
- `f1dfd94` — **step393: 문체개입(반말→존댓말) 오교정 fail-safe 필터(`lib/koreanRules.js` 단일).** `isStyleChange` 신설 + mergeCorrectionsDetailed 필터 체인 연결(drop_reason `문체개입`). 반말 종결(-다 등) 원문을 존댓말(-습니다/-어요)로 바꾸는 교정을 확정 폐기. 어미 형태 안 바뀌면(됬다→됐다) 안 걸림, 원문이 이미 존댓말이면 제외. "안 기" fail-safe와 동일 전략.
- `94a1a53` — **step392: 핸드오버 step391 기준 최신화(문서만).**
- `da06538` — **step391: 인기 주제 모달·헤더 버튼 제거, '다른 선생님' 탭 상위 3개만 인기 배지. 최종 형태.** 한 주제를 2명 이상 가져갔을 때만(`item.isPopular = i<3 && n>=2`) 🔥 인기 배지. 정렬(인기순)·`copyCounts` 로드는 유지. (`teacher/topics.js` 단일)
- `73ffe86` — **step390: 인기 주제 배지+인기순 정렬+인기 주제 모달(주제 관리) 도입.** `topic_copy_counts` RPC 로드 + `buildSharedFlat` 헬퍼. ※**병렬 세션의 origin 재작성으로 한 번 유실됐다가 백업 커밋 `8c68a50`에서 topics.js 복원함.** (step391에서 모달·버튼은 제거됨)
- `88ee9e6` — **step389: 의존명사 '것/거' 앞 띄어쓰기 규칙(맞춤법 세션, `lib/koreanRules.js`).** ⚠️**해시 매핑 주의(revert 사고 방지): `d12cb57`=것/거 원본, `88ee9e6`=것/거 재작성본(현 origin/main 조상). 인기 주제 최종=`da06538`.**
- `8a76969` — **step388: 핸드오버·CLAUDE.md step387 기준 최신화(문서만).**
- `5665526` — **step387: 영구 삭제 반쪽 버그 수정(auth 잔존)·admin 이메일 등록·중복 안내.** 교사 영구 삭제 시 profiles만 지우고 Supabase Auth 계정이 남던 반쪽 버그 수정(`pages/api/admin-purge-teacher.js` 신설, auth.admin.deleteUser 호출). admin이 교사 이메일 등록 + 중복 이메일 안내. 변경: `admin-purge-teacher.js`(신설)·`admin/index.js`·`cron-admin-trash-cleanup.js`·`teacher-update-email.js`·`ProfileEditModal.js`.
- `9dd3a54` — **step386: 기존 교사 계정 복구 3종.** ①이메일 등록(ProfileEditModal) ②아이디 찾기(teacher/login) ③재설정 쌍 검증(username↔email 짝 맞을 때만 재설정 메일). 변경: `ProfileEditModal.js`·`request-password-reset.js`(신설)·`teacher-update-email.js`(신설)·`reset-password.js`·`teacher/index.js`·`teacher/login.js`.
- `e3d8cf7` — **step385: 주제 수정 목록 진입 + 제출물 있는 주제 제목/루브릭 잠금**(`teacher/topics.js` 단일). 제출물 존재 시 제목·루브릭 편집 잠금(채점 일관성 보호). ※해시 주의: step384=f1a7a71, step385=e3d8cf7 (이전 핸드오버에서 뒤바꿔 기록했던 것 정정).
- `f1a7a71` — **step384: 가입 이메일 검증 우회 수정(앵커드 검증기)·도메인 선택 UI·서버 방어선.** `lib/email.js` 앵커드 정규식 + `teacher-username-check.js` 서버 검증 + `teacher/login.js` 도메인 선택 UI.
- `73616cd` — **step383: 교사 가입 폼 제출 불가 수정(DOM 실제값 검증)·비밀번호 확인·필드별 실시간 안내**(`teacher/login.js` 단일).
- `fe067b4` — **step382: 사전 신청 2차 — 가격 제거 + 2버튼 응답(관심 있어요/아직 잘 모르겠어요) + 관리자 명단.** `preorders.response` 컬럼('interested'/'not_sure') 추가. 변경: `migrations/step382-preorders-response.sql`·`admin/index.js`·`teacher/index.js`.
- `86e7352` — **step380: 파운딩 멤버 사전 신청(preorders 테이블·교사 카드·관리자 카운트).** 결제 아님, 관심 등록만. `migrations/step380-preorders.sql`·`admin/index.js`·`teacher/index.js`.
- `006afa4` — **step381: 교사 비밀번호 이메일 재설정(신규 가입 실이메일 전환·재설정 페이지).** `reset-password.js`(신설)·`teacher-login-fallback.js`(신설)·`teacher-username-check.js`(신설)·`teacher/login.js`.
- (step379는 결번. step378은 두 커밋 `3fb84b2`·`bf4af8b`.)
- **⚠️ step308~378 상세는 이 문서에 개별 나열하지 않는다. `git log` 참조.** 그 구간의 큰 흐름은 아래 §12·§13에 주제별로 정리. 주요 완료 트랙:
  - **맞춤법 파이프라인** (§7·§13): A 서버 이전(step350) · C 오교정 자동 감시(step359~362) · 안/않 차단망(step327·373·375·378).
  - **알림 센터** 1차(step348, 교사·관리자) · 2차(step358, 학생 도장·코멘트).
  - **성장 그래프** 3단 재설계 + 학년 맥락 보정(step342~346).
  - **학생 화면** 재설계(step363~377): 피드백 결과 재배치·채점 완료 스크롤·다시쓰기 체크리스트·맞춤법 퀴즈 1차(step361).

## 2. lib/koreanRules.js — 함수 역할 + 줄 위치 (step485 기준 재확인)
| 함수 | 줄 | 역할(1줄) |
|---|---|---|
| `findRuleBasedErrors(text)` | `:10` | 정규식으로 AI가 놓친 맞춤법/띄어쓰기 보강 생성(문장부호 뒤 띄어쓰기, 할수있다, 안/않, 되/돼, ㄹ께요, 번째, 입니다/습니다, 조사 '의', 되다/시키다/하다 접미사, 였다·이였다, 의존명사 는건(step425), 사리지다(step425), 다같은·편한함(step447), ㄹ받침+'때'·숫자+만원(step475), COMMON_TYPOS 등). |
| `isAndaVerbCorrection(o,c)` | `:514` | '안다' 활용형(안아·안고·안으며) 화이트리스트 — 안/않 차단망 과차단 방지(step378). |
| `isInvalidAnhToAn(o,c)` | `:535` | "맞는 '않'을 '안'으로 바꾸는" 오교정 판정(내부 가드). step405 조기 가드: '안'+공백+2글자 용언("안 지나")은 정당 교정으로 통과. **step477·484 화이트리스트**: '기억/생각+않나'와 '명사+조사(이/가)+않나'→'안 나'는 통과(조사 뒤 '않나'는 보조용언 불가). 단 '-지가/-치가 않나'(믿기지가·만만치가)는 정당한 '않'이라 제외. |
| `isImpossibleCorrection(c)` | `:598` | 불가능 형태 교정 fail-safe 필터('안 '+어미 등, step327). |
| `findOriginalRange(essay, original)` | `:612` | original을 본문에서 찾되 공백 무시 매칭→실제 구간 인덱스 환산. `{start,end,exact,ambiguous}` 또는 `null`. |
| `snapOriginalToEssay(c, essay)` | `:645` | AI correction의 original을 공백무시로 **유일하게** 찾힐 때만 본문 실제 문자열로 스냅. |
| `mergeCorrectionsDetailed(aiCorr, essay)` | `:660` | **본체(step360 신설).** 병합 + **폐기된 항목까지 `{corrections, dropped}`로 반환**. dropped는 correction_alerts 기록(작업 C-2, step362)에 쓰임. drop_reason: 안않오교정·불가능형태(문체개입은 step409에서 필터 제거로 사라짐). |
| `mergeCorrections(aiCorr, essay)` | `:731` | 얇은 래퍼 — `mergeCorrectionsDetailed(...).corrections`만 반환(동작 불변). |

- **무의미 교정 필터(step273)** + **불가능형태 필터(step327)**가 mergeCorrectionsDetailed 안에 통합. (문체개입 필터 isStyleChange는 step393 신설→409 최종 제거되어 없음. `dropAnhFalsePositives`도 step430에서 죽은 코드로 제거되어 없음. **step560에서 `countSentenceStyles`(순수 함수) 신설 — essay 문체 다수결로 반말 압도 글의 반말→존댓말 교정을 dropped('문체역행') 폐기. isStyleChange의 문장 단독 판정과 다른 방식이라 재신설 지양 경고와 충돌 안 함.**)
- **회귀 게이트 현황**: `scripts/gate-korean-rules.js` **83케이스**(step542 +5, step560 +7) / `scripts/gate-prompts.js` **81케이스**(step556까지 78, step559 +3) → step563 86케이스. **8/19~21 spell 커밋(563·569·575~577)으로 양쪽 케이스 수 추가 증가 — 정확한 최신 수는 각 스크립트 실행 출력이 권위.** CLAUDE.md 절차 유지 중 — `lib/koreanRules.js` 수정 시 gate-korean-rules, `lib/prompts.server.js` 수정 시 gate-prompts를 커밋 전 전체 PASS 필수(규칙을 의도적으로 바꾸면 기대값도 같은 커밋에서 갱신).

## 3. mergeCorrections 실행 위치 — ★서버로 이전됨(step350)
- **병합은 서버에서 1회만 수행**: `pages/api/ai.js:278` `mergeCorrectionsDetailed(...)` (import `:18`). corrections 생성 type(grading·rewriteGrading·regrade·grammarOnly·grammarStrict) 응답 반환 직전.
- **클라이언트 호출 6곳 제거됨**(student/index.js·grammar-backfill·submissions.js 등). 이제 클라는 서버가 병합한 결과를 그대로 받음.
- **`lib/regrade.js`**: 더 이상 mergeCorrections 호출 안 함. `:125` `corrections: Array.isArray(result.corrections) ? result.corrections : []` — 서버에서 이미 병합된 값 그대로 저장(`:7` 주석에 명시). 재평가도 서버 경유(ai.js)라 규칙 일관.
- 멱등성 검증 완료(두 번 돌려도 동일) → 배포 순간 옛 클라 겹침 안전.

## 4. lib/notices.js — 상수 2개 (step274)
```js
export const GRAMMAR_NOTICE_STUDENT =
  '✏️ 맞춤법 표시는 AI가 도와주는 거예요. 가끔 놓치거나 잘못 짚을 수 있으니 참고만 하고, 헷갈리면 선생님께 물어봐요.'

export const GRAMMAR_NOTICE_TEACHER =
  '맞춤법·띄어쓰기 표시는 AI가 도와드린 거예요. 완벽하진 않아 가끔 놓치기도 하니, 마지막엔 선생님께서 한 번 봐주시면 좋아요. 결과가 아쉬우면 아래에서 다시 검사할 수 있어요.'
```

## 5. migrations — 최신 파일(스텝번호 기준)
| 파일 | 한 줄 설명 |
|---|---|
| `step635-report-resolved-at.sql` | 학생 피드백 신고 해결 시각 `submissions.report_resolved_at`(선택 적용, 멱등). 코드는 이 컬럼 update를 별도 호출로 시도하고 실패를 무시 → **미적용이어도 정상, 관리자 "🚨 학생 신고" 목록에 해결 시각만 비표시.** 체크리스트 ⑤. |
| `step625-peer-share-views.sql` | 글 모음 열람 계측 `peer_share_views`(class_id·topic_id·view_date·created_at, FK 없음 — 주제·학급 삭제 후에도 집계 보존) + RLS(select admin만 `psv_select_admin`, 쓰기 정책 없음=service role). **10/15 적용 완료.** |
| `step619-peer-share.sql` | 우리 반 글 모음 — `classes.peer_share_enabled`·`peer_share_show_score`(기본 false) + `peer_share_overrides`(topic_id·submission_id·action add\|exclude·teacher_id, unique) + RLS 정책 없음(서버 전용, supply_showcase 관행). **10/12 적용 완료.** |
| `step606-safety-blocked-nullable.sql` | AI 안전 필터 차단 글을 점수 없이 저장하기 위해 `submissions` 점수·피드백 컬럼 DROP NOT NULL(멱등). **10/6 적용 완료.** 차단 표식 = total_score null + graded_with_model 'safety_blocked'(기존 컬럼만). |
| `step600-submissions-strict-status.sql` | 첫 채점 이중 호출 상태 `submissions.strict_status`(null/done/pending/skipped, check) + `strict_at` + pending 부분 인덱스. **10/2 적용 완료.** 서버가 컬럼 존재를 확인한 뒤에만 기능을 켠다(미적용이면 종전 채점 그대로). |
| `step402-morning-briefing.sql` | 교사 아침 브리핑 저장(step402, 병렬 세션 신설). |
| `step382-preorders-response.sql` (+`-rollback`) | 사전 신청 응답 구분 `response text`('interested'/'not_sure', default interested). RLS 불변. |
| `step380-preorders.sql` (+`-rollback`) | 파운딩 멤버 사전 신청 `preorders`(teacher_id unique·created_at) + RLS(po_select 본인/admin, po_insert 본인 teacher). update/delete 정책 없음=차단. |
| `step272-topic-copies.sql` | 공유 주제 가져오기 출처 기록(topic_copies + RLS + topic_copy_counts() RPC). |
- **⚠️ DB 객체는 Supabase SQL Editor에서 수동 실행**(자동 적용 아님). 대부분 `IF NOT EXISTS`로 멱등.
- **마이그레이션 파일 없이 Supabase 수동 적용된 것**: 알림 센터(`notifications` 테이블·RLS·`create_notification` RPC, step348) / 오교정 감시(`correction_alerts` 테이블·pg_cron 일일 스캔, step359~362, submission_id nullable; **step398에서 `blocked_user_id uuid`·`blocked_essay_excerpt text` 2컬럼 수동 추가**) / 담임 확인 도장(`teacher_stamp`, step323) / 관리자 통계 RPC(`admin_class_stats`, step333) / **C-1 일일 스캔 함수 `scan_correction_alerts`(pg_cron 0 19 * * *) — step624가 `_sql/step624-scan-correction-alerts-style-unify.sql`로 교체본 제공(수동, 적용 여부 다음 세션 확인)**. → 스키마는 코드 커밋이 아니라 각 step 커밋 메시지 + 실제 Supabase에 존재.

## 6. topic_copies (step272, step326 원저자 로그 연결)
- **컬럼**: `id` · `source_log_id`(→topic_suggestion_logs) · `source_index`(int) · `copied_by_teacher_id`(→profiles) · `copied_topic_id`(→topics, nullable) · `copied_at`. **UNIQUE(source_log_id, source_index, copied_by_teacher_id)**.
- **RLS**: `tc_insert_own`(본인) · `tc_select_own_or_admin`(본인+admin). **집계 RPC**: `topic_copy_counts()`(SECURITY DEFINER, `(source_log_id, source_index)`별 `COUNT(DISTINCT copied_by_teacher_id)`).
- **INSERT**: `pages/teacher/topics.js` 신규 topic 등록 성공 블록. step326에서 `resolve_origin_log` RPC로 **원저자 로그** 기준 기록(실패 시 직전 logId 폴백).
- ⚠️ **"공유 가져오기 버튼"으로 온 것만 잡힘**(직접 눈으로 보고 입력한 복사는 미기록). admin 조회 뷰=step307 "🔗 주제 공유 추적" 탭.

## 7. grammar 모델 체인 / grammarStrict
- 정의: `lib/gemini.js` `grammar` 체인(채점 메인과 다른 모델 우선).
- 라우팅: `pages/api/ai.js` `grammarOnly` → `taskType 'grammar'`.
- **grammarStrict**(step299 신설): 정식 채점과 동일 품질(taskType 'grading'·temp 0·같은 모델). CORRECTIONS_RULES 단일 소스에서 프롬프트 추출.
- **현재 사용처**: 전체일괄(`runGrammarBatch`·grammar-backfill)은 grammarOnly, 단일 재검사(recheckGrammarOne)는 grammarStrict. step331에서 grammarOnly도 CORRECTIONS_RULES로 통일.
- **★첫 채점 이중 호출(step600·601, 2026-10-02 SQL 적용)**: 첫 글 채점(ai.js type grading) 앞에 **전용 검사를 선행**해 결과를 gradingPrompt의 ruleErrors(자동 맞춤법 검사 요약 블록)에 주입하고, 채점 후 corrections에 합친다(original 기준 dedup, 전용 검사 우선). 공용 모듈 `lib/strictCheck.server.js`(서버 전용 — 클라 import 금지). 조건: grammarStrictPrompt + grammarOnly 스키마 + **모델 3.1-flash-lite 고정·재시도 0·타임아웃 8초**(수동 재검사의 체인 폴백과 다름). **교사 60초 가드**: 교사 학급들의 최근 60초 저장 submissions N≤5일 때만 실행(저장 기준이라 ~15초 지연 근사). N>5·429·타임아웃 → `strict_status='pending'`(현행 규칙 주입만), 일반 실패 → 'skipped'+error_logs(page 'api/strict'). **보완 큐**: Hobby 플랜(크론 2개·일 1회)이라 2분 크론 대신 ①학생 결과 화면 배지 폴링(`/api/strict-backfill`, 10초 뒤 첫 호출·30초 간격·최대 10분, 폴링이 보완 실행을 겸함) ②일일 크론 `cron-trash-cleanup`의 sweepPending(pending 10분+·교사당 4·총 30·50초 예산). 24시간 넘은 pending은 skipped 종결. **수정본·재평가 경로는 미적용(의도된 비대칭 — 계약 2.0 신규 무감점으로 학생 불이익 없음).** 근거: step597/599 실험(15편) 전용 검사 +23%, 편당 실제 오류 +2.2건, 오교정 1/6. 3.5-flash-lite는 오교정 7건으로 탈락. 비용: 첫 글 1편=호출 2회 → 교사 풀 500 RPD에서 일 250편 상한. ⚠️ `lib/apiThrottle.js` 인스턴스 전역 12 RPM 제한은 미수정(호출 2배로 "분당 호출 한도 보호" 대기 증가 가능 — 관찰). **실험 결과 상세(597/599, 15편, 10/8 정리)**: 통합 94 / strict 3.1 116(+23%) / 진짜 신규 33건(편당 2.2) / 다듬기 오교정 통합 6 vs strict 1. 3.5-flash-lite는 2회 실험에서 내용 변경 교정 재현(4건)+매회 다른 오교정(5건)으로 탈락, 3.1 유지. **운영 수치(10/8)**: 10/2 이후 첫 글 done 97%·pending 3%. 모델 3.1-flash-lite 무료 15 RPM/500 RPD, 교사 키 운영(**시스템 키 비용 전가 금지 — 무료 운영 원칙**).
- **CORRECTIONS_RULES 규칙 11(현재 step403판):** 문체 오교정 4원인 차단 — ①일관된 글은 문장 끝맺음 다수결로 판정해 문체 교정 금지 ②표현 다듬기(있어서→있기 때문에 등) 금지 ③마침표 없는 문장중간을 문장끝으로 단정 금지 ④내용 단어 교체(사건 해결이다→사건들입니다) 금지. **변천: step395 강화 → step397 "섞였을 때만 통일" → step403 4원인 차단.** 상수 단일 소스라 세 프롬프트 자동 반영. **문체 판단은 이제 이 규칙 11(프롬프트, 예방)이 단독 전담.** `koreanRules`의 fail-safe 필터 `isStyleChange`는 step409에서 최종 제거됨(옳은 통일 지적·맞춤법까지 오차단한 데이터 확인). 틀린 문체 교정은 여전히 프롬프트에서 예방하고, cron 감시(correction_alerts)로 다른 유형 오교정을 계속 수집. **(최신 상태 보정: step560에서 코드 레벨 차단이 essay 다수결형으로 재도입됐고, step609(`a9c2a8e`)에서 '~입이다' 오타+'입니다' 교정은 폐기 대신 '이다'형 치환 통과 — §1 변천 요약 참조.)**
- **NO_CORRECT_LIST(규칙 12, 오교정 금지 목록 — step443 신설→448 상수화, `lib/prompts.server.js:27`):** 단일 소스가 **5개 프롬프트에 전파** — CORRECTIONS_RULES 경유 3경로(gradingPrompt·grammarStrictPrompt·grammarOnlyPrompt) + 인라인 2경로(regradePrompt·rewriteGradingPrompt, 핑퐁의 실제 무대). 현재 항목 8개: 조사 떼기 / 숫자·% 띄우기 / '-어치·-짜리' 떼기 / 가운뎃점 변경 / 복합명사 핑퐁(제주지역) / '자리 잡다' 핑퐁+반대 재교정 금지(456) / 표현 다듬기 '거→것'(474) / **반말 글 존댓말 교정 금지(485 — "반말체는 완전히 올바른 문체" 단정, 규칙 11을 뚫는 재발 대응)**. 항목 추가 시 gate-prompts.js의 KEY_PHRASES(3경로)+R12_PHRASES(인라인 2경로) 양쪽에 검사 문구도 추가할 것.
- **★rewriteGradingPrompt 현재 체제 = 계약 2.0(`lib/prompts.server.js:293`, spell step596 + main step595 배관 + step597 스키마 설명):** 8인자 구조화 이월 — prevScore·prevCorrections·prevFeedback(step442) + prevImprove·prevImproveExamples(591·593) + **prevEssay(직전 본문 2000자 상한)·prevScores(직전 항목 점수)·changeFacts(서버 계산: 글자 수 N→M(±k%)·추가된 문장·삭제된 문장 각 ≤5개)(595·596)**. 2.0에서 바뀐 것: '첫 글'→'직전 글'(학생 대면 '지난 글'), 항목 점수 출발점=직전 항목 점수, 반영 판정 근거=추가된 문장 인용, 추가·삭제 0+글자 수 동일이면 동일 점수+'지난 글과 같아요', 신규 무감점은 기계적 오류(맞춤법·띄어쓰기·문장부호)만(내용 훼손 추가는 인용 시 감점 허용), **하락 허용 4종 열거 폐기 → 하락 근거 규칙(추가/삭제 문장 그대로 인용 필수·변경 사실과 모순되는 사유 금지·인용할 문장 없으면 하락 불가, 4종은 예시로 강등)**, score_drop_reason=인용 포함 한 문장(없으면 빈 문자열 "" — null 아님, 597)·overall 첫 문장=그 사유. 각 블록은 null·형식 불일치면 그 블록만 생략(기존 폴백 유지). 교훈: **모델에게 판단을 시키려면 재료(본문·사실)를 줘야 한다** — 4종 열거만 주면 거짓 사유를 지어낸다(9/16 6975 "대화의 양이 줄었다"). 아래는 1.0(591) 이력 — 정책은 "엄격화"→**"조언 이행 계약"**: ①첫 글 점수=기준선(같은 잣대·같은 엄격도) ②첫 글 조언을 항목별 반영/부분/미반영 판정, 반영분은 반드시 상승·미반영은 유지(559 인용 강제 → 반영 확인 의무로 대체) ③첫 글에서 지적하지 않은 신규 오류는 무감점('다음엔' 안내만; 555·556 주입은 자기모순 방지 전용) ④하락은 4종(분량 급감·주제 이탈·복붙·내용 삭제)만 허용 + score_drop_reason 필수 + overall 첫 문장=사유(칭찬 시작 금지) ⑤만점 억제는 첫 글 채점(gradingPrompt 원칙 11)으로 이전. 이전 일관성 규칙(442·455·456·473·476)은 이 계약 아래로 재편. 하락 사유 그릇은 `SCHEMAS.rewriteFeedback.score_drop_reason`(step588, 설명은 591에서 'scores의 합' 기준). 상한: 지적 20개+'외 N건', 총평 500자. **★608·610 보강(10/8, 송림초 82→99 실사례)**: 규칙 11에 **(타) 항목 점수 변경=그 항목의 변경 문장 인용 필수·전 항목 일괄 ±1 금지 / (파) [변경 사실]이 '표기만 변경'이면 맞춤법·문법 항목만 조정·나머지 동결**(해당 항목 없으면 전부 동결). changeFacts는 이제 `lib/changeFacts.js`(main 608 fb7dc11): 글자 수가 공백·문장부호 제외, 문장 비교는 포함 판정, `notationOnly`(정규화 동일 또는 편집거리 ≤ max(3, 1%)·최대 6)·`addedCount`·`removedCount` 포함. 프롬프트 판정 순서(spell 610 7096fdf): notationOnly===true → '표기만 변경' 줄(변경 없음보다 우선) / false + 추가 0·삭제 0·글자 수 동일 → '변경 없음' / 필드 부재 → added/removed 자체 판정 폴백. 추가·삭제 줄은 "추가된 문장 N개(수정본에만 있음, 앞 5개만 표시):" 실제 개수.

## 8~9. 재평가 배너 / 학생 안내 (변경 없음, git log step273·274 참조)
- 교사 `submissions.js`: 맞춤법 배지 뒤 amber 배너 + "🔄 다시 평가하기"(regradeOne). 학생: `GRAMMAR_NOTICE_STUDENT`.

## 10. 제품 존재이유
- 아침 주제글쓰기 검사에 교사가 **50분~1시간** 소요 → 피드백 위축·형식화. 이를 막아 **'내실 있는 피드백 + 교사 편의'** 둘 다 확보하는 것이 뿌리. 수익화(교사 B2B)는 그 위에 얹은 비즈니스 모델.

## 11. 확정 사실
- **폴백 채점은 거의 일어나지 않음**(무료 한도 충분). 채점 누락·점수 변동은 폴백이 아니라 **AI 자체의 변동성**.
- 그 변동성은 `koreanRules` 규칙으로 **'모양이 일정한 패턴'만** 보강 가능. **임의 띄어쓰기(의미 기반)는 규칙 불가** — AI 담당.
- **A2(topic_copies 인기 배지)**: 2026-07-01 데이터 기준 원본 주제 11개가 각 1번씩만 복사(인기 주제 0개)라 대기였음 → 아래 §13에서 재점화(§다음 작업).

## 12. 확정된 설계 결정 (2026-07-06 세션)
1. **한 이메일 = 한 계정 유지.** 여러 아이디를 한 이메일에 허용하자는 안은 **기각**. 이유: 미래 소셜 로그인(구글·카카오·네이버)과 정합. 교사 인증 정비(step381·383~387)는 이 원칙 위에서 설계됨.
2. **인디스쿨 홍보글 보류.** 개학 직전 2탄으로 재검토. 1번(경험담형) 초안은 보관.
3. **사전 신청 가격은 방학 중 확정**해서 관심 등록자에게 첫 공개. 그래서 step382에서 카드의 가격 표기를 제거하고 2버튼(관심 있어요/아직 잘 모르겠어요)으로 전환.
4. **재설정 메일 실왕복 6단계 실물 검증 완료**(step386 계정 복구 흐름). 교사 인증 정비는 시연으로 확인됨.

## 13. 백로그 (다음 할 일 — 항상 여기만 보면 됨)
> ⚠️ 매 작업 세션 종료 시 이 §13을 갱신할 것(끝낸 항목 '종료'로 이동, 새 할 일 추가).

**[★11/11 판독·시험 학생·671 실검증·전 학급 적용 — 2026-11-11]**
- **아침 판독(08:34~10:28, 읽기 전용)**: 제출 168편(첫 글 70, 수정본 98), 7개 반(6648 89편, 1361 30편, 7420 20편 등). 구글 혼잡이 없던 날이다.
  - 시도 기록 169건 전부 연결. 대기 p50 6.4초, p95 21.9초, 최대 105.2초. 15초 넘음 17, 1분 넘음 2, 10분 넘음 0. 결과 못 받은 시도 0, 재누름 최대 2회(1건).
  - 구간(한 번에 끝난 167건): 쓰로틀 대기 0. 맞춤법 검사(첫 글만) p50 1.6 / p95 8.1 / 최대 30.3초. 채점 p50 4.6 / p95 11.8 / 최대 104.6초. 그 밖 p50 0.5 / p95 5.1 / 최대 25.9초. 15초 넘은 16건의 가장 긴 구간은 채점 9, 그 밖 5, 맞춤법 2.
  - 15초 계열 시간 초과 0. 채점 오류 1건(수정본, 27초 시간 초과, 6648 09:14). 503·429 없음. 오류 뒤 재누름 1/168.
  - 해석: 665(끊기 한정)는 정상 동작. 667(혼잡 재시도·문구)과 671(보류 전환)은 혼잡이 없어 자연 발생으로는 검증되지 않았다. 7420의 20편은 전부 정상 채점(p50 5.1초).
- **조사 A·B·C 결론(읽기 전용)**
  - A. 수정본의 "서버 안 8~12초"는 계산 시간이 아니다. 변화 사실 계산 최대 5.9ms, 규칙 검사 1.6ms, 병합 1.4ms(수정본 98편). 08:53:28(서로 다른 두 반)과 09:21:28~29(6648, 4건)에 여러 요청이 같은 순간에 멈췄고, 서버 밖 시간도 6~17초였다. 구글 호출 전 DB 조회(`fetchPrevGrading`·`getClassRow`) 단계로 보인다. 평소 조회는 50~130ms. 새 인스턴스 시작 지연인지 Supabase 멈춤인지는 Vercel 로그가 있어야 가린다.
  - B. 맞춤법 검사 24.7초·30.3초도 같은 멈춤 순간에 시작했다. `runStrictCheck` 자체는 상한(약 12초)이 있고, 그 앞의 `countRecentGradings`·`ensureStrictColumn` 조회에는 상한이 없다.
  - C. 105.2초(6648 첫 글 09:17)는 경로 congestion, 보조 모델 채점, 채점 구간 104.6초. 메인과 보조에 각각 얼마가 걸렸는지는 기록에 없다. 거절 신호가 없으면 한 번의 호출이 60초까지 기다린다.
  - **★Supabase는 무료 요금제다.** A·B의 "같은 순간 멈춤"이 무료 요금제의 자원 한도(연결 수·CPU·일시 지연)와 관련 있는지 확인이 필요하다. Supabase 대시보드 Reports(Database CPU·연결 수)에서 11/11 08:53, 09:21 시각을 대조할 것.
  - 미구현 제안: ① 구간 계측에 DB 조회 시간·전환 이유·모델별 시간 칸 추가(`pages/api/ai.js`·`lib/gemini.js`) ② 맞춤법 검사 앞 건수 조회에 2초 상한(`lib/strictCheck.server.js`, 맞춤법 검사 흐름이라 spell 세션 상의).
- **시험 반 6975 사실**: "구릉초 5학년 2반", 기존 학생 25명(grc5101~grc5125)·6월 글 5편·학급 열쇠 있음. 담임 id에는 프로필도 인증 계정도 없다. 그래서 교사 화면 확인(671 실검증 ③ "⏳ 채점 대기" 배지)은 6975로는 볼 수 없고, 담임 알림은 받을 사람이 없다. 시험 학생은 실명이 없어 전국 챌린지 순위에 들지 않는다.
- **671 실검증 통과(11/11 15:43~15:45, 시험 학생 1, 6975, 사용자 직접 확인)**: 첫 글에 `#보류시험` → pending / busy503 / 점수 null / grading_path deferred → 20~50초 뒤 done / 60점 / tries 1. 화면 전환과 종 알림 확인. 수정본도 "수정본 제출 완료! AI가 바빠서 점수는 조금 뒤에 나와요" → done / 75점 / tries 1. 관리자 창 로그인은 유지됐다. 못 본 항목: ③ 교사 배지(담임 계정 없음), 실제 구글 혼잡에서의 동작(강제 실패는 구글을 부르지 않는다).
- **진입 튕김(673의 세션 저장 변경 영향)**: 11:13 배포 뒤 15:30까지 1건(11:48 /student, no_session). 지난 7일 같은 시간대 0·2·0·0·0·3·6건. 영향 흔적 없음. 11/12 오전 수업 뒤 한 번 더 보면 닫을 수 있다.
- **전 학급 적용(675) 뒤 볼 것**: ① 혼잡이 온 날 `select grade_status, grade_reason, count(*) from submissions where created_at >= '날짜' group by 1,2;` ② pending으로 오래 남는 글(`grade_status='pending'` + 15분 넘음). 학생이 화면을 닫으면 다시 열 때까지 채점되지 않는다. 새벽 안전망이 이 구멍을 메운다 ③ 교사 재평가가 메인만 쓰게 된 것의 영향(혼잡 중 재평가 실패).
- **점수 없는 행이 섞이는 곳 재확인(675, 669 기준 그대로 유효)**: 전국 챌린지 순위·소개 글은 `total_score` null 제외(`lib/showcaseRanking.server.js`), 순위 확정은 48시간 안 된 대기 글이 있으면 미룸, 학급 랭킹(학생·교사)·생기부·글 모음(`lib/peerShareSelect.js`)은 null 제외, 도움 필요 학생 판정은 null 제외, 엑셀은 "채점 대기" 표기. 학년 평균 `grade_avg_stats` RPC는 정의가 저장소에 없어 코드로는 확인하지 못했다(669 때 "null은 빼고 0은 넣는다"고 기록됨. pending 행은 null이라 빠진다).

**[★663 판정·11/10 사고·근본 원인 분석 — 2026-11-10 (읽기 전용 판독 3회 + 수리 665~669)]**
- **663 판정 = 실패·회귀.** 기록된 1분 넘음은 22/865(2.5%) → 3/567(0.5%)로 줄었지만, 느린 글을 15초에 끊어 오류로 바꿨을 뿐이다. 오류 뒤 다시 누른 글(error_then_retry) 3.2% → 11.8%, 채점 서버 오류 편당 0.25 → 0.41, 채점 타임아웃 188건이 전부 15초 계열. error_then_retry 글의 실제 대기(첫 오류 15초 전~성공, 61편 추정)는 보통 80초·1분 넘음 33편, 오류를 본 학생·날 70쌍 중 15쌍은 그날 제출 없음. 원인: 11/4 지시 "15초 상한은 503/429를 받은 뒤에만"이 a5e43b0에 안 들어감 → 665에서 수리.
- **교훈(★): 측정은 결과를 받은 글만 본다.** grading_ms는 성공한 마지막 시도만 재서, 실패·포기가 늘수록 숫자는 좋아 보였다. 처방 효과를 볼 때는 "결과 못 받은 시도"(grading_attempts, 666)와 오류 건수를 같이 본다.
- **11/10 신양초 6-3 사고(13:36~14:16, 학급 bb93dd15, 학생 23명)**: 구글 메인 모델 503이 40분 넘게 이어짐(다른 반 778e19d3·8d03dbdd도 13:22~13:39 같은 증상 → 열쇠가 아니라 구글 쪽). 이 반은 13:50에 보조 모델 일일 한도(20회)까지 소진 → 메인만 남아 503 두 번이면 약 3초 만에 오류 → 학생 연타 → 14:00부터 메인 분당 429 25건. 채점 성공 2 / 서버 오류 153 / 오류 본 학생 12명 중 **10명 미제출**(한 학생 49번 누름). 학생이 본 문구는 버튼 "구글 AI가 지금 바빠요"(15초 지나면 무조건) + 오류 모달 "계속 안 되면 선생님께 말씀드려요"의 조합. 처방: 667(포기 완화·문구 조건·재누름 30초), 669·671·672(글 먼저 제출).
- **근본 원인 분석("느림은 AI를 2번 부르게 된 뒤부터인가") 결론: 평소 15~60초 꼬리는 2번 호출 때문이 아니다.** 혼잡·한도 오류 0건인 5일(10/29·30·31, 11/2, 11/6, 528편)의 15초 넘는 비율이 첫 글 맞춤법 먼저 10.8% / 첫 글 채점만 13.3% / **수정본(호출 1번) 9.6%**로 같다(65편 중 30편이 수정본). 2번 호출의 비용은 첫 글 보통 시간 약 3초(8.9 vs 5.5초, 같은 반·같은 날 6쌍 모두)와, 맞춤법 검사가 실패한 것으로 보이는 9%(46/507, 추정)의 보통 13.8초. 글 길이·동시 제출로도 설명 안 됨 → 꼬리 정체는 판정 불가 → 668 구간 계측으로 가른다.
- **호출 지도(코드 확인)**: 첫 글 평상시 3번(맞춤법 전용 검사 → 채점 → 예시, 전부 메인 우선. **전용 검사는 메인 고정** `lib/strictCheck.server.js:19·89`, 8초 상한·재시도 없음, 채점과 직렬) / 피크(같은 반 60초 안 3번째 요청부터)는 채점 1번만 / 수정본 2번(채점 → 예시) / **챗봇은 보조 → 메인**(`ai.js` chainName simple) / 퀴즈 0번 / 교사 주제 추천류는 보조 → 메인. 모두 같은 학급 열쇠의 분당 14회 쓰로틀을 함께 씀.
- **정정**: 11/10 오전 보고의 "맞춤법 전용 검사가 보조 모델을 1순위로 쓴다"는 틀렸다. 보조 20회를 태운 것은 채점의 혼잡·시간 초과 전환이다(소진 직전 보조까지 가서 시간 초과로 버려진 요청이 반마다 8~18건). **보조 모델은 채점 구제 수단으로 거의 작동하지 않는다**: 11/4~11/10 보조 채점 성공 15편(보통 35.2초) 대 보조까지 가서 시간 초과 134건, 성공률 10%. → **사용자 결정: 671에서 채점은 메인만(보조 전환 제거).**
- **그 밖의 숫자**: 메인 하루 500회에 닿은 반 없음(최대 11/5 778e19d3 추정 258회, 주 소비는 수정본 하루 66~86편), 메인 일일 한도 429는 0건. 11/4~11/10 채점 실패 445건(성공 880편) = 503 157·시간 초과 240·분당 한도 31·보조 일일 한도 17. step600(10/1) 전후 비교는 오류 로그가 10/12부터라 판정 불가, 느림 제보는 9/1~10/11 17건 중 0건 → 10/12 이후 38건 중 17건(첫 언급 10/15 주 = 송림초 "3분", 당시 원인은 AI 3번 + 전역 12 RPM, 627·628에서 수리).
- **처방 후보(미결)**: (a) 맞춤법 검사를 항상 뒤로 미루기 — 첫 글 보통 약 3초 단축, 꼬리는 그대로, 검사 결과를 채점 프롬프트에 넣는 장치(step555·600)가 빠짐 → **spell 세션 상의 필요**. (c) 1차는 규칙 기반만 — (a)와 같은 효과·같은 상의. 둘 다 구간 계측 이틀치를 본 뒤 결정.
- **채점 보류(C안) 확정 사항**: 접속 시 채점 + 새벽 안전망 / 전환은 자동(오류 모달 없이 "글은 잘 냈어요. AI가 바빠서 점수는 조금 뒤에 나와요") / 보류 글은 "오늘 제출함"으로 셈("하루 1편" 규칙은 코드에 없고 판정은 전부 행 존재 기준) / 보류 채점·일반 채점 모두 메인만 / 표식 `grade_status` / 알림은 'message' 유형 재사용(step541 규칙). RPC 확인: `admin_class_stats`는 건수·모델 분류만(영향 없음, 별건: 삭제된 글도 건수에 포함) / `grade_avg_stats`는 total_score null이면 평균에서 빠짐 → **보류 행 total_score는 null 고정**.
- **671 설계 요약(승인됨, 계획 파일이 없어도 이 줄로 착수 가능)**: ① 행 구성 공용화 `lib/gradeRow.js` `buildGradedFields(result, { rubrics, essay, isRewrite })` — 학생 홈에 두 벌 있는 보정(점수 채움·범위 자르기·기본 문구·improve_examples 3개·corrections 배열)을 옮기고, 교체 전 코드에서 뽑은 기대값 20사례 이상으로 `gate-grade-row.js` 고정 뒤에만 학생 홈 교체 ② `pages/api/ai.js`의 grading·rewriteGrading 본체를 `lib/grading.server.js` `runGrading`으로 추출(옮기기만, 프롬프트 파일은 import만) ③ 학생 홈 자동 전환: 오류 `code === 'AI_CONGESTED'` 또는 타임아웃이면 오류 모달 대신 `savePendingSubmission`(`saveBlockedSubmission` 틀 + `pendingRowFields`), grading_attempts는 done(path 'deferred'). 안전 필터·키 무효·잔액·로그인 만료·저장 실패는 종전 흐름 ④ `pages/api/grade-backfill.js`(strict-backfill과 같은 인증): `grade_claimed_at` 90초 선점 → 학급 열쇠·메인 모델만·단건 40초 → 성공 시 `eq('grade_status','pending')` 조건부 update, 실패 시 pending 유지·`grade_tries+1`, 학급 60초 창 보류 채점 4건 상한 ⑤ `components/GradePendingBadge.js`(StrictPendingBadge 구조, 첫 20초·30초 간격·약 15분, 엿보기는 폴링 안 함)를 학생 홈·글 기록·교사 학생 글 보기에 ⑥ 채점 체인에서 보조 전환 제거(메인만 재시도 후 보류). **672**: `cron-trash-cleanup`에 `sweepPendingGrades`(교사당 4건·총 30건·50초), 48시간 또는 시도 상한 초과 → failed + 담임 알림, 채점 완료 시 학생 알림('message' 유형), 교사 홈·관리자 칩에 대기·실패 건수. 가장 큰 위험은 ①②(채점 결과가 달라지면 전 학급 영향) — 게이트로 동일성 고정.
- **작업 환경 메모**: 이 PC의 Bash 도구는 명령 하나가 약 8KB를 넘으면 잘려서 "unexpected EOF" 오류가 난다(긴 heredoc 금지 → 스크립트는 파일로 써서 실행). python 없음(node만).

**[★11/10 저녁 — 긴급 확인·분석 전문 보충·671 실검증 방법·"조언 먼저" 계획 (집 PC 인계용. 사무실 PC의 계획 파일·`_last-report.md`는 저장소에 없으므로 여기가 원본)]**
- **긴급 확인 "2번 호출이 실패 반복(몇 분 대기)을 키우는가" 결론: 판정 불가에 가까운 "아니오".** 오류를 만날 확률은 첫 글(2번 호출)과 수정본(1번 호출)이 같다. 한번 막히면 첫 글 쪽이 더 많이 반복하고 더 많이 포기하는데, 그것이 2번 호출 때문인지 수업 초반 몰림 때문인지는 기록으로 가를 수 없다.
  - 11/3~11/10: 첫 글 성공 416·서버 실패 449, 오류를 본 학생·날 102/453(**23%**), 오류 본 학생의 평균 오류 4.4회, 끝내 제출 없음 45 / 수정본 성공 664·실패 176, 65/315(**21%**), 2.7회, 7. 신양초 11/10 제외: 첫 글 90/441(**20%**)·3.4회·35 / 수정본 63/312(**20%**)·2.5회·5.
  - 11/4~11/10 오류 종류: 첫 글 503 133·시간 초과 119·분당 한도 23·일일 한도 10 / 수정본 503 24·시간 초과 121·분당 한도 8·일일 한도 7. 665 이후만은 첫 글 성공 4·실패 139, 수정본 성공 4·실패 22(거의 전부 신양초 사고라 비교 재료 아님).
  - 503이 온 날은 첫 글이 더 걸림(11/3 38% 대 13%, 11/4 17% 대 7%), 663 회귀 날은 반대(11/5 25% 대 32%, 11/9 10% 대 25%). 같은 반·같은 10분 창 36개의 요청 실패율 첫 글 51.1%·수정본 23.1%(연타 포함).
  - 코드 확인: ① 검사와 채점은 **순차**(`ai.js` `await runStrictCheck(...)` 뒤 채점) ② **재제출하면 맞춤법 검사를 다시 부른다(재사용 없음)**. 건너뛰는 조건은 같은 반 60초 안 3번째 요청부터(`lib/peakWindow.js` `PEAK_THRESHOLD = 3`) 또는 교사 최근 60초 저장 건수 3 초과(`recent <= INLINE_GUARD_MAX`) — 가드는 "저장된 글 수"라 실패만 반복되면 못 막는다 ③ 한 번 누름 = 쓰로틀 장부 2칸(검사 1 + 채점 1)인데 **채점 안의 재시도는 장부에 안 잡힌다**(`throttleApiCall`이 호출당 1번) → 실제 구글 요청은 검사 1 + 채점 최대 4 ④ 맞춤법 검사 실패는 제출 실패로 이어지지 않는다(`classifyStrictFailure` → 'pending', 채점 계속. 영향은 최대 8~12초와 분당 1칸).
  - 신양초 13:35~14:16 분 단위(추정): 누름 160번, 메인 채점 호출 318번, 맞춤법 호출 20번(6%), 메인 15회를 넘긴 분 7개. 분당 한도 오류 25건이 난 분들에는 맞춤법 호출 0번(연타로 피크 판정이 걸려 검사 생략) → **분당 한도 초과는 "연타 × 장부에 안 잡히는 채점 재시도"가 만들었다.**
  - 추이: 느림 제보는 9/1~10/14 0건, 10/15 1건, 10/20~10/30 10건, 11/3 이후 4건. 10/20~10/30은 채점 서버 오류가 합쳐 16건뿐 → 그때의 "느려요"는 실패 반복이 아니라 초 단위 느림. 10/1에 step600(이중 호출)과 step596(수정본 계약 2.0)이 같은 날 들어가 둘의 효과는 분리 불가. 모델은 7/13 이후 그대로, 쓰는 반 수(주 13~20)·제출 수도 안 늘었다.
  - 미구현 수리안 2건: ⓐ 구글이 거절 중인 반은 맞춤법 검사를 바로 뒤로 미루기(누름마다 8~12초·1칸 절약, 맞춤법 검사 흐름이라 **spell 상의**) ⓑ 채점 안의 재시도도 쓰로틀 장부에 적기.
- **분석 전문 보충(위 [★663 판정…] 블록에 없는 숫자)**:
  - 혼잡·한도 오류 0건인 5일 528편 경로별: 첫 글 맞춤법 먼저 111편 보통 8.9초·95% 19.0초·15초 넘음 10.8%·30초 넘음 0 / 첫 글 채점만 83편 5.5초·30.1초·13.3%·5 / 수정본 314편 5.5초·21.3초·9.6%·4. 같은 반·같은 날 6쌍 모두 맞춤법 먼저가 느림(보통 차이 3.1초).
  - 글자 수별 15초 넘음: 200자 이하 8%, 201~400자 10%, 401~700자 13%, 701자 이상 9%. 교정 건수별: 0~3건 8%, 4~8건 16%, 9~15건 9%, 16건 이상 28%. 같은 반 앞뒤 60초 동시 제출 0~1편 16%, 2~5편 12.1%, 6~11편 9.9%, 12편 이상 3.7%.
  - pending 235편 중 피크가 아니었던 것으로 보이는 46편(추정)은 보통 13.8초·95% 46.1초, 피크로 건너뛴 189편은 보통 5.3초·95% 17.2초.
  - 보조 일일 한도 첫 소진 직전(반·날): 11/5 778e19d3 09:13(그 전 보조까지 가서 시간 초과 14·보조 성공 2) / 11/5 8d03dbdd 09:23(15·0) / 11/5 5c0924dc 10:46(16·0) / 11/9 4bec0212 09:00(8·2) / 11/10 bb93dd15 13:50(18·1). 일일 한도 429 17건은 전부 채점·수정본 채점에서 났다. 챗봇은 보조를 먼저 쓰고, 챗봇을 켠 반은 278개 중 49개(소진 5개 반 중 8d03dbdd·4bec0212가 켜 둠), 기여도는 기록이 없어 모름.
  - 실패 445건의 모양: 메인 혼자 15초 끊김 106(665 전) · 메인 혼자 503 연속 125 · 마지막 모델 분당 한도 30 · 보조 일일 한도 직격 17 · 보조까지 가서 시간 초과 134 · 그 밖(503 원문) 33. 보조가 빠진 상태의 실패 278건(13개 반·날, 학생·날 59쌍), 보조 20회 상한 반영 구제 상한 93건, 보조 성공률 10%를 곱하면 약 9건.
  - 반·날별 메인 호출 추정 상위(하한 추정, 500 대비): 11/5 778e19d3 258(52%) · 11/10 bb93dd15 166(33%, 실패 159) · 11/9 778e19d3 163(33%) · 11/10 778e19d3 143 · 11/4 778e19d3 137 · 11/5 5c0924dc 136 · 11/5 630e95ed 93. 778e19d3의 주 소비는 수정본(하루 66~86편).
  - 구간 계측 판독법(668): 관리자 "⏱ 채점 시간" 칩 "⏳ 구간별 시간". wait_ms − server_ms = 네트워크·함수 기동·제출 전 조회. 15초 넘은 시도의 가장 긴 구간 분포로 (a)/(c) 맞춤법 검사 미루기·쓰로틀 값·콜드 스타트 대책을 정한다.
- **671 계획과 달라진 점·한계**: ⓐ 채점 본체를 `lib/grading.server.js`로 추출하지 않고 나중 채점 API가 ai.js 핸들러를 서버 안에서 직접 부른다(전 학급 채점 코드를 옮기는 위험 회피). 그 대가로 글 주인(학생)의 화면만 채점을 일으킨다 — 담임 화면은 "⏳ 채점 대기" 배지만, 급하면 재평가 버튼. 새벽 크론은 토큰 없이 채점해야 하므로 그때 추출 필요 ⓑ 학급 스위치는 DB 컬럼이 아니라 코드 상수(SQL 없이 켜려고). 넓힐 때 컬럼으로 ⓒ 학생 글 기록 화면에는 폴링을 붙이지 않았다(표시만, 학생 홈이 트리거) ⓓ 전 학급에 영향이 가는 변경은 보정 코드 교체 1건(게이트 27사례 × 2 일치) ⓔ **실제 앱 시연 없음** — 학생 토큰이 없어 보류 저장 → 자동 채점 왕복을 한 번도 돌려 보지 못했다. 666(시도 기록)·668(구간 계측)·669(표시 분기)도 실데이터 0건.
- **671 실검증 방법(스위치는 7420에 켜져 있다. 구글이 바쁘지 않아도 재현)**: 7420 반 시험용 학생 계정으로 글 안에 **`#보류시험`**을 넣어 제출 → 서버가 구글을 부르지 않고 503을 흉내 낸다(다른 반·나중 채점에는 미적용). 기대값: ① 오류 모달 없이 노란 카드 "⏳ 글은 잘 냈어요" / "글은 잘 냈어요. AI가 바빠서 점수는 조금 뒤에 나와요." / "⏳ 이 화면을 켜 두면 점수가 나오는 대로 보여 드려요.", 다시 쓰기·신고 버튼 없음 ② SQL `select grade_status, grade_reason, total_score, grading_path from submissions order by created_at desc limit 1;` → pending·busy503·null·deferred ③ 교사 학생 글 보기에 노란 "⏳ 채점 대기" 배지 ④ 학생 화면을 켜 둔 채 20~50초 → 일반 피드백 화면(점수·피드백·다시 쓰기 버튼) + 종 "✅ 기다리던 점수가 나왔어요" ⑤ SQL: grade_status done·total_score 숫자·grade_tries 1 ⑥ ④ 전에는 랭킹·성장 그래프·글 모음에 그 글이 없고 평균 불변, 뒤에는 들어옴 ⑦ 다시 쓰기 → 수정본에도 `#보류시험` → "수정본 제출 완료!" 상자에 "AI가 바빠서 점수는 조금 뒤에 나와요." → 20~50초 뒤 점수 ⑧ 꺼진 반에서 `#보류시험` 글은 평소처럼 채점. 시험 글은 문구가 남은 채 채점되므로 끝나면 휴지통으로. **추가 확인: 평소 반의 평범한 글 1편이 종전과 같이 채점·저장되는지(보정 코드 공용화의 실화면 확인).**
- **"메인 거절 시 조언 먼저, 점수는 나중" 계획(구현 금지 상태, 사용자 결정 대기 2건)** — 결정: **유료 열쇠 구제는 하지 않는다(무료 열쇠 원칙).** 배경: 다음 수업 활동이 피드백을 받아 고쳐 쓰기라 글만 먼저 저장해서는 수업이 멈춘다.
  - 흐름: 메인 503 2회(또는 분당 한도) → 같은 학급 열쇠로 gemini-3.5-flash-lite 1회(재시도 없음, 20초 상한) → 성공하면 조언(총평·잘한 점·고칠 점·고쳐 쓰기 예시)을 바로 보여 주고 점수 자리는 "점수는 조금 뒤에 나와요", 다시 쓰기 버튼은 보임 → 점수는 671 장치로 메인이 나중에 채움 → 3.5도 실패하면 671의 글 먼저 저장.
  - 저장: 같은 행에 grade_status 'pending' + 조언 4개 필드(feedback_overall·feedback_good·feedback_improve·improve_examples)만 채우고 점수는 null. SQL 초안 `alter table submissions add column if not exists advice_model text;` / `alter table submissions add column if not exists advice_at timestamptz;`. 표시 헬퍼(`lib/gradeStatus.js`)에 세 번째 상태(조언 먼저) 필요.
  - **결정(11/10 저녁): 조언 먼저 경로의 맞춤법은 규칙 기반 결과만.** 3.5 Lite는 step599 맞춤법 전용 검사 시험(15편)에서 오교정·깨진 출력 7건으로 탈락(메인 1건)한 모델이라, 조언만 3.5에서 받고 맞춤법 밑줄은 규칙 기반(`lib/koreanRules.js` `findRuleBasedErrors`, import만) 결과만 먼저 보여 준다. AI 맞춤법은 메인이 점수와 함께 나중에 채운다.
  - 조언 이행 계약이 "아이가 실제로 본 조언"을 기준으로 삼게: ⓐ 메인이 나중에 채울 때 advice_at이 있는 행은 **점수·항목 이유만 채우고 조언 4개 필드는 건드리지 않는다** ⓑ `ai.js` `fetchPrevGrading`(지금은 `.not('total_score','is',null)`)이 점수가 없어도 advice_at이 있는 행을 직전 글로 인정(직전 점수 null) ⓒ 메인 채점에 "이미 보여 준 조언"을 입력으로(프롬프트 = spell). ⓐⓑ만으로 계약 기준은 지켜진다.
  - **spell 세션 요청 초안**: "gradingPrompt에 선택 인자 shownAdvice(총평·잘한 점·고칠 점·고쳐 쓰기 예시)를 추가해 주세요. 값이 있으면 '학생에게 이미 이 조언을 보여 줬다. 조언은 다시 쓰지 말고 이 조언과 어긋나지 않는 점수와 항목별 이유만 내라'로 동작하고, 없으면 지금과 완전히 같아야 합니다(gate-prompts 기존 문구 불변). rewriteGradingPrompt는 prevScore가 null이고 prevImprove가 있는 경우를 확인해 주세요. 조언 이행 계약은 그대로 적용하고 직전 점수와 비교하는 문장은 '직전 점수 없음'으로 건너뛰어야 합니다. 배경: 구글이 메인 모델을 거절할 때 다른 모델로 조언만 먼저 보여 주고 점수는 나중에 메인이 채우는 경로. 아이가 실제로 본 조언이 수정본 채점의 기준이 되어야 합니다."
  - 첫 글 점수가 없을 때 수정본: 다시 쓰기 허용, 직전 점수 null로 채점(점수 역전 감시는 직전 점수 없으면 이미 건너뜀 `prevGrading.total_score != null`). 한 학생의 첫 글·수정본이 둘 다 점수 대기면 **첫 글부터** 채운다.
  - 3.5가 메인과 함께 거절당하는지 확인: 시도 기록 경로 'advice_first'(성공)/'deferred'(3.5도 실패), 3.5 실패는 error_logs에 모델·상류 상태·걸린 시간. 판정 숫자 "메인 503으로 전환된 N건 중 3.5 성공 M·3.5도 503 K·시간 초과 J". 같은 10분 창에서 함께 503이면 이 경로는 가치 없음 → 2주 숫자로 유지·철회.
  - 한도 보호: 3.5 호출도 같은 학급 쓰로틀 장부(분당 14), 요청당 1회. 3.5 일일 한도 429면 그날 그 열쇠는 건너뜀(기존 한도 기억 재사용) + 학급당 하루 상한(예 100회). 3.5의 실제 무료 한도는 미확인.
  - **결정(11/10 저녁): 3편 비교는 SYSTEM 열쇠 대신 7420 학급 열쇠를 서버에서 조회해 쓴다. 가능하다.** 3.5 Lite 조언과 메인 조언을 나란히 본 기록은 저장소에 없다(남은 3.5 시험은 step599 맞춤법 15편뿐). 이 비교가 구현 전 선행 조건.
    - 방법: 읽기 전용 실험 스크립트(예: `scripts/experiment-advice-models.js`, `scripts/experiment-strict-vs-grading.js`의 틀·확장자 없는 import 해석 훅 재사용)에서 서비스 롤 클라이언트로 `resolveClassApiKeyAdmin(admin, classId)`(`lib/strictCheck.server.js:26`, class_secrets.api_key → classes.api_key 폴백)를 불러 7420 반(class id `630e95ed-efc3-4a29-919c-7896d0687dfb`)의 열쇠를 **메모리에서만** 쓴다. 열쇠 값은 출력·파일 저장·로그 금지.
    - 실행 조건: 그 PC의 `.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY`가 있어야 한다(`.env.local`은 저장소에 없으니 집 PC에 따로 있어야 함).
    - 호출: 같은 글 3편 × 2모델 = 6회. `gradingPrompt`(import만) + `SCHEMAS.essayFeedback` + `callGeminiStructured(apiKey, prompt, schema, { model, taskType: 'grading', temperature: 0, maxTokens: 12000 })`로 모델만 바꿔 부르고, 출력은 총평·잘한 점·고칠 점·고쳐 쓰기 예시만(점수 제외). 글은 7420 반의 최근 첫 글 3편(길이 다른 것), 출력에 실명·번호 없음.
    - 주의: 그 반의 무료 한도를 쓴다(메인 500/일 중 3회, 3.5는 한도 미확인) → 수업 시간 밖에 실행. 3.5 모델의 정확한 이름은 실행 전에 ListModels로 확인(`experiment-strict-vs-grading.js --list-models` 방식, step599 때 쓴 이름은 `gemini-3.5-flash-lite`). 스크립트는 DB에 쓰지 않는다.
  - 단계안(계획 당시 번호 673~675, 실제 번호는 커밋 때 origin 최대 +1): ⓐ 실험 스크립트 + 3편 비교(제품 코드 변경 없음) → 품질 판정 ⓑ SQL 2컬럼 + 서버 경로(3.5 1회 시도·저장·기록) + 나중 채점의 "조언 유지" 병합, 시범 학급만 ⓒ 화면(조언 먼저 상태·점수 자리 문구·다시 쓰기 허용) + 수정본 직전 글 조회 변경. spell 요청은 ⓑ와 병행(들어오기 전에도 ⓐⓑ 방법만으로 계약 기준은 지켜진다).
- **새벽 안전망(구 672 계획) 요약**: `cron-trash-cleanup`에 `sweepPendingGrades`(교사당 4건·총 30건·50초, 오래된 것부터), 48시간 또는 시도 상한 초과 → grade_status 'failed' + 담임 알림, 교사 홈·관리자 칩에 대기·실패 건수. **선행 작업: 토큰 없이 채점할 수 있게 `pages/api/ai.js`의 grading·rewriteGrading 본체를 `lib/grading.server.js`로 추출**(지금 grade-backfill은 학생 토큰으로 ai.js 핸들러를 부르는 방식이라 크론에서 못 쓴다). 담임 화면에서 채점을 일으키는 것도 이 추출 뒤에 가능.

**[★10/28 재측정 — 접근성·글 모음 (10/8 기준선 → 10/28, 같은 SQL)]**
- 자동 받기 ON **6→8**(278 중, 발행은 했음) / 공유 가져가기 **16→16** / 글 모음 켠 반 **0→5**(공지 없이) / 열람 **95회**(카드 노출 횟수).
- 결론: **글 모음은 통함**(실물이 있는 스위치는 눌림). **챌린지는 공급 빈도가 병목** → 발행 루틴(매주 1편) 제안(체크리스트 ④). 카테고리 재검토 종료 유지.

**[★진입 성능·튕김 637~641 — 2026-10-28~29]**
- 분석(10/28, 읽기 전용): 첫 화면까지 직렬 왕복 **학생 6·교사 11·관리자 15**. 학생 홈이 쓰지도 않는 `/api/supply-adopt` 응답(함수 콜드+서버 쿼리 5~7, 최대 4초)을 동기로 기다림. 진입 profiles 401은 복구 없이 로그인으로 튕기고 기록도 없었음.
- 수리: 637 학생 supply-adopt 비차단(adopted에 새 id 있을 때만 챌린지 카드 재조회) / 638 교사 11→3·관리자 15→2 병렬화 + 탭 재료 지연 로딩, getUser→getSession(getEffectiveProfile·관리자) / 639 Speed Insights + 교사·관리자 `[perf]` 로그 / 진입 401 refresh 1회 후 재시도 + 튕김 로그 `auth_bounce`(637 클라 insert → 641 익명 서버 API, 분당 30·일 300/IP, 세션 없음·토큰 거절도 기록). 관리자 분류기 "🟤 진입 튕김".
- 사용자 체감 **"전보다 빨라짐"**. **엣지 튕김 원인 미확정**(DNS·학교 정책·QUIC 전부 아님, 보안 DNS는 정책 관리) → 1주 뒤 auth_bounce 사유별 집계로 판정(체크리스트 ②).
- 발견: 사용자 학교망에서 **vercel.app ERR_TIMED_OUT 실증** → 도메인 구입 트리거 발동(체크리스트 ③). 당분간 학교 PC는 크롬.
- Speed Insights: 10/29 이미 활성·수집 중(RES 99, 월 1만 건 중 122). **RES 99는 CSR 특성상 체감과 무관**(보조 지표). 체감은 각 홈 `[perf]` 총계.

**[★채점 지연·폴백 — 분석 2 + 수리 643~645 (2026-10-29)]**
- 실측(14일): 폴백 **26/2070(1.3%, 10/16 11건 급증)**. 주범 후보 **503 구글 혼잡 59건·60초 타임아웃 7건**(전부 3.1-flash-lite, 주로 수정본). error_logs에 429는 0건.
- 발견·수리: ⓐ **분당 429를 일일 한도로 오판**(종전 'PerProjectPerModel' 문자열이 분당 quotaId에도 포함) → 즉시 폴백 → 2순위(5 RPM) 실패 — errorDetails 판정·retryDelay 대기(≤20초)·서버 한도 기억(**644**) ⓑ 예시·채점 프롬프트 "초등 5학년" 고정 — spell 학년 인자(4b713eb) + 메인 서버 조회 전달(**645**) ⓒ 수정본 교정 규칙이 첫 글과 달라 밑줄 증가 — spell 정합(fac04c4) ⓓ pending 적체 70건대(교사당 4건 상한이 만료 종결에도 적용) — 만료분 일괄 종결(**645**) ⓔ 수정 화면 예시 버튼(**644**). **503→폴백 전환은 보류**(채점자 바뀜 비용).
- 작업 2 보고 정정: SDK 0.21은 429 details를 `errorDetails`와 메시지 꼬리 양쪽에 싣는다(작업 2의 "메시지에 없음"은 오류). 폴백 분기 자체(429·503 4회 실패 후 throw, 폴백은 타임아웃·404·일일 한도·MAX_TOKENS만)는 사실.
- ★**측정 체계 신설(643)**: `submissions.grading_ms`(제출 확정→AI 결과 수신 ms)·`grading_path`(SQL **적용 완료**) + 관리자 "⏱ 채점 시간" 칩(일별·학급별 p50/p95/최대·60초 초과). **교훈: 8월~10월 AI 과정 수정이 매번 새 불만을 낳은 공통 원인 = 실측 없음. 이후 처방은 이 숫자로**(체크리스트 ①).
- 쓰로틀 14 유지 여부는 **AI Studio 실제 RPM 확인 후**(미확인, 체크리스트 ⑤). 공식 문서는 무료 수치 미게재.

**[★초안 유실 사고 — 2026-10-30 (분석 → 651·652 수리)]**
- **증상**: 10/30 아침, 본인 반 학생이 쓰는 중 "로딩 중" 표시 → 빈 화면 → 복원 안내 없음. 서버 저장 0건, 오류 로그 0건.
- **분석 결론**(읽기 전용, `_last-report.md` 10/30 1차): ① **"로딩 중"은 페이지 전체 새로고침에서만 뜬다**(글 쓰는 중 loading을 켜는 코드는 "다시 시도" 버튼뿐; 세션 갱신·자동 받기·배지 폴링은 무관) ② **최유력 경로 = 오늘 주제 조회 error를 "0행"으로 오판**(652행 error 미검사) → "오늘은 글쓰기 주제가 없어요" 화면 → 초안 읽기 코드 미도달(초안은 기기에 남아 있음) ③ 복원 배너가 뜬 뒤 **한 글자만 쳐도 1.5초 뒤 옛 초안 덮어쓰기** ④ VersionChecker가 새 배포 감지 상태에서 **30자 미만 글은 탭 이탈 시 자동 새로고침** ⑤ **10/29 배포 18건이 12:00~14:36 수업 시간**에 나감. 그 밖에 키 불일치(다른 주제가 열림)·4개 초과 정리·저장소 실패·종 알림 클릭 confirm 없음.
- **처방**: **651 게임식 저장 슬롯**(`lib/draftSlots.js`: 주제·단계별 5개·전체 20개, 80자 이상 변화·3분 경과면 새 슬롯, 📂 버튼 상시(첫 글·수정본·주제 없음 카드), 구 초안 자동 이관, visibilitychange 저장, 조회 error → 재시도 화면) / **652 글쓰기 중 자동 새로고침 금지·전환 confirm**(VersionChecker body[data-writing], switchTopic·쿼리 감시자). 복원 배너·prev 키 방식은 폐기.
- **운영 규칙: 배포는 수업 시간(09~15시) 밖.** 10/30은 사용자 결정으로 **13:55 즉시 배포(위험 수용)** — 구버전 탭은 이번 한 번 30자 미만 자동 새로고침 가능, 글은 구 키로 남아 새 버전에서 📂로 이관.
- **유실 글 복구 결과(11/4 기입): 복구 실패, 원인 (c) 알 수 없음.** 코드 판독(사고 당시 코드 = 651 직전 `832e388` pages/student/index.js, 읽기 전용): ① "주제 조회 실패 → 빈 화면" 경로는 저장소를 건드리지 않는다 — 652행 `const { data: todayTopics } = await todayTopicsP`(error 미검사) → 719행 `if (!topic) { syncTopicUrl(null); return }`로 종료, 723행 `setEssay('')`는 주제가 잡혔을 때만 실행. ② 자동 저장(367~376·379~390행)은 `if (!todayTopic || !user) return` + `if (text && text.length > 0) saveDraft(...)`라 빈 화면(todayTopic null)에서는 저장도 덮어쓰기도 없고, 빈 글은 저장하지 않는다. ③ 초안 삭제 `removeDraft`는 제출 성공·차단 저장 3곳(1027·1248·1542행)뿐이고, 정리 `pruneDrafts`는 학생당 최근 4개 유지(66~79행) — 7420반 21번은 10/29 이후 제출 0건이라 앱이 지운 경로 없음(a 배제). ④ 저장 자체가 안 됐을 가능성(b)은 `saveDraft`의 setItem 실패를 조용히 삼키는 86~88행(용량·시크릿 모드·정책)만 해당, 글쓰기 화면은 todayTopic 없이는 열리지 않으므로 키는 만들어진다(10/30 주제 c31ff443은 10/19 생성·존재). ⑤ 따라서 사고 직후 기기에는 `draft:c31ff443:{userId}:write`가 있어야 하는데 📂(651 이관)에 없었다면 남는 설명은 기기·브라우저 프로필 불일치, 학교 PC 종료 시 브라우저 데이터 삭제 정책, 또는 같은 주제를 그 기기에서 다시 열어 한 글자라도 쳐서 덮어쓴 경우(③ 경로)이며 서버 기록으로는 구별 불가 → (c). 교훈: 기기 localStorage만으로는 사후 판독이 안 된다 → 체크리스트 ⑪ 서버 측 초안 저장 근거. (실검증 항목은 미실시: F5 → 📂 불러오기 / 계속 쓰기 → 슬롯 2개 / 와이파이 끊고 F5 → 재시도 화면 / 주제 없을 때 📂 / 전환 confirm / 새 배포 뒤 배너만.)
- 후속 후보: **서버 측 초안 저장(기기 간 복구)** — 체크리스트 ⑪.

**[★신고 144건 판독 — 2026-10-29 (읽기 전용 SELECT, 실명·본문 미조회, 사유 104건 손 분류 ±3)]**
- 총 144건(미해결 141, 2026-06-17~10-28, 7월 초 정점·10월 14건). **수정본 106 : 첫 글 38**(74%).
- 사유 유형 분포(144 기준): **빈 사유 28%(40)** · **장난 7%(10)** / **오교정 왕복·맞춤법 지적 오류 18%(26)**("가전 제품↔가전제품", "매일매일", "어린아이들", "'않습니다' 계속 틀리다고") / **내용 오독·예시 왜곡 15%(21)**("바통이 아니라 손 터치인데", "사촌인데 예시는 사촌누나") / **점수 불만 11%(16)**(수정 후 하락·안 오름) / **피드백 품질·요구 11%(16)**("너무 짧아요", "계속 고치래") / 이해 안 됨 4 · 문체·학년 3 · 기타 8. 빈 사유 평균 점수 70(최저).
- 집중 학급 상위 5: 동북초 5-2 12 · 대구범어초 4-1 11 · 송림초 5-6 9 · 대구범어초 4-8 6 · 신양초 6-4 6(상위 5 = 31%). 주제 1위 독서감상문 쓰기 10.
- **결론: 품질 6 : 안내 4.** 사유 있는 104건의 약 60%(63)가 오교정 왕복·내용 오독·점수 하락이라는 실질 불만이고 수정본 집중과 일치. 안내 문제(빈 사유+장난 50건, 35%)는 원터치 신고가 사유 없이 눌리던 UI 때문.
- 처방: ① **신고 사유 칩 필수 + 하루 3회(step649)** — 이후 신고는 "[태그] 상세"라 태그로 바로 집계 ② **spell 이관 3건**(복합어 띄어쓰기 오교정 왕복 · '않습니다/않아서' 미인식 · AI가 글에 없는 사실을 말하는 오독에 대한 사실 유지 규칙) — **spell 창 작업 중, 커밋 번호는 spell 보고로** ③ 이미 처방된 것: 학년(645)·문체 왕복(spell 637)·수정본 교정 규칙(spell 644)·무감점 범위(spell 640).
- 판정 계획: **11월 태그 기준 재판독**(같은 스크립트 + parseReportReason)으로 637~649 효과 판정 — 빈 사유 0 기대, 오교정 왕복·내용 오독 비율 감소 여부(체크리스트 ⑦).

**[★학생 의견 10/14~28 + 백로그 — 2026-10-29]**
- 송림초 5-6 "느려요" 다수(10/27 "빨라졌어요" 1건 혼재) / 김래오(대구범어 4-8) 3건 → ⓑⓒ로 종결, **답장 예정** / 이지안 "예시가 수정 때 안 떠요" → ⓔ / 김우진 "랭킹 전부 보고 싶어요" → 백로그.
- 학생 신고 **144건(미해결 143)** = 품질 데이터 — 샘플 판독 미착수(체크리스트 ⑦).
- 백로그: 비동기 채점(p50 결과 후 결정) / 503 폴백 정책 / 신고 목록 인라인(사유+AI 피드백 첫 줄)+👁 바로가기 / 관리자 빠른 엿보기 검색(학교·반·번호) / 챗봇 품질(사례 수집) / regradePrompt 교정 정합(spell) / 랭킹 전체 보기 / 학생 답장 배너 학급 토글 / RLS 조이기 / students.js 버그 / 인디스쿨 2탄 / 글 모음 2단계.

**[★문체개입 감시 판정 정정 + spell 637·640 — 2026-10-29]**
- 10/14~10/28 '문체개입' 미해결 38건을 글별 문체 분포(반말·존댓말 문장 수)로 전수 대조한 결과, step624 styleUnify 표식·스캔 함수·배포 모두 정상. "624 미작동"은 오판.
  ① 반말 위주 글(반말 13~17:존댓말 1)에서 AI가 반말→존댓말로 바꾼 진짜 개입 10건("아니다→아니에요") → 탭 노출 정상, 원인은 AI의 지시 불이행.
  ② 반말 위주 글에서 존댓말→반말 7건("하세요→해라", "때문입니다→때문이야") → 지시대로지만 어색, 표식은 -다 끝만 인식.
  ③ 존댓말 위주 글의 옳은 통일인데 표식 누락 3건(문장 중간 마침표 "장점.걸어가면…" ×2, 쌍반점 "할것이다.;") — 진짜 누락은 이것뿐.
  ④ 동률 2건(minority null). ⑤ reason에 '문체'만 들어간 비문체 교정(띄어쓰기·오타·내용) 16건.
- 처방: spell 637(`buildStyleLine` 반말 다수 분기 신설 — 양방향 문체 교정 금지, 존댓말 다수→반말 소수 통일 강제는 유지. gate-prompts 163→168), spell 640((마) 조항에 문법·활용 오류 추가. 10/15 하락 1건 '놀는게' 사례. 체크리스트 ⑥ 종결).
- 관찰(11월 중순): 10/29 이후 반말 위주 글의 문체 교정 건수 감소 여부(글별 분포 SQL은 claude.ai 인계 메모에 보관) · 수정본 하락 사례에서 어미·조사 감점 소멸 여부. 결과 따라 koreanRules 존댓말→반말 후처리 필터 여부 결정.
- 후속 후보: styleUnify 끝 기호 집합에 ; : 추가·문장 중간 마침표·동률 처리(③④ 5건) / reason '문체' 오분류 16건류 차단 / CORRECTIONS_RULES 본문에 같은 원칙 한 줄.
- Speed Insights(639): 10/29 확인 결과 이미 활성·수집 중(종합 점수 99, 월 1만 건 한도 중 122). 세부 지표는 유료라 미표시. 종합 점수 추이만 관찰.

**[★전략 결정 — 2026-08-24~09-15 (step594 마감 기록, 이 블록이 최신)]**
- **수익화**: 제품 내 수익화 메시지 **0 정책**(step581 사전신청 UI 제거). **공과금형(의존 형성 후 요금) 확정 방향.** 기응답 교사에게 한 '가장 좋은 조건 우선 안내' 약속은 유료화 공지 시 1:1 쪽지로 이행(**부채**).
- **사과나무 원칙 — "밀지 말고 발견하게"**: 결정 순간(지갑·가입·추천)에만 적용. 사용법 안내는 계속 행동요령으로 확실히. 적용표: 인디스쿨 2탄=경험담·도구명 1회 / 챌린지 쪽지=내용물 보여주기 / 앱 안 사과나무=챌린지·주제 공유·맛보기·자투리 풀코스 / **교무실이 진짜 마당(SNS 채널 안 만듦)** / 유료화 시 요금 안내는 조용한 자리.
- **챌린지 콜드스타트**: 참여 학급 = 사용자 반 1개뿐. 드라이브 쪽지 초안("매일 아침 글감 자동 도착"+"첫 주인공")은 **10/8 폐기** — 전제가 틀림(챌린지는 관리자 수시 발행, 매일 아님). 대체 = 앱 안 사과나무(주제 관리 카드·전국 주제 모음, step611~614). "매일" 표현은 모든 문구에서 금지.
- **도메인**: '기한'에서 **'트리거'로 하향** — 학교망 차단 신고 1건이라도 오면 즉시 구입, 그 전엔 한가한 주에.
- **의견 처리 규칙**: 제안 = 발견성 결함 신호. 이미 있음→화면 힌트·도움말 수정+한 줄 답변 / 만들 가치→백로그+한 줄 / 반복 제안→우선순위 상향. 의견 탭 '답변 저장'(step205)이 종 알림으로 가므로 쪽지 불필요. 실사례: 최유라(하랑초) 카테고리·복수 주제 → step589로 해소, 답장 완료.
- **카테고리 — 10월 재검토 완료, 유지·종료(10/2)**: 5개월간 직접 선택 46건뿐(랜덤 500+) = 발견성 실패 확정 → step589 4묶음 21개 통일. **589 이후 한 달 직접 선택 7건(전부 첫 칸 '일상 경험') = 사용률 불변, ▼옵션 접힘이 벽.** 골고루 모드가 4묶음별 추출이라 미선택자도 다양성 확보 → **추가 UI 안 함. 같은 의견 재발 시만 재론.**

**[★수정본 채점 계약 2.0 — 완성 (2026-09-16~10-02: main 595 배관 + spell 596 프롬프트 + main 597 스키마 설명, §7 rewriteGradingPrompt 절과 짝)]**
- **발단**: 9/16 6975 재현 — 장난 줄을 추가한 수정본이 −10 하락했는데 사유가 "대화의 양이 줄었다"(**거짓 사유**). 원인 두 가지: ①모델이 직전 본문을 못 봐 분량 변화를 지어냄 ②1.0의 하락 허용 4종 열거가 "4종 중 하나를 골라 쓰라"는 신호로 작동해 거짓 사유를 유도.
- **구현**: 595(a1a89f9) fetchPrevGrading에 essay_text + computeChangeFacts(공백 제외 글자 수·deltaPct·추가/삭제 문장 각 ≤5개·120자) → rewriteGradingPrompt 3인자(prevEssay·prevScores·changeFacts) / 596(5271ae7) [직전 글 본문]·[직전 항목 점수]·[변경 사실 — 서버 계산, 사실로 취급] 블록 주입, '첫 글'→'직전 글', 반영 판정=추가 문장 인용, 신규 무감점=기계적 오류만, **하락 사유=추가/삭제 문장 인용 필수·사실 모순 금지·인용 없으면 하락 불가** / 597(e48e123) score_drop_reason 설명 "인용한 한 문장, 없으면 빈 문자열 """(null 아님 — 스키마 non-nullable·서버 string 판정).
- **교훈**: 모델에게 판단을 시키려면 재료(본문·사실)를 줘야 한다. 열거형 허용 목록은 거짓 사유의 메뉴판이 된다.
- **메인 후속(백로그 유지)**: 학생 화면 "반영한 조언 ✓ → 항목 점수 ↑" 표시.

**[10/1 판정 — 통과 (1.0 지표, 14일 창)]**
- 646쌍: 상승 94% / 정체 2% / 하락 4% · 하락 사유 표기 8/8 · 칭찬 시작+하락 자기모순 0 · 첫 글 95+ 2%(평균 77.1). 1.0 지표 ⓐ~ⓓ 전부 통과.
- 의심 교정 탭 전수로 **2.0이 없애야 할 세 유형** 확인(전부 596 배포 전 건): (i) 고득점 미세 하락 + 사유 없음(교정 수 증가 기인) (ii) 미반영 사유 하락 (iii) '유지'라 쓰고 하락.
- **★10/15 재판정 기준 = 세 유형 0건 + 피드백에 "첫 글" 문구 소멸 + score_drop_reason에 인용(따옴표) 포함.** ⓐ(상승률)·ⓓ(첫 글 95+)는 step600 이중 호출 영향(첫 글 교정 수↑→첫 글 점수↓→상승률↑)으로 해석 불가 → **추이로만 기록, 판정 기준에서 제외.** 판정 SQL 3개는 아래 1.0 블록의 것 그대로 사용.

**[★첫 채점 이중 호출 — step600·601, 2026-10-02 SQL 적용 완료 (§7 이중 호출 절과 짝)]**
- **동기**: 597/599 실험 스크립트(strict vs grading, 15편) — 전용 검사가 통합 채점보다 +23%(편당 실제 오류 +2.2건), 오교정 1/6. 3.5-flash-lite는 오교정·깨진 출력 7건으로 탈락 → 3.1 동일 풀.
- **구조**: 전용 검사 선행·주입(gradingPrompt ruleErrors) → 채점 → union 병합 → `strict_status`. 교사 60초 가드 N≤5. pending 보완 = 학생 폴링(StrictPendingBadge, 10초 뒤·30초 간격·10분) + 일일 스윕(cron-trash-cleanup). **Hobby 크론 제한으로 2분 크론 미구현** — 화면을 닫은 글은 다음 날 새벽 보완. 학생 2단계 문구·대기 배지·교사 칩(601). 시스템 키 비용 전가 0(전부 학급 키).
- **측정 영향(해석 주의)**: 첫 글 교정 수↑ → 첫 글 점수↓ → 수정본 상승률↑ 가능. **수정본 경로는 전용 검사 미적용(의도된 비대칭 — 2.0 신규 무감점으로 학생 불이익 없음).**
- **관찰 1주(~10/9)**: 제출 지연 체감 의견 / pending 비율·done 전환 시간(`select strict_status, count(*) from submissions where created_at > now()-interval '7 days' group by 1`) / skipped 사유(error_logs page='api/strict') / Vercel "분당 호출 한도 보호" 로그 빈도 / 교사 풀 소모(일 250편 상한) / `[strict-inline] N=…` 가드 발동 빈도.
- **spell 이관**: gradingPrompt '자동 맞춤법 검사 요약' 블록이 이제 규칙+전용 검사 합본(건수↑)을 받아 "만점 금지" 발동↑ — 관찰 후 문구 조정 판단(lib/prompts.server.js).
- 후속 후보(관찰 후): 가드 상한(5) 조정 / apiThrottle 인스턴스 전역 12 RPM 완화(lib/gemini.js·lib/apiThrottle.js) / Pro 전환 시 sweepPending을 2분 크론 엔드포인트로 노출 / correction_alerts 학생 SELECT RLS(퀴즈 fail-open 경고 시).

**[퀴즈 안전화 — main 598 c96fd73 / spell 598 df52b48 (2026-10-01)]**
- 학생 의견 3건(동북초 5-2 김재인): 동일 보기("여름 방학" vs "여름 방학"=NBSP) · 정답 "안 는"(과거 저장분) · 문맥 없음 → main: 현행 필터 재적용·정규화·의심 기록 제외·문맥 1줄·규칙 검증 쌍 우선. spell: 무의미 필터 정규화(저장 단계 원천 차단) + '않나+용언' 과차단 수정.
- **관찰**: 재료 축소로 "기록 부족" 체감 의견 / 콘솔 "의심 교정 기록 조회 실패" 경고(correction_alerts 학생 RLS — 뜨면 정책 1건 또는 서버 이전). **답장 완료(확인 중) → 배포 확인 후 "고쳤어요" 한 줄 예정.**
- 기저장 무의미 교정 DB 정리는 **보류**(건수 조회만 백로그).

**[수정본 채점 정책 전환 1.0 — 2026-09-15 (spell step591 + main step593) — 이력, 2.0로 승계(위 블록). 판정 SQL은 계속 사용]**
- **발단**: 교사 의견 "AI 조언대로 고쳤는데 안 오른다". 데이터: 30일 1,213쌍 상승 71% / 정체 14% / 하락 15%(8월 목표 '하락률 10~15%' 달성 상태). 7월 중순은 92/5/3. 하락 실물 5건 중 4건이 **칭찬 시작+무사유(자기모순)**. step588은 스키마 그릇만 있고 프롬프트 지시가 없어 미작동이었음.
- **재검토 결론**: 8월은 '객관성'을 목표로 두고 '엄격화'를 얻음 — **지렛대 오류. 하락률 목표치 폐기.**
- **새 계약 5원칙**: ①같은 잣대·첫 글 기준선 ②조언 이행=해당 항목 반드시 상승(559 인용 강제 → 반영 확인 의무로 대체) ③첫 글 미지적 신규 오류 무감점('다음엔' 안내만; 555·556 주입은 자기모순 방지 전용) ④하락은 4종(분량 급감·주제 이탈·복붙·내용 삭제)만 + 첫 문장 사유 필수 ⑤만점 억제는 첫 글 채점으로 이전(gradingPrompt 원칙 11).
- **구현**: spell `6caf31e`(프롬프트 + gate-prompts 114/114) + 메인 `fdc23b2`(ai.js prevImprove·prevImproveExamples 배관). 보조: main 590(감시 한글화·자동 해결)·591(합계 확인 절).
- **새 지표(판정 9/29 전후, 2주)**: ⓐ조언 반영 수정본 상승률 90%+ ⓑ하락 사유 표기율 100% ⓒ칭찬 시작+하락 자기모순 0 ⓓ첫 글 95+ 비율 20% 미만. 보조 지표: 591 '합계 확인' 불일치 비율(AI total≠scores 합) — 높으면 서버 total 덮어쓰기+직전 기준 통일 검토.
- **6975 실검증 대기**: 첫 글 → 조언 2개 반영한 수정본 → 상승 + 첫 문장 "지난번에 말한 ○○를…".
- **메인 후속(백로그)**: 학생 화면에 "반영한 조언 ✓ → 항목 점수 ↑" 표시.
- **판정 SQL(기록용, 14일 창)**:
  ```sql
  with pairs as (select s1.total_score f, s2.total_score l, s2.feedback_overall o from submissions s1
   join submissions s2 on s2.user_id=s1.user_id and s2.topic_id=s1.topic_id and s2.attempt=2
   where s1.attempt=1 and s1.deleted_at is null and s2.deleted_at is null and s1.total_score is not null
   and s2.total_score is not null and s2.created_at > now() - interval '14 days')
  select count(*) pairs, round(100.0*sum((l>f)::int)/count(*)) up_pct, round(100.0*sum((l<f)::int)/count(*)) down_pct from pairs;
  ```

**[운영·도구 — 2026-08-24~09-15]**
- 보고 전달 규칙(step587): v2 보고를 `_last-report.md`에 덮어쓰고 `/report`로 클립보드 복사.
- 관리자 오류 분류기(step585·586): 반곡초 iPad 계열(Load failed)·외부 스크립트(Script error.)는 무시 가능 처리. 서버 AI 실패는 upstream 원인 동봉.
- 세션 만료: 8/6 17회 → 8/20 4회(571~573 효과 관찰 중).

**[★운영 모드 — 개학 직전 (2026-08-21 기준)]** (step580 갱신)
- 8/19~21 세션 = 개학 대비 온보딩 개선(562~566)·엿보기 완성(568~570)·제출 중복 사고 종결(578~579). **판정은 전부 개학 주간.**
- **신규 온보딩 현행 상태**: 신규 교사 홈 체크리스트="처음이세요? 첫 수업까지 5단계"(필수 배지·10분·최상단) / 유료 카드=수업 3회+ 문턱 / 챌린지 배너=학생 1명+ / 모달 ✕=오늘만+다시 보지 않기. **dismissed 의미가 '명시적 거부'로 변경 — 깔때기 해석 주의.**
- **엿보기 = 화면 일치+쓰기 전면 차단 완성** → 테스트 계정 매번 생성 불필요. 잔여 (a) 전환: submissions.js 버튼 7곳·students.js·MessageBell(백로그). 테스트 계정 qwer123(하랑초 5-1) 존재.
- **최우선 원칙 재확인: 인지 피로 줄이기 — 모든 화면은 설명이 아니라 행동요령.**

**[★유료화 논의 진전 — 2026-08-19 병목 검증 세션 1차]**
- 수업 전/자투리 단계 지도 작성. 수확: ①실뉴스 교사 개방=인프라값 유료 후보(보류) ②등록 마찰의 정체='학부모 동의' 단어 부담 → 행동요령 처방(562) ③앱 무대=수업이 아닌 **자투리 시간** → "자투리 전체 해결" 포지셔닝(타자 연습·다 쓴 학생 활동 등 '자투리 풀코스' 백로그, 무료 바구니).
- 요금 모델: 플랜형(넷플릭스식) 재검토, **공과금형(인터넷비식 — 의존 형성 후 요금) 검토 개시**. '기존 무료 소급 잠금 없음' 원칙과의 충돌 설계 필요. **결정은 가격 쪽지 답장+개학 데이터 후.**

**[사고 후속 백로그 — 8/20 제출 중복(§1 사고 기록 참조), 보류 유지]**
- ⓐ DB 부분 유니크(user_id, topic_id, attempt) — step284 잔재·'별개 글 8건' 정리 후에만.
- ⓑ 학생 화면 잔여: history 처음글 산정·대표행 타이브레이커·랭킹 dedupe.
- ⓒ +N점 3차+ 비단조 케이스.
- (a) 엿보기 잔여 전환: submissions.js 버튼 7곳·students.js·MessageBell.

**[운영 모드 이력 — 방학 (2026-07-22~8/20)]** (step557 기록, 8/4 갱신)
- 7/22부터 전면 방학. **챌린지 방학 발행 = 중단 확정(8/4 사용자 확정, 주 2회 권고안 기각). 개학 시 재개 판단.**
- 깔때기 개선(552) 효과·550 판정·등록 카드 따라감 25%+ 판정 전부 **개학 후로 연기**.
- 방학 공사 후보: ①알림 센터 설계는 **보류 유지(8/4)** ②백로그 소탕 ③개학 드라이브 준비. 재활성 일괄 쪽지 시퀀스는 **사용자 결정으로 스킵("쓸 사람은 쓴다")**.

**[★spell 갱신 2026-08-24 — 수단 A 완료·관찰 목록 교체 (이 블록이 §1 스포 안내 구판보다 권위)]**
- ✅ **수단 A(미검출 전수조사) 완료**: AI·규칙이 모두 놓친 오류 전수조사 → 규칙 7종 편입(step575 `b4ed4b9`) + '밖에' 양방향 핑퐁 발견·차단(step576 `f4ea75a`). **루틴 등재: 월 1회 재실행 권장**(새 미검출 유형 수확용).
- **게이트 현황: gate-korean-rules 119케이스(step592) / gate-prompts 114케이스(step591)** 전체 PASS. (8/24 시점 99·106 → 590 규칙 3종 115 → 592 '잘 않나' 119 / 591 계약 4케이스 등 114.)
- **관찰 대상(의심 교정 탭, 최신판)**:
  ① ✅**문체역행 필터 실전 첫 작동 확인 — 종결**: 8/21 송림초 "놀 것이다→놀 거예요" 차단(dropped '문체역행' 기록 등장). step560 코드 차단 + 프롬프트 예방의 이중 방어 검증 완료.
  ② 섞인 문체 글 통일 교정 재검출 여부 — step577(문체 통일 예외 명시) 효과 확인.
  ③ 신규 규칙 7종(step575) 실전 검출 확인.
  ④ '밖에' 핑퐁 소멸 여부(step576).
  ⑤ step521 총점 하락 시 종합의견 사유 명시 — 8/21 송림초 -6점 하락 건에서 확인 예정.

**[★진행 중 검증 — 가격 개별 검증 (2026-08-04 발송)]**
- 김현정(문화초)·정천호(이의초)에게 관리자 쪽지("운영자" 명의) 발송 — **연 39,000원 사비 지불 의사 단일 질문**. 강수현은 대면("옆 반 교사에게 권한다면") 별도.
- 답장 오면 지불 이유를 **병목 프레임**(위 8/4 전략 절)으로 해석. 방학이라 응답에 수 주 가능 — **재촉 금지**.

**[★사실 확정 (2026-08-04 쿼리)]**
- **실이메일 17/260(6.5%)** — 이메일 채널 부재 확정. 도메인 목적 = 차단 회피·신뢰(이메일 마케팅 아님). 광고성 정보 수신동의 부재 유의.
- 학생 0명 교사 93명은 **전원 학기 중 가입** / step552 배포 후 방학 가입자는 **전원 학생 등록 완료**(긍정 신호, 개학 후 깔때기로 확정).
- 관리자 코호트의 식어감·이탈 라벨은 방학 중 달력 효과로 무의미 — 판독 주의.

**[★채점 지연 수리 627~629 — 2026-10-15 (§1 627~635 블록과 짝)]**
- **발단**: 10/15 09:10~09:30 송림초 5-6 학생 2명 의견 "AI 검토 거의 3분"(시간 잠금 수업 중).
- **원인 = 구조(버그 아님)**: 첫 글 1편 = 같은 교사 키로 AI **3회**(전용 검사 → 채점 → 예시) × `lib/apiThrottle.js` 12 RPM이 **서버 함수 인스턴스 전역**(학교 간 줄 섞임, 요청 안 재귀 대기 최대 60초) × 피크 가드 N이 `submissions.created_at`(채점 완료 뒤 저장) 기준이라 동시 제출 초반 전원 N=0. 25명 × 3회 = 75회가 분당 12~15 창구 → 산술만으로 5~6분 분산 + 상류 429 백오프(최대 30초×3).
- **처방(627~629)**: ① 학급별 **요청 시각 창** 3건째부터 피크 → 전용 검사 pending(보완 큐)·예시 온디맨드(학생이 "📖 예시 작품 보기" 누를 때) ② 쓰로틀 **키별 버킷 14 RPM·대기 1회 20초**(초과는 상류 백오프) ③ 버튼 3단계 "⏳ 친구들 글이 함께 줄 서 있어요"(인원 수 없음 — 큐가 전역이라 거짓) ④ 잠금 통과 5분 유예 1회(채점 실패 재시도 구제, 서버 불변) ⑤ 교사 잠금 옵션 안내 "종료 시각에 3분 여유".
- **한계**: 무료 키 15 RPM이 바닥. 25명 동시 제출이면 맨 뒤 학생은 **1분 안팎**이 구조적 하한(3회→1회로 줄여도 채점 25회 / 15 RPM). 더 줄이려면 유료 키·학급 분산 제출뿐.
- **측정(다음 피크, 체크리스트 ②)**: Vercel Logs(보존 1시간이라 수업 직후) `[strict-inline] peak=`값·`status=pending` 비율·`/api/ai` 평균/최대 Duration(10/15 09:10~09:30 대비)·"분당 호출 한도 보호" 줄 수. 유혜림(송림초) 체감 회신.
- **부수 사실**: `submissions.created_at` = 채점 완료·저장 시각(버튼 시각은 어디에도 없음 → 분 분포·교사 "오늘 N건"·60초 가드 전부 완료 시각 기준). 시간 잠금 판정은 버튼 시점(클라이언트)이라 지연 자체는 불이익 없음. tutorChat·rubricGen·exampleEssay도 같은 키·같은 창구를 쓴다.

**[★운영자·교사 가시성 630~635 — 2026-10-15 (§1 627~635 블록과 짝)]**
- **쪽지 카드(630)** 교사 홈 ✉️ → 기존 의견 모달·저장소. **학생 신고→관리자(631)** 서버 API로 admin 전원 종(type report 재사용) + 🚩 카드. **글 카드 배지(632)** 🌏 소개 중/🔍 검토 중/🚫 보류(+approved&hidden 비공개) + 주제 요약 "🌏 N편 · 📚 N편". **학생 화면 엿보기(633)** 쓰기 전수 차단(Proxy rpc 허용 목록 방식·callAI 전역 throw·서버 asStudentId) — **교사 엿보기 회귀 확인 필요**(`/teacher/topics?as=` TOP5 rpc, 성장 그래프 grade_avg_stats). **학생 의견 답장(634)** 학생 홈 배너 + 종. **신고 전체 이력(635)** 의심 교정 탭 "🚨 학생 신고" — 담임 확인 완료가 reported_at을 지우던 것을 보존으로 바꿈(**10/15 이전 해결분 복구 불가**).
- **지시 대비 차이(보고 완료)**: 베껴쓰기 감지(예시 비교) 코드 부재 / 가드 상한 3은 인라인 전용(백필 5) / 수정본 버튼 단계 문구 미적용 / 신고 알림 type 신설 불가→report 재사용 / approved+hidden 4번째 상태 / 관리자 학생별 탭 부재→학생 글 탭 행에 👁 / 학생 답장 배너는 학급 토글(feedback_reply_visible_to_students) 미연결.
- **실검증**: 10/15 세션 전부 미실시(체크리스트 ①) — 엿보기 보기 + 본인 반 누르기. 학생 UI는 이제 `/student?as=`로 관리자가 직접 점검 가능.
- **백로그 신규**: 튜터 챗봇 답변 품질(사례 2~3쌍 확보 후 spell 세션) / 학생 답장 배너 학급 토글 연결 / 수정본 버튼 단계 문구 / 예시 온디맨드 클릭 계측 / NotificationBell 링크 `?as=` 보존.

**[★10/15 재판정 — 통과, 판정 종결 (2026-10-15, step626 마감 기록. 10/12 체크리스트 ② 종결)]**
- **수치**: 14일 **529쌍 — 상승 95 / 정체 4 / 하락 1**. 계약 2.0 이후 하락 1건(10/15, 70→65)은 사유 첫 문장·따옴표 인용·"지난 글" 표현 **전부 충족**. **세 유형(고득점 미세 하락+사유 없음 / 미반영 사유 하락 / '유지'라 쓰고 하락) 0건.**
- **단**: 그 1건의 감점 근거가 **신규 문법 오류('놀는게')** = 계약 2.0 **원칙 ③(첫 글에서 지적하지 않은 신규 오류 무감점) 위반**. 현재 무감점 범위 문구가 "기계적 오류(맞춤법·띄어쓰기·문장부호)"라 활용·문법 오류가 빠짐 → **spell 이관(체크리스트 ④): 무감점 범위에 문법·활용 오류 명시.** `lib/prompts.server.js`는 spell 세션 전담, gate-prompts 기대 문구 같은 커밋에서 갱신.
- **첫 글 온도**: 95+ 비율 **3%** · 평균 **77.9**(2주 전 2% · 77.1) — **600 이중 호출 영향 없음.**
- 10/8 블록 관찰 ①(점수역전 6유형 신규 0건)도 이 판정에 포함돼 종결. ②~④·⑤⑥은 계속 관찰. SQL은 계약 1.0 블록의 것 재사용.

**[★spell·메인 갱신 2026-10-08 — 10/8 실사례·게이트 현황·관찰 교체 (이 블록이 8/24 spell 블록·아래 체크리스트 ②③보다 최신)]**
- **10/8 실사례 분석(송림초 5-6 23번, 9회 제출 82→99)**: 1~8차는 내용 소폭 수정, **8→9차만 표기 변경**(띄어쓰기·마침표 추가 + 조사 교정 2곳, 편집거리 2)이었으나 내용 항목 만점 + 네 항목 일괄 ±1(96·92) 패턴 → **spell 608(규칙 (타)(파)) + main 608(changeFacts 포함 판정·notationOnly) + spell 610(판정 순서)으로 차단.** 첫 글 기준점 후함(82)은 서비스 채점 온도 문제로 **별도 사안**(608·610 범위 밖).
- **게이트 현황(10/8)**: gate-korean-rules **174** / gate-prompts **121** / gate-change-facts **20** 전체 PASS. (8/24 119·114 → 605 규칙 4종 170 → 609 치환 174 / 608 (타)(파) 120 → 610 순서 121.) **→ 10/15: korean 200 / prompts 163(622 문체 분포 183·148 → 623 띄어쓰기 200·163) + gate-style-unify 12(624) + gate-peer-share 11(619). → 10/29: gate-korean-rules 200 / gate-prompts 168(spell 637 +5, 640 건수 동일) / gate-change-facts 20 / gate-style-unify 12 전체 PASS. → 10/29 마감: korean 200 / prompts 200(spell 641 +7, 644 +25) / change-facts 20 / style-unify 12 / safety-block 59 / quota-error 19(644 신설) / grading-timing 22(643 신설) / strict-sweep 5(645 신설) 전체 PASS.**
- **관찰(10/15 판정)**: ① 점수역전 6유형 신규 0건 ② 첫 채점 교정 증가(이중 호출)·오교정 신규 유형 ③ 표기만 변경 시 내용 동결 실검증(의심 교정 탭에서 8→9차형 재현 시 내용 항목 직전 점수 유지·맞춤법 항목만 변동) ④ pending 비율(현 3%). **수단 A(미검출 전수조사) 월 1회 재실행 — 다음 11월 초.** **→ 10/15 판정: ① 통과(아래 [★10/15 재판정] 블록). ②~④는 계속 관찰.**
- **10/12~15 spell 추가(622~624)**: 문체 통일이 회차마다 달랐던 원인 = 규칙 11(가) "2/3 이상이면 일관" + 판정 원칙(569)·예외(577)·반말 조항(485)이 기준을 따로 말함 → **서버가 센 [문체 분포]를 사실로 주입하고 프롬프트는 그 값만 따르게**(622). 공백 없는 글의 통째 띄어쓰기 교정에서 단어 삭제·고유명사 분리 → **글자 보존 검사(코드) + [띄어쓰기] 줄(프롬프트)**(623). 622가 만든 옳은 통일 교정이 C-1 스캔에 '문체개입'으로 쌓임 → **styleUnify 표식 + 스캔 제외**(624, SQL 적용 확인 필요). 관찰 추가: ⑤ 10/8 송림초형 통일 교정이 의심 교정 탭에 더 안 쌓이는지(624 SQL 적용 후) ⑥ [띄어쓰기] 줄 이후 공백 없는 글의 고유명사 분리 재발 여부.
- **노출 키 미재발급(사용자 결정)** 기록. 송림초 5-6 23번(반복 제출형, 9회) 학생은 관찰 대상.
- (10/2~10/8 기타) 린트 도입(604) · AI 안전 필터 차단 처리(606·607: 10/2 반곡초·10/6 송림초 PROHIBITED_CONTENT 유실 대응) · 퀴즈 핫픽스(603) · 문체역행 '입이다' 치환(609).

**[★챌린지 접근성 611~614 — 2026-10-08~12 (§1 611~614 블록과 짝)]**
- **전제 정정**: 전국 챌린지는 관리자가 **수시 발행**(매일 아님). 모든 문구에서 "매일" 금지 → 7곳 교체(611), 드라이브 쪽지 초안 폐기(위 전략 블록).
- **목적**: 선생님이 매일 오는 주제 관리 화면에서 전국 주제를 보고·가져가고·자동 받기를 한 번에 켜게. 공유 주제를 고를 때 이미 있는 평가 기준을 재사용해 AI 호출·대기 0.
- **구성**: 611 상단 "🌏 최근 전국 주제" 카드(①가져오기=오늘이면 원클릭 참여/지난이면 일반 주제 폼 채움, ②자동 받기 원클릭=update+즉시 등록) + 홈 배너 원클릭 통일 / 612 "🌏 전국 주제 모음"(지난 주제 폼 채움, AI 0, 같은 제목 confirm) / 613 공유 주제 선택 시 원 주제 기준·설명·최소 글자 수 재사용(AI 0, 운영 설정 복사 금지, topic_copies 추적·원작자 알림·익명 불변) / 614 홈 원클릭 카드 조회를 서버 API로.
- **616~618(10/12~15) 배너 문구**: 제목 "🌏 전국 글쓰기 챌린지"("새 기능" 제거) + 최근 주제 1줄 + **좋은 점 2줄**("✅ 주제를 직접 만들지 않아도 돼요. 새 주제가 나오면 우리 반 주제 목록에 자동으로 들어와요." / "✅ 아이들이 다른 학교 친구들의 잘 쓴 글을 읽어볼 수 있어요 (닉네임으로 소개돼요).") + 회색 마지막 줄 "지난 주제는 주제 관리에서 언제든 가져다 쓸 수 있어요." + 교사 화면 **"발행"→"올라와요"** 전부 교체 + **대시 제거**. 문구만(조건·동작·계측 불변). **실검증은 발행일에(체크리스트 ②).**
- **선행 확인 성과(plan mode ⓐ~ⓖ)**: ⓑ 챌린지 복사본이 학생 "안 쓴 지난 글"에 쌓이던 문제 수정(반 누군가 제출하면 청소를 피해 안 쓴 학생에게 남던 경로) / ⓓ 지난 주제에 source_supply_id를 붙이면 생기는 충돌 6종(유니크·청소 삭제·마감 동결·랭킹 풀 혼입·날짜 기준 혼재·공개 취소 삭제) 확인 → 지난 주제는 일반 주제로 분기 / ⓔ topics RLS(top_select)로 교사가 공급 원본·타 교사 주제를 못 읽음 → 서버 API 2개(`supply-list`·`topic-source`, 안전 컬럼만) / ⓐ ON 직후 오늘 발행분 즉시 복사됨(교사 홈 lazy adopt)을 카드 ②도 동일하게.
- **발견**: step477 교사 홈 원클릭 카드가 공급 원본을 클라이언트에서 직접 읽어 **RLS로 0행이었을 가능성**(실측 불가 — 교사 토큰 없음, 정책 텍스트 근거). 614에서 서버 API로 전환. 그동안 카드가 떴다면 SQL Editor로 넣은 별도 정책이 있다는 뜻이고 전환 결과는 같음.
- **★기준선(10/8)**: 자동 받기 ON **6/278(2.2%)**, 공유 주제 가져가기(topic_copies) **2주 16건** → **10/22 재측정**(같은 SQL). **→ 10/28 재측정 결과는 §13 맨 위 [★10/28 재측정] 블록**(ON 8·가져가기 16·글 모음 켠 반 5·열람 95).
- **실검증 대기(오늘 발행분 있는 날 6975)**: 교사 홈 "🌏 오늘의 전국 글쓰기 챌린지" 카드 노출(614) / 주제 관리 카드 ② → 설명 "✓ 앞으로 새 전국 주제가…" + 학급 설정 토글 체크 + 오늘 발행분 🌏 복사본 즉시 등록 / 이미 등록이면 "✓ 이미 등록된 주제예요" / B 가져오기 → 폼 채움·Vercel `/api/ai` rubricGen 0 / C 공유 주제 선택 → 즉시 채움·안내 1줄·원작자 알림 도착 / 학생 "안 쓴 지난 글"에 🌏 0개.
- 후속 소형: 관리자 온보딩 깔때기 배열에 'challenge_topics_card' 미포함(라벨만 있음) — 집계 필요 시 추가.

**[AI 안전 필터 처리 606·607 — 2026-10-02~06]**
- **사건**: 10/2 반곡초·10/6 송림초 PROHIBITED_CONTENT 차단으로 글 유실. **10/2 건은 멀쩡한 상상 글(구글 오판)**로 확인 — 학생 잘못 아님.
- **발견**: 차단이 SDK에서 throw 없이 빈 텍스트로 돌아와 "JSON 파싱 실패→응답지연"으로 **오분류돼 묻혀 있었음**(관리자 오류 탭에서 안 보임).
- **처방(606)**: detectSafetyBlock(blockReason·finishReason SAFETY/PROHIBITED_CONTENT/BLOCKLIST/SPII) → 422 AI_SAFETY_BLOCKED 즉시(재시도·폴백 0, 키·시간 낭비 0) / 차단 시 **점수 없이 저장**(total_score null + graded_with_model='safety_blocked', `lib/safetyBlock.js`) / 학생 비난 없는 보라 안내("AI가 이 글을 평가하지 못했어요. 글이 잘못된 게 아니라 AI 쪽 사정이에요. 선생님께서 직접 봐주실 거예요.") / 담임 종 알림(create_notification) / 교사 제출물 🟣 "AI 평가 없음(필터)" 칩 / 관리자 분류기 '🟣 AI 안전 필터'(무시 가능, `lib/errorClassify.js` 추출). **607**: 랭킹·통계·성장 그래프·생기부가 점수 null 행 제외(0점 왜곡 방지).
- **SQL**: `step606-safety-blocked-nullable.sql` 적용 완료(§5). 게이트 gate-safety-block 56.
- **실검증**: 다음 실제 차단 건에서(재현 불가). 관리자 오류 탭에 🟣 라벨 등장 + 학생 화면 안내 카드 + 담임 종 알림 확인.

**[퀴즈 회귀·린트 603·604 — 2026-10-02]**
- 10/1 19:44~10/2 09:07 학생 퀴즈 전면 불능(598 회귀: ruleKeys 변수명 교체 누락 — **빌드는 통과, 실행 때 터짐**) → 603 핫픽스 → 604 ESLint 도입(.eslintrc no-undef error, `npm run lint`; next.config `ignoreDuringBuilds=true`라 Vercel 빌드는 안 막음).
- **교훈: UI 커밋은 빌드 통과만으론 부족하다. 화면을 열어봐야 한다.**(verify-ui-change 스킬 + 6975 실검증 원칙 재확인)
- 린트가 찾은 **실제 버그 1건 미수정**: `pages/teacher/students.js` clearSelection 스코프(JSX 안 정의를 핸들러에서 호출 → 일괄 숨김/복원이 **성공인데 "실패" alert**). **백로그 소형(체크리스트 ⑥)**. 나머지 Error 1건(StudentLoginInfoCard rules-of-hooks)·Warning 123건은 기존 코드, 보고만.

**[★우리 반 글 모음 1단계 — 완료 619~621 + 열람 계측 625 (2026-10-12~15, §1 616~625 블록과 짝)]**
- **원 요청**: 교사 "다른 반·학교 글 보고 싶다" + 학생 또래 글로 자기 피드백. **근거**: 동의서 4조 "공유를 선택한 글"(교사의 켜기=선택). 동의 미완료 학생 글은 어떤 경우에도 제외(realname 공백이면 후보에서 탈락).
- **구현(확정 설계 그대로)**: 주제별 **자동 상위 5편**(attempt≤2 최고점·동점 선착) + 교사 추가/제외(`peer_share_overrides`) / **점수 기본 숨김**(학급 설정 "친구 글에 점수도 보여주기") / 학생은 **제출 후 열람**(본인 제출 없으면 locked) / **닉네임만**(응답에 student_id·실명·submission_id 없음) / 켜기는 학생 글 보기 화면 **원클릭 카드**(채점 글 5편 이상일 때, 끄기는 학급 설정) / 학생 "🙋 선생님께 알리기"(type 'message' 재사용, 세션 1회). 선정 규칙은 서버 단독(`lib/peerShareSelect.js`, gate-peer-share 11). 엿보기는 읽기 전용(버튼 비활성·배지).
- **SQL**: `step619-peer-share.sql` **10/12 적용 완료**. `step625-peer-share-views.sql`(열람 계측) **10/15 적용 완료**.
- **계측(625)**: 학생 list 응답에 글이 1편 이상 실릴 때(= 카드가 실제로 뜰 때) `peer_share_views`에 (class_id, topic_id, KST 날짜) 1행. 학생 ID·본문·점수 없음. OFF·locked·0편 응답은 기록 안 함 → **열람 수 = "친구 글 카드를 본 횟수"**(제출 직후·재진입·글 기록 상세 각 1회). 관리자 홈 타일 아래 "📚 우리 반 글 모음: 켜진 학급 N · 최근 7일 열람 M".
- **⚠️발견(백로그 ⑤, 잊지 말 것)**: step147 `sub_select` RLS가 **같은 반 글 전체를 학생에게 열어 둔 상태**(학생 랭킹이 같은 반 제출을 직접 읽는 구조라 남긴 것). 이 API는 본문을 숨기는 장치가 아니라 **열람 조건 강제·선정 단일화**다. 조이려면 **학생 랭킹을 서버 집계로 먼저 이전**한 뒤 sub_select를 본인 행(+교사·admin)으로 좁힌다. 순서를 뒤집으면 랭킹이 깨진다.
- **실검증 결과**: **10/15 미실시**(SQL은 적용됨) — 엿보기(보기: 교사 켜기 카드·상태 줄·추가/빼기 배지) + 본인 반(누르기: 학생 제출 후 카드·알리기 종 알림·관리자 열람 숫자 +1)로 확인. 학생 쪽은 633 학생 엿보기로도 가능. 체크리스트 ①에 포함.
- **후순위**: 2단계 전국 갤러리 · 3단계 학급 주제 교차(다른 반 주제 가져오기와 결합).

**[★12/8 구글 78분 장애·15편 방치 + step693]** (로컬 커밋 뒤 15시 이후 push)
- **사고(12/8)**: 11:55~13:13(78분 이상) 구글 AI가 거절(503)하거나 응답 없이 멈췄다(분당 한도 429는 하루 1건). 그 사이 [제출] 23번 중 바로 채점 1번, 글 먼저 저장 21번, 결과 못 받음 1번. 보류 전환은 정상 동작(오류창으로 끝난 시도 없음, 같은 학생의 반복 누름 1번뿐). **점수 없이 받아 둔 글 15편(도덕초 6-5 11편, 송림초 5-6 4편)이 2시간 넘게 방치**됐다. 이유: 나중 채점은 학생 화면이 켜져 있을 때만 돌고(글 주인 토큰 필요), 화면은 30회(약 15분)만 묻고 조용히 멈추며, 점심 뒤로 아무도 그 화면을 열지 않았다. failed로 굳은 글 0(그렇게 바꾸는 코드가 없다). 학급 60초 4건 상한은 원인이 아니었다(막힌 횟수는 기록에 남지 않는다).
- **경보는 1회(12:02:46, 2종)**. 검사가 [제출]을 누를 때만 돌아서, 마지막 누름(12:32:17)이 30분 간격 안이었고 그 뒤로는 누름이 없었다. 운영 보고 "채점 실패 183번"은 대부분 서버의 자동 재시도였다(눌렀을 때 26, 다시 시도 157).
- **12/2 두 의견 판독**: sch5618 "맞춤법을 바꿔도 제출이 안 된다"는 담임이 켠 "수정본 변화 필수"(`require_rewrite_change`)에 막힌 것(90% 이상 같고 길이 차이 7% 미만). 의도된 설정이다. 비교 대상은 처음 글이 아니라 바로 앞 글. sch5620 "맞춤법을 안 알려줘요"는 그 수정본의 교정이 0건이었고 화면에 아무 말이 없었다.
- **693 ① 교사 "한 번에 채점"**: `components/PendingGradeBatch.js`를 학생 글 보기(`pages/teacher/submissions.js`)의 주제 목록과 주제 화면에 둠. 그 반의 pending·failed 글을 기존 재평가(`lib/regrade.js regradeSubmission`, 서버 type 'regrade')로 오래 기다린 글부터 채점. 순서·상한·멈춤은 `lib/pendingBatch.js`(반마다 60초 4건, 구글 거절·시간 초과가 2번 이어지면 멈추고 "구글 AI가 아직 바빠요. 잠시 뒤 다시 눌러 주세요.", 하루 한도면 바로 멈춤, 다른 이유는 그 글만 건너뜀). 채점 전에 `grade_claimed_at`을 적어 학생 화면의 자동 채점과 겹치지 않게 하고 그쪽 상한 계산에도 들어간다. 대기 글 0이면 안 보이고, 엿보기·열쇠 없음이면 안 그린다. **주의: 재평가 경로는 수정본도 한 편의 글로 채점한다(앞 글과 견주지 않음). 메인 고정도 아니라 보조 모델로 넘어갈 수 있다(그 글은 `is_fallback_graded`).** 글마다 있는 [이 글 다시 평가]는 조건 없이 그려져 대기 글에도 보인다(코드 확인).
- **693 ② 관리자 [지금 채점하기]**: 운영 보고 카드 "자세히 보기" 안 "아직 점수를 기다리는 글" 줄 아래. 같은 컴포넌트(전 학급, 시험 반 제외). 관리자는 `/api/ai`에 classId를 넘겨 그 글의 학급 열쇠로 부른다(이미 있던 서버 동작, `resolveApiKey`). 새 서버 경로 없음. `regradeSubmission`에 `opts.classId` 전달과 실패 `code` 반환만 더했다.
- **693 ③ 학생 대기 안내**: 30회를 다 쓰면 "아직 점수가 나오지 않았어요. 이 주제를 다시 열면 이어서 채점해요. 급하면 선생님께 말해 주세요."로 바뀐다(`lib/gradeDefer.js POLL_STOPPED_TEXT`, `components/GradePendingBadge.js`). 횟수·간격 불변.
- **693 ④ 경보**: `pages/api/grade-backfill.js`가 자동 재시도 실패(ai_failed) 때도 `runOpsAlertCheck`를 응답과 따로 부른다. 1분·30분 제한 그대로.
- **693 ⑤ 운영 보고**: "채점 실패" 아래 "학생이 눌렀을 때 실패"·"서버가 대신 다시 시도하다 실패" 두 줄(`lib/opsReport.js splitGradeFailures`, 오류 시각이 그 학생의 제출 시도 안이면 눌렀을 때, 밖이고 먼저 받아 둔 글이 있으면 다시 시도). 저장 키 `gradeErrorsPress`·`gradeErrorsAuto`·`gradeErrorsPressMaxClass`. 합계 키와 **판정 기준(`OPS_RULES`)은 그대로**. 692 이전 보고에는 두 줄이 안 나온다. **판정 기준 제안(미적용, 사용자 결정 대기)**: 채점 실패 기준을 "눌렀을 때 실패"에만 적용(노랑 10 → 5, 빨강 60 또는 한 반 30은 그대로), 보류는 빨강 30 → 15, 한 반 15 → 10. 11/8~12/8에 대 보면 판정이 바뀌는 날이 없다(11/09 🟡 42번·한 반 14, 11/10 🔴 189번, 12/8 🔴 보류 24편·한 반 16). 다시 시도 실패는 판정에 넣지 않는다.
- **693 ⑥ 다른 AI 확인**: `lib/aiProbe.server.js`(+순수 `lib/aiProbe.js`). 부르는 곳은 `pages/api/grading-attempt.js`의 done(path 'deferred') 한 곳, 응답과 따로. 같은 학급 열쇠로 다른 AI에 고정 질문 한 줄을 보내 성공·걸린 시간만 `ai_probes`에 적는다. 전체 5분 1회(인스턴스 기억 + 표의 마지막 기록), 20초 제한, 본문 미전송, 채점에 안 씀. **`pages/api/ai.js` 미접촉.** 운영 보고 "빠르고 잘 됐나요"에 "구글이 바빴던 때 다른 AI는 N번 중 M번 됐어요"(기록이 있을 때만). **사용자 몫 SQL: `migrations/step693-ai-probes.sql`. 적용 전에는 확인 질문을 보내지 않는다.** (나) "조언 먼저"는 이 기록을 본 뒤 결정.
- **693 ⑦ 학생 문구**: 교정이 0건이면 "내 글 보기" 옆에 "맞춤법 틀린 곳을 찾지 못했어요"(맞춤법 검사가 pending·skipped인 첫 글에는 안 붙임). 변화 검사 안내 두 곳의 "처음 글이랑" → "바로 앞에 낸 글이랑". 기준 수치 불변.
- **모델 점검(12/8, 구글 공식 문서 조회)**: 코드가 부르는 모델은 `gemini-3.1-flash-lite`(메인)와 `gemini-3-flash-preview` 둘뿐. 12/1에 정리된 모델(`gemini-2.5-pro`·`gemini-2.5-flash`)을 부르는 곳은 없다. **`gemini-3.1-flash-lite`는 지원 종료 예정일이 2027-05-07(가장 이른 날짜, 대체 `gemini-3.5-flash-lite`)**. `gemini-3-flash-preview`는 종료일 미정(대체 `gemini-3.6-flash`). `gemini-3.5-flash-lite`는 종료일 없음. 5월 전에 메인 교체 시험이 필요하다(3.5 Lite는 step599 맞춤법 전용 검사에서 탈락한 모델).
- **게이트**: gate-pending-batch 49 신설(총 27종), gate-ops-report 200 그대로. build 통과. **실제 브라우저 시연 없음.**
- **계획만 유지**: (가) 화면이 꺼져도 서버가 채점(선행: 학생 토큰 없이 채점하도록 채점 본체 추출, 크론은 `vercel.json`에 하루 1번짜리뿐), (나) 메인 거절 시 조언 먼저.
- **694(12/8, 판정 기준 재조정. 로컬 커밋, push는 사용자가 "push 해 줘" 할 때)**: `OPS_RULES.gradeErrors`는 "학생이 눌렀을 때 실패"만 센다(노랑 10 → 5, 빨강 60 또는 한 반 30 그대로). `deferred`는 빨강 30 → 15, 한 반 15 → 10(노랑 5 그대로). "서버가 대신 다시 시도하다 실패"는 판정에서 뺐다. `judgeInputsOf`는 `gradeErrorsPress ?? gradeErrors`(가르기 전 보고는 합계). 사유 문장 "학생이 제출을 눌렀을 때 채점 실패가 N번 있었고, …". 색 표시는 "학생이 눌렀을 때 실패" 줄로 옮김. **저장된 43행(10/26~12/8)에 대 보면 10/27 하루만 초록 → 노랑**(채점 실패 7번·한 반 5번). 11/9~12/8 30일은 그대로. DB의 10/27 저장 판정은 초록 그대로라 카드 색(저장 값)과 사유(다시 계산)가 그날만 어긋난다. 고치려면 `update ops_reports set verdict = 'yellow' where report_date = '2026-10-27';`(사용자 결정). 게이트 gate-ops-report 200 → 206. **즉시 경보 기준(`ALERT_RULES`)은 그대로, 제안만**: 10분 채점 실패 10번·한 반 5번을 눌렀을 때 실패만 세게 바꾸는 안.
- **체크리스트 추가(12/8)**: **메인 모델 `gemini-3.1-flash-lite` 지원 종료 예정 2027-05-07.** 그 전에 교체 시험이 필요하다. 후보 3.5 Flash Lite는 점수가 평균 6점 후했고 맞춤법 검사에서 탈락한 모델이다(step599). 프롬프트 조정이 따르면 `lib/prompts.server.js`(spell 전담)에 걸친다.
- **계획(구현 금지): 한 번에 채점이 수정본을 평소 방식으로 채점하게 하려면** 채점 본체를 학생 토큰 없이 부를 수 있게 빼야 한다. 지금 수정본 채점(`rewriteGrading`)은 `pages/api/ai.js`가 호출자 토큰의 user_id로 바로 앞 글을 찾고(`fetchPrevGrading`) 호출자 학급의 열쇠를 쓴다. 그래서 담임·관리자 토큰으로는 그 학생의 앞 글을 찾지 못한다. (가) 화면이 꺼져도 서버가 채점의 선행 작업과 같은 일이다(`lib/grading.server.js` 추출, 11/19 블록 ①). 12/8 보고 4절에 크기·위험.
- **694 뒤(12/8)**: 694는 16:00 push 완료(`97ef837`). 사용자가 step693 SQL(`ai_probes`) 적용, 10/27 저장 판정을 노랑으로 update.
- **695(12/8, 즉시 경보 기준. 로컬 커밋, push는 사용자가 말할 때)**: `ALERT_RULES.grade_fail`은 "학생이 눌렀을 때 실패"만 센다(10분에 10번·한 반 5번 → 5번·한 반 3번). `lib/opsAlert.server.js countRecent`가 `splitGradeFailures`로 자동 재시도 실패를 뺀다(가르기 재료: 최근 30분 제출 시도, 하루 안에 받아 둔 글). 새 경보 `stale`: 15분 넘게 점수를 기다리는 글이 지금 5편 이상이면 "🚨 경보: 점수를 오래 기다리는 글이 있어요"(시험 반 제외). 검사는 [제출] 누름과 자동 재시도 실패(693) 두 곳에서 돈다. 보류 5편·못 받음 경보와 30분 1회 제한은 그대로. 게이트 gate-ops-report 206 → 213. 대기 글이 남아 있는 동안에는 검사가 돌 때마다(30분 간격으로) 다시 간다.
- **695 뒤(12/8)**: 695는 16:14 push 완료(`835572a`).
- **696(12/8, 대기 글을 평소 방식으로 채점. 로컬 커밋, push는 사용자가 수업 밖 시간에 말할 때. push 뒤 사용자가 시험 반 확인 절차를 직접 한다)**
  - **서버 내부 표식**: `pages/api/ai.js`가 `req.internalSubject = { userId, classId, before }`를 읽는다. `req.internalBackfill === true`와 함께, 채점 2종(grading·rewriteGrading)에만, 학생 id와 학급 id가 둘 다 있을 때만 켜진다. 요청 본문(req.body)에서는 읽지 않는다. 켜지면 토큰 확인을 건너뛰고 그 학급의 열쇠(`resolveSubjectKey`)를 쓰며, 앞 글 찾기·점수 역전 기록·오류 기록의 주인은 그 학생이다. 새 줄은 전부 표식 조건 안. 기존 줄은 7곳의 모양만 바뀜(함수 인자 기본값 2곳, 토큰 없음 판정에 `&& !internalSubject` 1곳, 열쇠 조회를 갈라 부르는 1곳, 호출 인자 3곳).
  - **앞 글 찾기**: `fetchPrevGrading`에 `before`가 있을 때만 "그 글보다 먼저 낸 글"로 좁힌다(대기 글을 나중에 채점하므로). 학생이 직접 제출하는 길은 before가 없어 종전 조회 그대로. 12/8 조회로는 나중 글이 먼저 채점된 실제 사례 0건(받아 둔 글 39편). **학생 화면의 자동 채점(`pages/api/grade-backfill.js`)에는 이 조건이 없다(사용자 결정으로 미접촉).**
  - **새 서버 경로 `pages/api/grade-pending.js`**: POST { accessToken, submissionId }. 권한은 그 학생 반의 담임 또는 관리자(학생은 403). pending·failed 글만. 선점 90초와 학급 60초 4건 상한은 자동 채점과 같은 함수. 첫 글은 grading(맞춤법 전용 검사 포함), 수정본은 rewriteGrading, 메인 모델만. 저장은 `lib/gradeRow.js` 보정·필드로 대기일 때만. re_graded_at·이전 점수 백업 없음. 학생에게 "✅ 기다리던 점수가 나왔어요" 알림. 실패하면 reason 'ai_failed'와 혼잡 표식(code)만 돌려주고 경보 검사를 부른다.
  - **버튼**: `components/PendingGradeBatch.js`가 재평가 대신 이 경로를 글마다 부른다. 화면은 글 id·저장 시각만 읽는다(본문을 받지 않는다). 학급 상한 답이면 15초 쉬고 같은 글을 다시(6회까지). 관리자 카드는 시험 반 대기 글을 따로 세어 회색 **[시험 반 N편 채점하기]**를 따로 보여 준다(운영 수치에는 넣지 않는다). 693의 `lib/regrade.js` classId 전달은 남아 있지만 이제 이 버튼은 쓰지 않는다([이 글 다시 평가]·[전체 다시 평가]는 종전 재평가 그대로).
  - **게이트 `scripts/gate-grade-internal.js` 38건(신설, 총 28종)**: 채점 서버를 가짜 DB·가짜 구글(`scripts/gate-stubs/`, node 모듈 끼워 넣기)로 실제로 돌려 구글에 보내려던 글자를 가로챈다. ① 옛 길(학생 토큰)과 새 길의 프롬프트·모델 설정·열쇠가 글자 단위로 같다(첫 글 2번 호출, 수정본) ② 본문으로는 표식을 켤 수 없다(401, 다른 학생 토큰이면 자기 열쇠·자기 글) ③ 표식 없는 길의 프롬프트와 응답이 BASE 커밋(`835572a`)의 ai.js와 같다 ④ 새 길은 먼저 낸 글만 앞 글로 잡는다 ⑤ 권한·대기 글만·저장 필드·메인 모델만. **ai.js의 채점 재료를 의도적으로 바꾸는 커밋에서는 게이트의 BASE를 그 직전 커밋으로 옮긴다.** 게이트가 잠깐 쓰는 `.gate-tmp/`는 .gitignore.
  - **시험 반 확인 절차(사용자, push 뒤)**: ① 시험 학생으로 첫 글 제출(점수 확인) ② 수정본에 `#보류시험`을 넣어 제출, 노란 카드가 뜨면 20초 안에 탭 닫기 ③ 운영 보고 → 자세히 보기 → [시험 반 1편 채점하기] → "1편 중 1편 채점했어요." ④ 그 글에 점수, 교사 화면에 "🔄 재평가" 시각 없음, 보조 모델 배지 없음 ⑤ Vercel 로그 `[rewrite-facts] prevEssay NNN자` ⑥ `#보류시험`이 든 첫 글로 한 번 더(맞춤법 밑줄이 평소처럼).
  - **(가) 화면이 꺼져도 서버가 채점**은 이 표식을 그대로 쓰면 된다. 남은 일은 몇 분마다 깨우는 장치(크론은 `vercel.json`에 하루 1번짜리뿐)와 학급별 상한.
- **⚠ 번호 중복(12/8 병렬)**: 696은 두 개다. spell `fa45871`(존댓말 청유형 분류)와 main의 이 커밋(대기 글 평소 방식 채점). 697은 spell `1af1b84`(문체역행 판정을 문장 조각 단위로). main 696은 그 둘 위에 rebase해서 올렸다(파일 겹침 없음). 게이트 gate-grade-internal은 38건(다른 세션 커밋에 깨지는 "BASE 뒤로 파일 불변" 검사 1건을 뺌).
- **다음 번호 = 702.** (700 혼잡 알림 띠, 701 서버 자동 채점은 §1 696~698 블록 아래에 적었다. 둘 다 로컬 커밋, push 대기. 적용 대기 SQL `migrations/step701-grade-sweeps.sql`) (698은 styleUnify 청유형 정합 `75ef6fd`, 699는 그 기록 문서 커밋. §1 696~698 블록)

**[★11/25 매일 운영 보고서 + 즉시 알림]** (step688. 로컬 커밋, push는 사용자가 "push 해 줘" 할 때)
- **무엇**: 관리자 화면 맨 위 "📋 오늘 운영 보고" 카드(`components/OpsReportCard.js`). 매일 06:00 UTC 크론(`pages/api/cron-ops-report.js`, Hobby 가정이라 15:00~15:59 KST 사이 실행)이 전날 15:00~당일 15:00 구간을 집계해 `ops_reports`에 날짜당 1행으로 덮어쓴다. 집계·판정·문장·화면 구성은 전부 `lib/opsReport.js`(순수, import 없음), 자료 읽기는 `lib/opsReport.server.js`. 시험 반 6975 제외, 본문·실명 미조회.
- **판정 기준(`OPS_RULES`)**: 채점 서버 오류 10/60건(한 학급 30건), 1분 넘음 3건+2% / 10건+5%, 95% 대기 40초/90초(시도 30건 이상), 못 받음 5/10건(한 학급 3/5건), 보류 5/30건(한 학급 15건), 15분 넘은 pending·채점 실패 1/10건, 호출 추정 80/100%. 10/27~11/24 실제 수치에서 11/03·11/05·11/10만 🔴, 11/04·11/09만 🟡(게이트에 고정).
- **⚠ 추정값, 12/9 무렵 재조정**: 못 받음(`open`)과 보류(`deferred`) 기준은 과거 사고로 맞춰 보지 못했다(못 받음 자료는 11/11부터, 보류는 그때까지 2건). 즉시 알림 기준(`ALERT_RULES`: 10분에 채점 오류 10건 또는 한 학급 5건, 보류 5건, 못 받음 5건 또는 한 학급 3건)도 같은 이유로 추정값이다. 2주 쌓인 보고를 보고 다시 맞출 것.
- **즉시 알림**: `pages/api/grading-attempt.js`의 start에서 `runOpsAlertCheck`(기다리지 않음, 던지지 않음, 인스턴스당 1분에 1회). 같은 제목 알림이 30분 안에 있으면 건너뜀. 보내기는 `lib/opsAlert.server.js sendOpsAlert` 한 함수(관리자 notifications, 유형 'message'). 이메일은 이 함수 안에 붙인다. `pages/api/ai.js`는 건드리지 않았다. 그래서 알림은 오류가 기록된 순간이 아니라 그 뒤 누군가 [제출]을 누른 순간에 나간다.
- **셀 수 없는 것**: 맞춤법 퀴즈(기록 없음), 예시 작품 열람(만든 건수만), 학급별 구글 호출(추정: 누른 횟수 + 첫 글 수, 미국 서부 하루 단위), DB 한도(무료 500MB 가정 `DB_LIMIT_BYTES`).
- **사용자 몫**: `migrations/step688-ops-reports.sql` 적용(표 + `ops_db_size()` 함수). 11/25 커밋 시점에 미적용. 적용 전에는 카드가 "보고를 불러오지 못했어요"를 띄운다. 적용 뒤 지난 30일은 카드 "자세히 ▸" 안 [빈 날짜 채우기]로 채운다(없는 날짜만, 누계·쌓인 수는 비움).
- **689(11/25)**: ① 관리자 [알림 시험 보내기](카드 오른쪽 위). `admin-ops-report`의 `test_alert`가 `sendOpsAlert`로 "[시험] 🚨 운영 알림: 알림이 잘 오는지 보는 시험이에요"를 관리자에게 보낸다. 30분 간격 검사를 타지 않고, 제목이 달라 실제 알림의 중복 판정과 서로 막지 않는다. 카드 붉은 띠는 제목에 "🚨 운영 알림"이 들어간 최근 30분 알림을 잡는다 ② 의견을 보낸 사람 역할로 나눔(`feedbackStudent`·`feedbackTeacher`, 새로 온 것도 `newFeedbackStudent`·`newFeedbackTeacher`). 계정이 지워져 역할을 모르는 의견은 학생 쪽에 센다. 11/25 기준 답 없는 학생 의견 80, 교사 의견 2.
- **체크리스트(보류)**: 맞춤법 퀴즈 사용 기록. 지금은 퀴즈가 푼 기록을 남기지 않아 보고 5번이 "기록 없음"이다. 세려면 `pages/student/quiz.js`에 기록 한 줄이 필요하다(학생 화면 수정이라 별도 승인 필요, spell 전담 파일과 무관). 11/25 사용자 결정으로 보류.
- **게이트**: `node scripts/gate-ops-report.js` 152건. 판정 기준을 바꾸면 DAYS 기대값도 같은 커밋에서 고친다.
- **690(11/25)**: step688 SQL 적용 확인(사용자, DB 207MB). 지난 30일 보고(10/26~11/24) 30행을 로컬에서 채움(source backfill, 빨강 11/03·11/05·11/10, 노랑 11/04·11/09). 9번 DB 용량 설명에 "한도 500MB는 가정값" 문구. 게이트 153.
- **691(11/25)**: 운영 보고 카드 용어·가독성 전면 정리(표시만. `OPS_RULES`·집계·`ops_reports` 구조 불변). 화면 글자는 전부 `lib/opsReport.js`의 `sectionsOf`·`headlineOf`·`displayLines`가 수치로 조립한다. **저장된 `lines`와 `metrics.reasons`는 옛 용어일 수 있어 화면이 읽지 않는다**(판정은 `judgeFromMetrics`가 같은 규칙으로 다시 계산해 새 사유 문장을 얻고, 저장된 판정과 같음을 게이트와 저장된 30행으로 확인). 옛 보고에 글자로 박힌 주간 "새로 생긴 일"만 `modernize`로 바꿔 보여 준다. 말: 학급 → 반, 교사 → 선생님, 반은 곳·사람은 명·글은 편·시도는 번. 값 없는 줄은 숨기고 "지난 날짜라 남아 있지 않은 값은 숨겼어요". 0은 흐리게, 판정에 걸린 값은 색. 부분 순서와 제목은 질문형 9개. 맨 위 버튼은 [🔄 최신으로 새로 고침] 하나, "빠진 날 채우기"·"경보가 잘 뜨는지 확인하기"는 자세히 보기 맨 아래. 경보 제목은 "🚨 경보: ..."와 "[연습] 경보가 잘 뜨는지 확인하는 중이에요"(빨간 띠는 제목에 "경보"가 든 최근 30분 알림). 오류 종류는 종류 이름만 저장돼 있어 `errorHumanize`의 건별 번역은 쓸 수 없고 같은 말투의 종류 이름표(`ERROR_TYPES`)를 뒀다. 게이트 188(영어·개발 용어 0개 검사 포함).
- **692(11/25)**: 카드 문구 마무리(표시만). 앞면 라벨은 오늘이면 "오늘 쓴 글", 지난 날짜면 "쓴 글"(`headlineOf(m, isToday)`). 앞면 셋째 문장은 0인 항목을 빼고 있는 것만, 모두 0이면 "채점 실패나 결과를 못 받은 경우는 없었어요." "어디서 시간이 걸렸나"는 표 하나(줄 형식 `{ table }`). 오류 이름 "학생에게 보인 AI 오류"·"서버에서 난 AI 오류". "합계", "채점 실패가 가장 많았던 반", "오류가 몰린 반(모든 오류를 합친 수)". 고친 뒤 점수의 비교 대상은 처음 글이 아니라 **바로 앞 글**(attempt-1)이라 설명을 "바로 앞 글"로 통일. 게이트 200.
- **다음 번호 = 693.**

**[★11/19 기준 이어갈 순서]** (step687. 688은 바로 위 11/25 블록)
- **상태**: 676~680은 11/18 13:01 push 완료(origin/main `924340e`). push 뒤 30분 관찰 깨끗(auth_bounce 0, 결과 못 받음 0, 오류 기록 2건은 구글 AI 60초 초과 1건이 보류 저장으로 넘어간 것). **681·683~687은 로컬 커밋만**(push는 사용자가 "push 해 줘" 할 때). 682 번호는 비어 있다(파일 이름을 684로 맞춤).
- **인덱스(681, 사용자가 11/18 13:10경 적용 완료)**: `migrations/step681-submissions-indexes.sql` 4개 + analyze. 적용 직전 seq_scan 137,709 / seq_tup_read 2,791,172,513 / idx_scan 49,001. 적용 뒤 3분 seq_scan +1, idx_scan +196. **할 일: 다음 수업일 오전 수업 뒤 "그 밖" 구간·서버 밖 시간(wait_ms − server_ms)·진짜 대기 95%·가장 오래를 인덱스 전(11/11~11/18 오전)과 비교 보고.** 조회 SQL은 11/18 보고(②)에 있다: 날짜별 percentile_cont, 시험 반(f0b64c29…) 제외.
- **683 학생 홈**: 틀 먼저(`components/StudentHomeFrame.js`) + 조회 5단계 → 3단계(`SUB_VIEW_COLS`로 오늘 주제들의 내 글을 한 번에) + 오늘 주제 카드 4칸만 기기에 적기(`lib/homeCache.js`, 키에 학생 id·날짜, 진입 때 남의 것·지난 날짜 삭제, 로그아웃 4곳 삭제, 엿보기·?topic= 미사용). 게이트 gate-home-frame 47.
- **684 제출 저장 구간**: 버튼 "채점이 끝났어요. 글을 저장하고 있어요." → 5초 넘으면 느림 안내 → 실패·20초 초과면 [저장 다시 시도](채점 재호출 없음, 다시 시도 전 같은 회차 글 존재 확인). 저장은 `insertGradedRow` 한 곳, 뒤 처리는 `saveGradedFirst`·`saveGradedRewrite`(순서 불변). 측정: `precheck_ms`·`save_ms`. **적용 대기 SQL: `migrations/step684-attempt-client-timing.sql`(컬럼 2개. 없어도 제출·시도 기록은 그대로 된다).** 관리자 "⏳ 구간별 시간"에 두 줄. 제출 전 조회는 wait_ms에 들어 있지 않다(시도 시작 기록보다 앞). 게이트 gate-save-stage 52. 남은 위험: 20초 제한에 걸린 저장이 다시 시도의 확인 조회보다 늦게 성공하면 같은 회차 2행이 될 수 있다(드묾, 종전의 "오류 뒤 다시 누름"과 같은 종류).
- **685 교사 홈**: 학생 수·주제 수·오늘 제출 수 조회 실패를 0과 구분(`known`·`homeFail`). 모르면 배너·첫 설정 안내·다음 걸음 카드를 판정하지 않고 "–"와 실패 안내. gate-load-retry 60.
- **686 알림**: `lib/notify.js sendNotification`으로 14곳 통일, 실패는 error_logs `notify_fail`(유형·오류 문구만). 교사 코멘트 추천 조회에 학급 학생 id 조건. 게이트 gate-notify 22. **사용자 몫 SQL: `create_notification`의 교사 → 자기 반 학생 분기 유형 목록에 'rewrite_allowed' 추가**(본문은 사용자가 보유. 적용 뒤 error_logs에 notify_fail(rewrite_allowed)가 더 생기지 않는지 확인). 참고: p_recipient = 호출자 본인이면 무조건 허용이라 grammar_done은 거절 대상이 아니다.
- **RLS**: 계획만(11/18 보고 ③: auth.uid() 포장, is_my_classmate → my_classmate_ids() 한 번 계산, 시험 16종). 인덱스 효과를 하루 본 뒤 결정. 구현 금지 상태.
- **화면 확인이 안 된 것**: 683~686 전부 실제 브라우저 시연 없음. 확인 항목은 `_last-report.md`(11/19) "확인할 것".
- **다음 번호 = 688.** (688은 운영 보고서가 썼다. 위 11/25 블록 참고)

**[★11/18 기준 이어갈 순서]** (step678. 아래 11/11판보다 이 블록이 최신)
- **지금 상태**: 로컬 main에 676(`e92e5f5`)·677(`59453f8`)·678(이 문서) 커밋. **push는 11/18 15시 이후**(수업 시간 배포 금지). push 전 `git pull --rebase`, 일반 push만. 적용 대기 SQL 없음. 채점 보류 전환은 전 학급 켜짐 그대로.
- **676**: 관리자 "학생 글 0건" 수리. 원인은 step674의 시험 반 빼기 조회 2건(submissions와 profiles inner join 세기)이 8초 제한을 넘긴 것 + 조회 error를 안 보고 빈 목록으로 표시한 것. 시험 반 사람 id로 직접 세기(같은 값, 2.25초 → 0.13초), `lib/loadRetry.js` retryOnce(실패 시 0.8초 뒤 1회), `components/LoadFailNotice.js`("불러오지 못했어요. 다시 시도해 주세요." + [다시 시도]), 관리자 첫 묶음·학생 글·탭 목록 4곳 적용. `components/InfoTip.js`(ⓘ를 올리거나 누르면 설명, 화면 기준 위치)와 진짜 대기 표 문구 7개. 게이트 gate-load-retry 26, gate-test-student 53.
- **677**: ⓐ `lib/netRetry.js` 인터넷 끊김(fetch가 던짐)만 2.5초 뒤 1회 재전송(`lib/aiClient.js`). `/api/ai`는 submissions에 쓰지 않아 제출 행 중복 없음(게이트 고정) ⓑ 수정본 [제출] 로딩 표시를 제출 전 조회보다 먼저 ⓒ `teacher/topics.js` 제출 수·기존 주제 조회 실패 시 잠금 유지·저장 멈춤 ⓓ 학생·교사 로그인 직후 프로필 조회 실패는 "회원 정보를 불러오지 못했어요. 다시 시도해 주세요." ⓔ `teacher/submissions.js` 조회 실패 시 멈춤(전원 "미제출" 표시 제거) ⓕ "⏱ 채점 시간" 표 ⓘ 문구 통일. 게이트 gate-net-retry 30. 게이트 총 22종.
- **실검증 미실시**: 676·677 모두 실제 브라우저 확인 없음. push 뒤 확인 항목은 11/18 `_last-report.md` 4절.
- **11/18 사례 판독(수정 0)**: 8분 32초(서울중평초 6-8)는 보류 글이 아니라 인터넷 끊김 뒤 학생이 8분 뒤 다시 누른 것. 결과 못 받음 1건(김포한가람초 6-3)은 기록 없음, 44분 뒤 성공. sch5620(송림초 5-6) "제출이 안 돼요"는 제출 전 조회 9.1초 동안 화면 무반응, "5연속 85점"은 채점 규칙대로(미반영 항목 점수 유지, 5점 단위. 상한·재사용 없음). 14일 결과 못 받음 5건 중 구글 거절이 보류로 안 넘어간 경우 0건. 675 이후 실제 보류 글 1건(25.7초 뒤 99점), pending 잔여 0.
- **11/13 09:13 수정본 60초 초과가 보류로 안 넘어간 이유**: 도덕초 6-5 학생. 09:12:28 누름 → 서버가 09:13:28에 60초 초과로 끝냈지만 학생 화면 쪽 오류 기록(ai_call)이 없고, 3초 뒤 09:13:31에 다시 눌러 09:13:36에 92점(경로 inline). 화면 잠금 중에는 다시 누를 수 없으므로 기다리다 새로고침한 것으로 추정. 응답을 받을 화면이 없어 보류 저장이 실행되지 않았다. 코드 결함으로 보지 않음.
- **수정 횟수 제한(11/18 오후 판정, 앞선 "미확정" 정정): 제한은 정상이다.** 한도를 넘은 제출(60일 673행, 학생·주제 286건)은 담임이 추가 수정을 허용한 결과다. 근거: 다시 쓰기는 피드백 단계에서만 열리고 2회차 이후는 `extra_rewrite_allowed`가 켜져야 한다(코드상 다른 진입 없음). 11/18 송림초 5-6은 학생 19명 중 9명의 마지막 글에 허용이 켜진 채 남아 있고(제출 10~30초 뒤 요청 → 허용), 같은 반에 수업일마다 8~17건씩 켜진 글이 남아 있다. 한도 초과의 69%(464행)가 이 한 반, 다음이 도덕초 6-5(92)·송림초 5-4(55). 경로는 전부 수정본 정상 제출(보류·재평가·챌린지 0). **부수 발견(미확정): 허용 알림(`rewrite_allowed`)이 거의 안 만들어진다**(60일 29건, 송림초 5-6 학생은 전 기간 0건). `create_notification` RPC 본문이 저장소에 없어 원인 미확인(같은 수신자·유형 중복 생략 규칙 의심). 수리 대상은 제한이 아니라 이 알림이다.
- **속도 진단(B, 11/18, 수정 0) 요지**: DB가 건강할 때 대표 조회는 30~90ms(제출 전 중복 확인 35ms, 본문 포함 목록 150~660ms). Vercel 함수는 서울(`vercel.json` icn1), Supabase REST는 서울 경유 응답 27~37ms(프로젝트 지역은 대시보드 확인 필요). 느린 순간(11/18 09:26 insert 13초·조회 9초)은 그 시각 활동 학급 1개·3분간 제출 6건이라 우리 조회 부하로 설명되지 않음, 원인 미확정(학교망→Supabase 직접 구간 또는 Supabase 순간 멈춤). 8개 화면 모두 데이터가 다 와야 틀이 뜸(학생 홈 직렬 5단계·대기 8요청, 교사 홈 3단계·11요청, 관리자 5~7단계·18~20요청). `admin-last-logins`는 Auth 사용자 4,329명을 1000명씩 5쪽 직렬로 읽고(쪽당 약 0.44초·489kB) 전원을 돌려줌. RLS는 submissions가 가장 무겁다(`auth.uid()` 미포장, `is_my_classmate(user_id)`가 행마다 profiles 2회 조회). migrations에 submissions (user_id, topic_id)·(topic_id)·(user_id, created_at) 인덱스 없음(기본 스키마에 있는지 미확정). 확인용 SQL 묶음과 처방 후보 순서는 11/18 `_last-report.md`.
- **남은 것**: ① push와 실검증 ② 수정 횟수 제한 확인(위) ③ A③ 나머지(조회 실패를 '없음'으로 보이는 학생·교사 화면, 상 15건 중 로그인·주제 수정·학생 글 보기는 677에서 처리. 남은 상: 학생 글 기록·교사 홈 숫자·학생 관리·주제 목록·제출 현황·휴지통·성장 그래프) ④ B 처방 승인분 구현 ⑤ 수리안 ⓒ(같은 점수 반복 안내)는 보류 ⑥ 아래 11/11 블록의 새벽 안전망·3편 비교는 그대로 남음.
- **679(`1539bbd`)**: 관리자 화면이 열쇠 값 대신 등록 여부만 받음(class_secrets는 class_id만, 학급은 컬럼 명시로 옛 `classes.api_key` 제외) · `admin-last-logins`는 교사·관리자 277명만 조회(약 1.5초) · 내 글 기록은 목록에서 본문을 빼고 상세에서만 받음 · 교사 화면 6곳(학생 관리·주제 목록 2곳·제출 현황·휴지통·성장 그래프) 조회 실패 표시. 게이트 gate-load-retry 48. **남은 보안 조치(사용자 SQL)**: 옛 컬럼 `classes.api_key`에 값이 남은 학급 5곳(전부 class_secrets에도 있음)을 null로. cls_select 정책상 그 반 학생도 이 컬럼을 읽을 수 있다. 교사 홈 숫자(학생 수·주제 수·오늘 제출)의 조회 실패 표시는 미처리.
- **계획만 보고한 것(승인 대기)**: 학생 홈 틀 먼저 + 직렬 5→3(처방 1), 제출 저장 구간 표시와 저장만 재시도(처방 2). 내용은 11/18 `_last-report.md`.
- **다음 step 번호 = 681**(11/18: 676 → 677 → 678 문서 → 679 열쇠·교사만·본문 지연·실패 표시 → 680 이 문서 정정).

**[★11/11 저녁 기준 이어갈 순서]** (step675. 아래 [★집에서 이어갈 순서] 11/10판보다 이 블록이 최신)
- **지금 상태**: origin/main에 673~675 반영. 채점 보류 전환은 전 학급 켜짐. 적용 대기 SQL 없음. Vercel 환경변수 `GRADE_DEFER_OFF`는 등록하지 않은 상태(= 전체 켜짐).
- **급히 끄는 법**: Vercel → Settings → Environment Variables에 `GRADE_DEFER_OFF` = `all` 저장 → Deployments에서 Redeploy. 특정 반만 끄려면 값에 학급 id를 쉼표로.
- **① 새벽 안전망(다음 작업, 계획 보고부터)**: 채점 본체를 `lib/grading.server.js`로 추출하는 것이 선행이다. 지금 나중 채점은 글 주인의 토큰으로 `pages/api/ai.js` 핸들러를 서버 안에서 부르므로, 학생이 접속하지 않으면 채점되지 않는다. 크론은 학생 토큰이 없으니 학급 열쇠·직전 글 조회를 토큰 없이 하는 본체가 필요하다.
- **② 3편 비교**(메인 대 3.5 Lite 조언, 7420 학급 열쇠를 서버에서 조회해 사용. §13 11/10 저녁 블록 참고).
- **③ 미구현 제안 2건**: 구간 계측 칸 추가 / 맞춤법 검사 앞 건수 조회 2초 상한(spell 세션 상의).
- **④ 확인**: 11/12 오전 진입 튕김 재조회, Supabase 무료 요금제와 DB 조회 멈춤의 관련.
- **다음 step 번호 = 676**(11/11: 673 시험 학생 → 674 시험 반 보조 → 675 전 학급 적용·붙여넣기·이 문서).

**[★집에서 이어갈 순서]** (2026-11-10 저녁, step672. 사무실 PC에서 멈춘 지점. 집 PC 경로는 C:\Users\ddh91\… — 사무실 PC의 계획 파일·`_last-report.md`는 저장소에 없으므로 필요한 내용은 전부 §13 [★11/10 저녁…] 블록에 옮겨 두었다)
- **지금 상태**: origin/main에 665~672 반영, 워킹트리 깨끗. 적용 대기 SQL 없음(step666-grading-attempts·step668-attempt-timing·step668-grade-status 전부 적용 완료). **671은 배포돼 있고 학급 스위치는 하랑초 뽀로로반(7420) 한 반만 켜져 있다**(`lib/gradeDefer.js` `DEFER_PILOT_CLASS_IDS`). 666·668·669·671 모두 실제 앱에서 한 번도 확인하지 못했다(배포 뒤 제출 0건).
- **결정 기록(11/10, 바뀌지 않음)**: ① 유료 열쇠 구제는 하지 않는다(무료 열쇠 원칙) ② 채점은 메인 모델만(보조 전환 제거. 근거: 11/4~11/10 보조 성공률 10%) ③ 보류 전환은 자동(오류 모달 없이 "글은 잘 냈어요. AI가 바빠서 점수는 조금 뒤에 나와요") ④ 보류 글은 "제출함"으로 센다 ⑤ "조언 먼저" 경로의 맞춤법은 규칙 기반 결과만 먼저 보여 준다(AI 맞춤법은 메인이 나중에) ⑥ 3편 비교는 SYSTEM 열쇠 대신 7420 학급 열쇠를 서버에서 조회해 쓴다(가능. 방법은 §13 블록) ⑦ 표식은 submissions.grade_status, total_score는 null 고정, 알림은 'message' 유형 재사용.
- **순서 1 — 671 실검증 결과 반영 수리**: §13 [★11/10 저녁…] 블록의 "671 실검증 방법" ①~⑧(7420 반 시험용 학생 계정, 글에 `#보류시험`) + 평소 반의 평범한 글 1편이 종전과 같이 채점·저장되는지. 결과에 따라 수리. 급히 끄려면 `DEFER_PILOT_CLASS_IDS`를 빈 배열로(게이트 `gate-grade-pending.js`의 "시범 학급은 한 반(7420)뿐" 줄도 같은 커밋에서 수정). 배포는 수업 시간(09~15시) 밖.
- **순서 2 — 새벽 안전망(사용자가 부르는 672)**: 671 실검증 뒤. 선행 작업은 채점 본체 추출(`pages/api/ai.js`의 grading·rewriteGrading → `lib/grading.server.js`, 토큰 없이 채점). 요약은 §13 블록 맨 끝 줄.
- **순서 3 — 3편 비교(사용자가 부르는 673)**: "메인 거절 시 조언 먼저, 점수는 나중" 계획의 선행 조건. 7420 학급 열쇠로 메인·3.5 Lite 조언을 같은 글 3편에 나란히(점수 말고 내용). 방법·주의는 §13 블록 "결정(11/10 저녁): 3편 비교" 줄. 그 뒤 계획의 단계안 ⓑⓒ와 spell 요청.
- **그 사이 아침 판독(11/11 이후 첫 수업 뒤)**: 아래 ⓪의 ⓐ~ⓓ(시도 기록·구간 계측 첫 실데이터, 665·667 효과, 669 화면 무변화).
- **번호 주의**: 이 문서가 672를 써서 실제 커밋 번호는 다음이 673이다. 사용자가 부르는 "672 새벽 안전망·673 3편 비교"와 한 칸씩 어긋나므로 이름으로 확인할 것. 커밋 직전 `git fetch` 후 origin 최대 번호 +1.

**[★다음 세션 시작 체크리스트]** (2026-10-29 마감 교체, step646 / 11/10 step670에서 ⓪ 추가)
- **⓪ (11/10 추가, 최우선) 11/11 아침 판독 → 671 착수 여부는 사용자 답을 받은 뒤.** ⓐ 666·668 첫 실데이터: `select count(*), count(finished_at), count(grade_ms), count(server_ms) from grading_attempts;`가 제출 수와 맞는지(기록 실패는 조용히 삼키므로 건수 대조 필수), 관리자 "⏱ 채점 시간" 칩 "🖐 처음 누른 뒤 결과까지"·"⏳ 구간별 시간" ⓑ 665·667 효과: 채점 타임아웃 "15초 초과" 0건, error_then_retry 비율 3%대 복귀, 보조가 빠진 반의 503 연타 모양 소멸 ⓒ 구간 판독: 15초 넘은 시도의 가장 긴 구간 분포 → 맞춤법 검사 미루기 (a)/(c)·쓰로틀 값·콜드 스타트 대책 결정(spell 상의 항목 포함) ⓓ 669 화면 무변화 확인(안전 필터 글 표시 그대로) ⓔ (11/10 저녁 갱신) 671은 이미 배포됐고 7420 반에 켜져 있다(미검증) → 위 [★집에서 이어갈 순서]를 따른다. 미확정: 11/9 inline 65.6초·74.0초 2건(서버 예산 밖), 핸드오버 "전 기간 1분 넘음 22건 전부 11/3" 대 재집계 11/3 밖 8건.
- **① ✅ 11/4 결론 — 비동기 채점 보류, 503 폴백 정책은 step663으로 처방.** (⚠️ 11/10: 663은 실패·회귀로 판정, 위 ⓪과 §13 블록이 최신.) 근거(10/29~11/4 grading_ms 1,117편): 평상시 보통 5.6~7.8초·95% 16~45초, 1분 넘음 22건(2.0%)은 전부 11/3 503 창의 재시도·폴백 경로(정상 경로 0건), 503 없는 창은 10분 59편도 p50 7.3초. 느림의 원인은 "503 4회 소진 뒤 오류"와 "60초 매달림 뒤 전환"이라 비동기화로는 안 줄어든다. **후속 판독**: 다음 503 창에서 경로 'congestion' 비율·1분 넘음 0 여부·보조 모델 20 RPD 소진(429 quota 1줄)로 663 효과 판정.
- **② auth_bounce 사유별 집계(엣지 튕김 판정)**: `select context->>'reason', context->>'screen', count(*) from error_logs where error_type='auth_bounce' group by 1,2` + 브라우저 분류. no_session이 특정 학교에 몰리면 종료 시 데이터 삭제 정책, query_error+localExpiresIn 양수면 PC 시계 오차.
- **③ 도메인 구입(트리거 발동 — 학교망 vercel.app ERR_TIMED_OUT 실증)**: 가비아 daonclass.kr → Vercel → Resend → Supabase SMTP.
- **④ 챌린지 주 1편 발행 루틴**(10/28 재측정: 공급 빈도가 병목).
- **⑤ AI Studio 실제 RPM 확인 → 쓰로틀 14 유지/하향 결정**(15면 20초 상한 통과 경로가 피크 위험, 30이면 503만 남음). **11/4 검증: 쓰로틀 주원인 아님**(503 없는 날 20~60초 50건 중 같은 학급 60초 창 최대 11건으로 14 미달, 20초 대기 의심 ≤4건) → 키 추가·대기 분할 보류. 663부터 429 quotaId가 error_logs context.upstream.quota에 1줄 남으니 분당/일일 한도값은 거기서 읽는다.
- **⑥ 김래오(대구범어 4-8)·송림초 5-6 학생 답장**(ⓑ 학년·ⓒ 교정 규칙·속도 수리 안내).
- **⑦ 11월 신고 재판독(태그 기준)**: 10/29 전수 판독 완료(§13 [★신고 144건 판독] 블록, 품질 6:안내 4). 11월 중순에 같은 스크립트 + `parseReportReason` 태그로 재집계 → 빈 사유 0·오교정 왕복·내용 오독 비율로 637~649 효과 판정.
- **⑧ 내일(10/30) 새벽 스윕 확인**: 크론 응답 `strictBackfill.expired` ≈ 70, `pending and created_at < now()-24h` = 0.
- **⑨ 보류 목록**: RLS 조이기(순서 고정: 학생 랭킹 서버 집계 이전 → step147 sub_select 본인 행, plan mode) · students.js clearSelection 소형 수정(린트 Error) · 인디스쿨 2탄(경험담·도구명 1회) · 챌린지 발행일 실검증(616~618 배너·611~614 대기 항목) · 안전 필터 다음 실건 · 사고 후속 ⓐ~ⓒ · 엿보기 잔여 전환 · 알림 센터 · 자투리 풀코스 · 학생 화면 "반영한 조언 ✓" · 기저장 무의미 교정 DB 정리 · 가격 쪽지 답장(김현정·정천호, 재촉 금지) · 이중 호출 후속 · 글 모음 2단계·3단계 · '띄어쓰기변형' 사유 칩 · 학생 답장 배너 학급 토글 · 수정본 버튼 단계 문구 · 예시 온디맨드 클릭 계측 · NotificationBell `?as=` 보존 · 챗봇 사례 수집(tutorChatPrompt, spell 이관) · 638 교사·관리자 홈 재구성 숫자·탭 대조(실검증 미실시) · 630~635 가시성 실검증(10/15 ①, 미실시) · `migrations/step635-report-resolved-at.sql`(선택) · 648 검색 양성 경로(관리자 토큰으로 "송림" → 교사·학생 20건)·649 칩 모달 실검증.
- **⑩ spell 이관 3건(신고 판독 재료, `lib/prompts.server.js`·`lib/koreanRules.js` — spell 창 작업 중, 커밋 번호는 spell 보고로)**: ⓐ 복합어 띄어쓰기 오교정 왕복('가전 제품'↔'가전제품', '매일 매일'↔'매일매일', '어린 아이들'↔'어린아이들', '여름 방학에' 동형 교정) ⓑ '않습니다/않아서' 미인식(koreanRules 영역, 2건) ⓒ AI가 학생 글에 없는 사실을 말하는 오독(21건) — 채점·예시 프롬프트 사실 유지 규칙. 발췌 10건은 10/29 `_last-report.md` ③ⓒ.
- **⑪ 서버 측 초안 저장(기기 간 복구) 검토**: 지금 슬롯은 기기 localStorage뿐이라 기기 교체·브라우저 데이터 삭제 정책·다른 PC 로그인에선 복구 불가. 설계 재료: submissions와 별개 drafts 테이블(user_id·topic_id·phase·text·updated_at, 본인 행 RLS, 1인 1행 upsert, N분 간격·pagehide 때만 전송, 30일 정리 크론) vs 비용(쓰기 폭증·PII 보관). 651 슬롯 실검증 결과와 유실 재발 여부를 본 뒤 결정.
- (10/15 2차 체크리스트 종결: ③ 10/22 재측정 → 10/28 실시(§13 맨 위 블록) / ⑤ 624 SQL cnt=2 확인 / ⑥ 무감점 범위 → spell 640 / ② 다음 피크 실측 → 643 측정 체계로 대체(①) / ①④⑦ 잔여는 ⑨로 이동.)
- **다음 step 번호 = origin/main 전체(spell·메인 합산) 최대 번호 +1**(11/10: 665 끊기 한정 → 666 시도 측정 → 667 포기·문구·연타 → 668 구간 계측 → 669 보류 표식 → 670 문서 → 671 채점 보류 전환(7420만 켬) → 672 이 문서, **다음은 673** · 11/4: origin 최대 662 → 663 혼잡 전환 → 664 이 문서(초안 유실 원인 기입), 다음은 665. 10/30 15:40: origin 최대 661(main b4d2be7) → 662. 번호 중복이 나면 해시가 권위, 미push 커밋만 amend. 오늘만 653·656·658 세 번 겹쳤다 — 커밋 직전 `git fetch` 후 origin/main 최대 번호를 다시 세는 것이 유일한 방어).

**[★관찰 기록 — 채점 신뢰도 (체크리스트 ⑦의 참조 원본, 유지)]**
- 의심 교정 탭 점수역전·핑퐁 재발(step476 이후 감소 추세) /
  ✅ **step484('않나')·step485(반말→존댓말) 효과 확인 완료 — 종결**(7/16~21 각 0건) /
  **★채점 신뢰도 처방 상황판(step557 신설, 8/4 559 추가)**: ①550 재작성 관대화 교정(배포) ②555+556
  맞춤법-채점 모순 차단+주입 가드(배포) ③559 상승 인용 강제+복붙 방지(배포, 전부 spell)
  ④1차 채점 기조 관대화 — 관찰만.
  기준선(7/22): 재작성 1,648건 / 95+ 31% / 만점 6.1% / 평균 87.4 / 하락 6.7%.
  **판정은 개학 첫 주 통계로 연기**: 성공=95+ 20%미만·하락 10~15% / 하락 25%초과=과교정
  핑퐁 의심 → 재처방. 정성: 종합의견에 '아직 남아 있어요'류 등장 여부.
  실사례 2건 기록: 시상식 80→95(미수정 칭찬 — 550의 계기) · 바자회 95→100('쥐죽은듯이'
  잔존+만점+"완벽" — 555·556의 계기, 게이트 회귀 케이스 등재됨). ·
  step521 총점 하락 시 종합의견 사유 명시 — 다음 대폭 하락 건에서 overall 확인 ·
  '거→것' 표현 다듬기 1건 재발(7/20 여수송현초, 단발이라 관찰 — 재발 시 규칙 12에 '게→것' 예시 추가) ·
  step542 '안 아서' 차단(7/22) — 앞으로 같은 시도는 의심 교정 탭에 '불가능형태' 차단 기록으로 등장.
  기록이 뜨면 필터가 실제로 막고 있다는 정상 신호 /
  탭 볼륨 추이: 35건(7/14)→19건(7/16)→5건(7/20)→1건(7/21) — 품질 순환 수렴 중 /
  🔥 연속 따라감 교사(임영선·차소연·강병주) 활성 전환 / B문구 답장 축적 → 미정착 처방
  (학생 등록 카드 개선 포함, 전진율 13%) / Vercel 웹훅 누락 2회째 — 재발 시 GitHub 연동 재설치.

**[★전략 — 다음 걸음 깔때기 분석 (2026-07-22)]**
- 깔때기: 후기 100% → 첫 수업 64% → 주제 시작 27% → **학생 등록 11% — 병목 확정.**
- 전략 3수: ①학생 등록 안내 개선(다음 설계 후보 1순위) ②챌린지 드라이브는 개학 주간
  일괄 쪽지+배너로 ③방학 중 도메인+SMTP 선행(⑦ 트랙 근거 보강).
- 관찰 인물: 차소연·임영선(청아초, 연속 따라감 — 회생 중)·윤개원(카드 불통 — 개인 쪽지 후보).

**[백로그 신규 2026-07-22]**
- **신고 사유 입력·장난 신고 제한**: 원터치 신고에 사유 선택 추가 + 반복 장난 신고 제어(7/22 장난 신고 실사례).
- **좋아요 알림**: step541에서 소음 위험으로 보류 — 데이터 쌓인 뒤 재검토.
- **원작자 알림 N명 정확 집계**: 현재 클라 로컬 근사(+1) — notify RPC 안에서 topic_copies 카운트로 이전 검토(소형).
- **학급 랭킹 지난주 대비 델타**: 평균 점수 카드 하위 50% 성장형 문구 재료(step539에서 데이터 부재로 격려형만).
- **챌린지 현황 오인 방지**: "오늘 제출" 카드에 집계 시각·기준 표시 검토(7/22 유령 제출 오인 신고 재발 방지).

**[백로그 신규 2026-07-20]**
- **범용 알림 센터 3차 설계 착수 재료**: 이번에 타입이 4종 늘어 재료 축적(rewrite 2종·
  showcase_report·api_key_invalid, notifications 11종 체제). step530 담임 알림도 type
  'message' 재사용 — "통합 예정" 주석이 코드에 누적 중이라 설계 세션 필요 시점. 실시간
  채팅 포함 여부는 별도 설계(아동 안전·PII) — [대형 항목] 참조.
- **챌린지 통산 기록**: 학생별 챌린지 참여·순위 누적 보기(현재는 그날의 순위 동결만 있음).
- **하위권 순위 표시 재검토**: 전국 랭킹에서 하위권 학생의 순위 노출 방식(동기 저하 방지) 재검토.
- **교사 홈 배너 우선순위**: 배너가 여럿 공존(챌린지 안내·이메일 미등록·사전 신청 등)할 때
  노출 우선순위 규칙 정리.
- ~~**세션 만료 UX**~~ → ✅ **해소(step571~573, 8/20)**: 초안 금고(1.5초 저장+pagehide 플러시)·로그아웃 로컬 스코프(공유 크롬북 타 기기 세션 보호)·401 자동 복구(세션 갱신 후 1회 재시도).
- **교사 1장 매뉴얼**: 활용 안내 1페이지 문서(⑲ 활용방법 상세 안내 트랙 합류).
- **가정통신문 배포 방법**: 동의서·챌린지 안내를 가정통신문으로 배포하는 경로 설계.
**[백로그 신규 2026-07-21]**
- **현황 패널 참여율**: step530 학급별 패널은 참여 수만 표시 → 학급 학생 수 대비 참여율 추가.
- **관리자 계정 2개 정리**: 뽀로로반(7420)·5학년 1반(1936) — 통합/정리 여부 결정.
- **pickAdminKeyedClass 타 학급 폴백 제거**: SYSTEM 키(step529) 정착 확인 후 잔여 폴백 제거.
- **자동 등록 담임 역추적의 교사당 1학급 가정**: 복사본에 class_id가 없어 교사 기준 역추적 —
  다학급 담임이면 현황 패널 부정확. 구조 개선 검토.

**[★수익화 로드맵 (2026-07-03 확정 → 2026-08-04 프레임 전면 개정)]**

**[8/4 전략 세션 결론 — 병목 제거·인프라화 프레임]** ← 이하가 현행 프레임. 아래 구 로드맵과 충돌 시 이쪽이 우선.
- 기각된 가설: '교사 산출물(리포트·성장 기록 내보내기)이 지갑을 연다' — 사용자(현직 교사) 반증: 학부모 상담 축소 추세, 생기부는 범용 AI로 해결, 관리자 보고 수요 없음. **이 방향 재제안 금지.**
- 채택 프레임: 나이스(NEIS) 모델 — 상품은 기능이 아니라 '글쓰기 지도 업무의 병목 제거 그 자체'. 공책 수기 검사→AI 즉시 피드백 대체를 몸으로 겪은 교사가 지불 의사를 보임. 목표 상태 = '이것 없이는 글쓰기 지도가 안 돌아가는' 의존 도달.
- 무료/유료 선 기준: 기능 종류가 아니라 **의존 깊이**. 무료 = 병목 제거를 충분히 체험해 습관이 형성되는 만큼(소급 잠금 없음 원칙과 일관). 플러스 핵심 가치 후보: 'API 키 발급·한도 걱정 없이 그냥 됨'(인프라 값) — 확정 아님, 검증 후.
- 다음 병목 후보(로드맵 재료): 저학년 손글씨 입력(스캔 백로그의 전략적 근거). 추가 병목은 사용자+강수현 교사 실업무 흐름 검증으로 발굴 예정.
- 북극성 지표 재확인: 습관 학급 수(주 3회+) = '없으면 안 되는 반'의 조작적 정의.

- (구 로드맵, 8/4 개정 전) 전제: 고객=교사 B2B. 무료=현행 전부(개인 API 키). 유료 후보(교사 개인 구독): ①키 없이 바로 사용(AI 비용 대납) ②검증 수업·창체 레시피 팩 ③~~성장 리포트 PDF~~(**8/4 기각 프레임 '교사 산출물' — 재제안 금지**).
- 구조: 단일 구독 '다온클래스 플러스'. 크레딧은 고원가 단발 작업(손글씨 스캔) 애드온 전용.
- 가격(가설): 월 4,900원 / 연 39,000원('1년 39,000원, 하루 100원꼴'). **→ ★가격은 방학 중 확정 후 관심자에게 첫 공개(§12-3).**
- 파운딩 멤버: 출시 공지일 이전 가입+학생 1명 이상 등록 교사. 혜택=첫해 연 19,000원+가격 인상 미적용.
- **✅ 사전 신청 카드 착수(step380·382):** 가격 없는 2버튼(관심 있어요/아직 잘 모르겠어요) + 관리자 명단. **현재 interested 2명.** `preorders` 테이블 배포됨. → 신청률 보고 PG 연동 착수 판단.
- 신규 기능 3바구니 규칙: ①매일 습관·학생용·네트워크→무료 ②교사 시간 절약·외부 산출물→플러스 ③고원가 단발→크레딧. 기존 무료 소급 잠금 없음.

**[사용자 아이디어 2026-07-13 — 누락 금지, 세션마다 이 목록 확인]**
- ⑯ 평가문항 제작+평가지 인쇄 [유료 플러스 후보였음 → **8/4 기각 프레임 '교사 산출물' — 유료 축으로 재제안 금지.** 기능 자체는 무료/보류 재분류 대상]
- ⑰ 지갑 여는 메커니즘·시나리오 설계 → 8월 가격 확정(§12-3) 선행 작업으로 편입
- ⑱ 학생 "수정 기회 더" 요청 대응 = 기능 있음(추가 수정 허용) — 교사 대상 발견성 안내 강화
   (박진희 의견 건과 동일 뿌리. 활용 팁 안내 ⑲와 묶어 처리)
- ⑲ 활용방법 상세 안내 — 미정착 처방 트랙 합류
- ⑳ 홍보 2탄 방침: 시간·비용 절약을 수치로 (검사 50분×주2회 환산 등) — 8월 말 원고에 반영
- ㉑ 하루 5분 단어·뇌과학 커리큘럼·중심문장 찾기 — 기존 ⑨⑭⑮ 계열 확장 [대형·설계 세션]
- ㉒+㉓ 주제 자동 공급 시스템: ✅ **대부분 구현 완료(step551 정리)** — 1차 발행 도구(463~465)·
   2차 자동 등록/원클릭(477~518)·보관/원버튼 실뉴스(523~529). 잔여는 시기별 교육과정 연계뿐.

**[대기열 — 소형]**
- **화면 확인 잔여(구 체크리스트 ④, 8/4 이월)**: 동의서 v2-challenge 버전분기 렌더(step509·510) / 교사 홈 배너 [자동 받기 켜러 가기] 버튼(step506) / 챌린지 카드 ✕ / '우리 반에만 공개' 즉시 툴팁(step511) / 수정 기회 요청 왕복 알림 실왕복(학생 요청→교사 허용→학생 종→다시 쓰기 직행, step512~516).
- **dbc5352 학생 글 확인(5회 이월)**: 동북초 5-3 "인공지능이 너무 비정상" 의견의 정체 확인 — 점수 문제면 step456 보상 규칙이 이미 답일 수 있음.
- **Untitled query 465개 정리**: Supabase SQL Editor에 쌓인 무제목 저장 쿼리 정리.
- **step385 주제 수정 3개 눈 확인** — 제출물 잠금 반영된 주제 수정 UI 실물 확인(밀린 눈 확인).
- **주제 수정 의견 준 교사 회신** — 피드백 준 교사에게 반영 회신.
- **RLS 일반교사 격리 확인** — 일반 교사 계정으로 남의 반 데이터가 안 보이는지 앱 차원 점검(관리자 SQL 전체 조회는 정상).
- **막힌 3종 모달 재노출 정책 검토** — step565로 ✕=오늘만 닫기(내일 재노출)·'다시 보지 않기'만 영구 dismissed로 바뀜. 남은 검토는 '다시 보지 않기' 선택 교사의 N일 후 재안내 여부뿐.
- **자투리 풀코스(8/19 신규, 무료 바구니)**: 타자 연습·다 쓴 학생 활동 등 "자투리 시간 전체 해결" 포지셔닝 재료. 설계 세션 필요.
- **온보딩 응답 기반 후속 처방** — no_students 3버튼 분포 보고 우선순위(명렬표 간소화 vs 동의 안내) 결정.

**[방학 본공사 — 대형/별도 설계 세션]**
- ✅ **시사·뉴스 기반 주제 — 완료(step551 정리)**: step525 원버튼 실뉴스(그라운딩 스카우트,
  원문 무접촉)로 구현됨. 무료 바구니.
- **브리핑 결과 화면** [설계 미정] — 브리핑 근거가 된 '지난 글 실제 결과'를 보여주는 화면. 사용자도 그림 미정 — 그림 잡히면 착수.
- **커뮤니티 설계 세션** — 교사 커뮤니티/공유 확장.
- **결제 PG + 메일 인프라** — 국내 PG 구독 연동, 트랜잭션 메일.
- **소셜 로그인** — 구글 → 카카오 → 네이버 순. §12-1(한 이메일=한 계정)과 정합.

**[대형 항목 — 진행 상태]**
- **범용 알림 센터**: ✅1차(step348 교사·관리자, 🔔+60초 폴링) ✅2차(step358 학생 도장·코멘트) ✅타입 확장(~step519, notifications 11종 체제 — rewrite 2종·showcase_report·api_key_invalid 추가). 남은 것: 3차=실시간 채팅(별도 설계, 아동 안전·PII).
- **맞춤법 파이프라인 B(수정본 corrections 승계)**: ✅ **완료** — step442(spell 3인자 재설계 4da6bd4)·step443(메인 배관 f4c7fe3) 양 세션 맞물림으로 완성. 서버(ai.js)가 직전 제출을 직접 조회해 rewriteGradingPrompt 3인자로 이월 + 점수역전 감시(correction_alerts '점수역전') + 이후 일관성 규칙 9항으로 보강(455·456·473·476 — §7 참조). 실검증 통과(뽀로로반, 2026-07-10). A(서버 이전 step350)·C(자동 감시 step359~362) 포함 파이프라인 A·B·C 전부 완료.

**[대기 — 저순위]**
- DB 부분 UNIQUE 인덱스(중복 제출 후속, 보류): 별개 글 8건 충돌로 미적용. 현 방어=코드 가드 — **step578에서 insert 전 존재확인으로 강화(응답 유실 재클릭·조회 error 오판 봉쇄). 8/20 실사고 후에도 "두 기기/두 탭 동시 제출"은 여전히 무방비** → §13 [사고 후속 ⓐ] 참조(8건 정리 후에만).
- 맞춤법 전체일괄(runGrammarBatch, 3곳) vs 단일검사 공존 — grammar-backfill 페이지 정리 여부 추후 판단.
- 회색지대 발견성 배지·admin 집계뷰 / 전체 UI 폴리시 / A3 교사 평판 표시(개인정보 trade-off).
- **AI 비용 2단 모델 구조 검토** — 싼 모델 1차 + 애매한 것만 상위 모델. 사용량 커져 비용 아플 때 착수.

**[완료 2026-08-19~21 — 다시 만들지 말 것]**
- ✅ **step562~579 온보딩 개선·엿보기 완성·제출 중복 사고 종결** — 상세는 §1 ★완료 트랙(562~579) 참조.
  no_students 행동요령 문구 / 모달 오버레이 닫힘 제거·✕=오늘만+다시보지않기 / 유료·챌린지
  카드 게이팅 / 체크리스트 주인공화 / 엿보기 화면 일치+8페이지 ?as=+쓰기 차단 / 휴지통 실명
  잠금 / 제출 중복 insert 차단+비교 뷰 시간순 통일. 병렬: 세션 만료 과제 해소(571~573)·spell
  규칙 3건(575~577).

**[완료 2026-07-21~22 (메인 세션) — 다시 만들지 말 것]**
- ✅ **step536~549 정책·성능·생태계·안전 트랙** — 상세는 §1 ★완료 트랙(536~549) 참조.
  붙여넣기 기본 차단(allow_paste) / 관리자 diff / 랭킹 즉시 응답(waitUntil)+icn1 리전 /
  학생 랭킹 3구간(하위권 비노출) / 공유 생태계(TOP5·좋아요·원작자 알림·하트 UI) / 교사
  랭킹 진입점 / 소개 글 패널 순위 정리 / 닉네임 안전장치. 검증·사건 기록은 §1 트랙 내부.

**[완료 2026-07-20~21 (메인 세션) — 다시 만들지 말 것]**
- ✅ **step523~533 공급 운영·키 경계·직행 UX** — 상세는 §1 ★완료 트랙(523~533) 참조.
  보관·원클릭 보관 / 원버튼 실뉴스(그라운딩)+429 대응 / 타 교사 키 오용 사고 수습(528 응급
  +529 SYSTEM 키 분리 — §1 사고 기록) / 채택·참여 현황 패널+담임 알림 / 예약 발행 date
  버그(시상식 데이터 SQL 정정 포함) / 요청 배너 직행 / ?as= 유실 수정.

**[종결 2026-07-21~22 — 대기열 정리(코드 변경 없음)]**
- ✅ **게이트 스위트 prompts.server.js 케이스 확장 — 종결(이미 완료된 일)**: step431에서
  scripts/gate-prompts.js 신설, 이후 증분 확장으로 현재 67케이스(BUILD·RULES·RULES12·
  REWRITE·DATE·TUTOR·TOPICMIX). CLAUDE.md 커밋 전 절차 편입도 완료.
- ✅ **의심 교정 '글 보기' 버튼 일부 미표시 — 종결**: 차단 기록(submission_id 없음)은 설계상
  버튼 없음이 정상. step459 연결 후 신규 기록은 표시됨. 배포 이전 옛 기록만 해당이라 자연 소멸.
- ✅ **corrections 비문자열 원본 추적 — 종결**: 원류(step426 정규화)·출구(step429 폴백)·
  화면(step427 pickStr) 삼중 차단 완료. 과거 건 부검은 실익 없어 백필 안 함으로 확정(기존 결정).

**[완료 2026-07-16~20 (메인 세션) — 다시 만들지 말 것]**
- ✅ **step468~521 챌린지 시리즈 전체** — 상세는 §1 ★메인 세션 완료 트랙 블록 참조.
  루브릭 합계 100 강제(직전 ⓪ 긴급 건 해소) / 전국 글쓰기 챌린지 2차 배관→3차 랭킹·AI검토·
  신고→분리 재설계→순위 동결→법적 안전선(동의문구 v2-challenge·버전분기·showcase_opt_out) /
  KST 날짜 전역 버그 / 학생 URL 새로고침 내성 / 수정 기회 요청 왕복 알림 / API 키 무효 알림 /
  관리자 개인 쪽지 / 챌린지 신고 알림. 직전 목록의 "① 주제 공급 1차 실물 검수"는 이 시리즈
  진행(2·3차 완성)으로 흡수 종결.

**[완료 2026-07-14~16 (맞춤법 세션) — 다시 만들지 말 것]**
- ✅ **수정본 채점 항목 단위 유지(step473, c7684a6)**: 점수 상승은 실제로 고쳐진 항목에만, 같은
  지적 남으면 직전 점수 유지 — step456 보상 규칙의 후광(안 고쳤는데 점수 상승) 방지.
- ✅ **표현 다듬기 오교정 금지(step474, 261f34b)**: NO_CORRECT_LIST에 '거→것'·'있어서→있기 때문에'류
  뜻 같은 표현 교체 금지(허서준 실사례).
- ✅ **규칙 2건(step475, 91a0cbe)**: ㄹ받침+'때' 띄어쓰기(물때·볼때기·그때·한때·제때·오만원권 오탐
  가드)·숫자+만원(김지우 실사례).
- ✅ **수정본 채점 일관성 2항(step476, e1cb5e3)**: 기존 결함 신규 감점 금지(step442 지시 누락 복원)+
  의견·점수 방향 모순 금지(인천산곡초 72→58 실사례). → 일관성 규칙 9항 체제 완성(§7).
- ✅ **안/않 화이트리스트 → 조사 구조 일반화(step477 b4f272d → step484 be998a8)**: '기억/생각 않나'
  명사 열거(서울선곡초)에서 '명사+이/가+않나→안 나' 구조로 일반화(문화초 — 두더지잡기 종결).
  '-지가/-치가 않나'(믿기지가·만만치가)는 정당 '않'이라 제외(fail-safe).
- ✅ **반말 글 존댓말 오교정 금지(step485, 8221bb0)**: NO_CORRECT_LIST에 단정 문구 — 규칙 11
  다수결을 AI가 뚫던 재발(인천송담초 7/13·14) 대응. 5개 프롬프트 전파.
- 게이트 최종: gate-korean-rules 71케이스 / gate-prompts 67케이스.

**[완료 2026-07-13 — 다시 만들지 말 것]**
- ✅ **admin 개선 4종(step452)**: 의견 탭 학생 실명(미동의=닉네임)+아이디 병기 / 접속 중 N명
  클릭 필터 / 최근 활동순 정렬 / 학급 글 200건 수리(묶음 1000·학급 지정 2000, 문구 분기).
- ✅ **비밀번호 초기화→강제 설정(step453·455)**: profiles.must_setup_at. 관리자 초기화 시
  기록 → 다음 로그인 닫기 불가 모달(새 비번+이메일 등록, 로그아웃만 허용) / 이메일 미등록
  배너(7일 재노출) / lib/authErrorKo.js 인증 에러 한글화 전수 적용 / 등록 직후 배너 즉시 갱신.
- ✅ **수정본 채점 보상 규칙(spell step456)**: "고친 것 점수 상승 먼저, 신규 감점은 그 다음,
  애매하면 직전 총점 유지, 종합의견은 잘 고친 점 먼저" — 실사례(동북초 82→78) 기반.
- ✅ **gemini-2.5-flash 퇴출(step457)**: 구글 2.5 세대 순차 중단(404) 대응 — 전 체인 제거,
  잔여 풀=3.1-flash-lite(주력 500/일)+3-flash-preview(20/일). 실장애 인천송담초 최경은
  grammarStrict 2회 → 해소·쪽지 발송. ⚠️ 3-flash-preview도 중단 시 3.5 Flash 검증 후 투입.
- ✅ **'자리 잡다' 핑퐁 차단(spell step458)**: NO_CORRECT_LIST에 [명사+용언] 띄어쓰기 핑퐁
  금지 + 이월 맥락 재인용 전 표준 표기 재확인 가드. 실사례 수정본 12↔13차 왕복.
- ✅ **점수역전 기록에 submission_id(step459)**: 의심 교정 탭 글 보기 버튼 연결(§13 대기열 해소).
- ✅ **다음 걸음 화면 3연타(step460·462 + 퍼널요약)**: 유형별 집계+따라간 비율 / 자동 진단
  문장(최저·최고·계단 패턴·지켜볼 선생님·안 통한 선생님, 프론트 규칙 계산) / 용어 자기설명화
  (👍 따라감·✕ 닫음·👀 읽고 지나감·📢 안내 접두·🔥 안내 연속 따라감).
  현 데이터 결론: 학생 등록 카드 전진율 13%가 병목, 이후 단계는 잘 굴러감(43→64→100%).
- ✅ **사용자 아이디어 8건 §13 등재(step461)**: ⑯~㉓ — 누락 방지 체계(아이디어 접수 즉시 등재).
- ✅ **주제 자동 공급 1차(step463~465)**: topics.supply_type·publish_week·published_at·
  supply_grade. 관리자 발행 도구 — [원버튼 시사 생성](AI 소재 3개 자선정, 키워드는 보조) /
  학년대 3~4·5~6·공통(프롬프트 난도 분기+배지) / 편집 폼 필수 경유 후 발행 / 예약 발행
  (미래 published_at, 크론 불필요 — 노출은 now() 이하) / lib/supplyTopicPrompt.server.js
  (신규, 아동 적합성 가드·원문 무접촉). 2차(교사 노출)는 미착수.
- ✅ 오전 실사용 대응: 챗봇 재테스트 이상무 종결 / 의심교정 첫 성적표 해석(문체 3건 정당·
  역전 실질건 -4점 분석→456으로 처방) / 모델 배분 결론(현행 유지, 분당 한도가 약한 고리,
  개학 첫 주 관찰) / 문시완 의견=기대 차이로 종결 / 꽈당 오교정=AI가 옳았음 종결 /
  박진희 의견=기능 존재(추가 수정 허용) 안내.

**[완료 2026-07-09~10 — 다시 만들지 말 것]**
> ⚠️ 이 구간 step 번호 중복 다수(두 세션 병렬). **해시가 유일한 권위.** 매핑표:
> | step | 메인 세션 | spell 세션 |
> |---|---|---|
> | 425 | (426으로 회피) | 38bd129 규칙 2건 |
> | 427 | a48ecbe pickStr | f9103e5 String() 통일 |
> | 430 | 6815741 비밀번호 | 1d3cb02 죽은코드 제거 |
> | 431 | da466a1 학급→글 | 02dd5c6 프롬프트 게이트 |
> | 432 | ce2b111 쪽지 수정삭제 | e5203e3 만점 프롬프트 |
> | 435 | 0ca3a1f 접속중 | 404c91c 지않 가드 |
> | 436 | 6cd5fff 점수조정 | 9a46707 이월 인자 |
> | 441 | 8de4bdc escapeHtml 공용화 | cf7bda7 날짜 주입 |
> | 442 | fe94837 이월 배관 | 4da6bd4 3인자 재설계 |

- ✅ **쪽지 시스템 전체(step422~424·428·432·434·439)**: messages·message_thread_status 테이블+RLS,
  notifications CHECK 'message' 추가. 교사 ✉️(헤더)+/teacher/messages, 관리자 쪽지 탭(스레드·처리됨·
  마스킹 캡쳐 모드), MessageBell 교사·관리자 배지, 수정·소프트삭제(sender 본인 API /api/message-edit,
  "(수정됨)"은 양쪽 표시), '대화 중' 필터(교사발 존재, admin 본인 제외, 기본 선택), is_bulk 일괄 구분
  (관리자 화면만 📢 회색 — 교사 화면은 일반 쪽지로 보임), 비대칭 읽음 표시(관리자만 봄), 입력칸 자동
  확장(최대 10줄)+수동 조절.
- ✅ **일괄 쪽지 발송 실행(2026-07-09)**: A 문구(의견 요청)→전원 249명, B 문구(막힌 곳)→미정착 166명
  추가 수신(1통 83명/2통 166명 — 1차 대상 체크 실수로 전원 발송, 실해 낮음 판단).
  /api/admin-messages-bulk: {이름} 치환(fillName, 빈 이름 방어)+미리보기+N confirm.
- ✅ **작업 B 완성(파이프라인 B, step442~443 + spell 9a46707·4da6bd4)**: 수정본 채점에 직전 채점 이월.
  최종 인터페이스 = rewriteGradingPrompt 3인자(prevScore·prevCorrections·prevFeedback — spell이
  prevGradingText 문자열안을 구조화로 재설계, 메인 f4c7fe3이 배관 연결). 서버(ai.js)가 직전 제출을
  service role로 직접 조회(클라는 topicId 식별자만 전달 — 재료 조작 차단), 일관성 규칙(고친 항목 점수
  하락 금지 등). **점수역전 감시**: 지적 감소+총점 하락 시 correction_alerts에 suspect_type '점수역전'
  기록만(보정 금지). CHECK 제약 없음 확인됨.
- ✅ **채점 신뢰 개선(spell e5203e3·cf7bda7)**: 만점 허용 명시+90%↑ 감점 사유 필수(채점 3종) /
  오늘 날짜(KST) 주입 — "2025년 자료를 미래로 오지적" 실사례 차단. 게이트 24케이스(REWRITE·DATE 그룹).
- ✅ **교사 점수 조정(병기형, step436~438)**: submissions.teacher_score·teacher_score_at.
  AI 점수(total_score) 불변 — 통계(그래프·랭킹·참조선)는 AI 점수 유지, 대표 표시만 교체.
  교사 상세 ✏️ 팝오버(접힘 무관, 2줄 배치), 학생 화면 "✔ 선생님이 확인한 점수" 배지+AI 병기, ↺ 되돌리기.
  RLS는 기존 sub_update(step147) 재사용. 실사용 요청자=정윤정(서울중대초).
- ✅ **홍보용 리뷰 파이프라인(step422~423)**: review 카드 고지 문구("익명 인용될 수 있어요" — 체크박스
  없이 고지만, 마스킹하면 개인정보 아님 판단) + 관리자 사전 신청 탭 하단 📸 캡쳐 목록
  (maskTeacherLabel: "경기 ○○초 신○○ 선생님", 실명 병기 토글).
- ✅ **공유 주제 가져옴 배지(step426 메인 45593c4)**: topic_copies 내 기록 기반 ✔ 배지(인라인+사이드
  패널). "다시 가져오기 confirm"은 미구현 수용(배지로 충분).
- ✅ **비문자열 corrections 종결(427×2·429·426spell)**: 입구 정규화(spell)+catch 폴백 정규화(f344202)+
  표시 pickStr 4곳(a48ecbe)+isContained String()(f9103e5). 전 경로 문자열 보장.
- ✅ **비밀번호 UX(step430 메인)**: PasswordInput 공용(👁 토글, forwardRef) + 변경·가입·재설정 실시간
  길이·일치 표시(로그인은 👁만).
- ✅ **관리자 운영 도구**: 학급→글 보기 딥링크+드롭다운 검색 축소+학급 지정 시 2000건(step431 메인) /
  접속 중 표시(step435 메인 — profiles.last_seen_at, MessageBell 폴링 편승 5분 하트비트, 임퍼소네이션
  기록 안 함) / escapeHtml 공용화·툴팁 따옴표 수정(step440·441 메인).
- ✅ **spell 게이트 확장**: gate-korean-rules 51케이스(지않 가드 404c91c 포함), gate-prompts 24케이스.

**[완료 2026-07-10 오후 추가 — 다시 만들지 말 것]**
> 번호 중복 추가: 443(메인 이월배관 f4c7fe3 / spell 규칙12 efc0da0), 450(메인 잘림수리 / spell 호칭 3f5bd8f)
- ✅ **일괄 쪽지 직접 선택 모드(step444, 124eee9)**: 검색+체크+칩, 기존 발송 흐름 재사용.
- ✅ **Gemini 모델 장애 해소(step446, c8d38fa)**: 2.5-flash-lite 신규 사용자 중단(404) →
  전 체인 제거, callGemini 404 폴백 신설(기존엔 폴백 없이 사용자 에러 직결 — tutorChat 실장애 원인),
  감지식 소문자·'no longer available' 보강. 실장애: 인천고잔초 6-3 챗봇 5회 실패 → 해소·쪽지 발송.
- ✅ **작업 B 실검증 통과**: 뽀로로반 초안→지적만 고쳐 재제출→점수 유지 확인(사용자 직접).
  김민구·정윤정 완료 쪽지 발송.
- ✅ **규칙 12 오교정 금지(spell efc0da0→b3d2a2e)**: 조사 떼기·%띄우기·어치·가운뎃점·복합명사 핑퐁
  5유형 금지. step448에서 NO_CORRECT_LIST 단일 소스로 추출해 재평가·수정본 채점에도 반영(핑퐁의
  실제 무대). 오타 규칙 2건(다같이·편한함, 9eeea88). 게이트 55(koreanRules)·46(prompts).
- ✅ **챗봇 품질·잘림(step449·450 양 세션)**: 실질 도움 원칙(다음 한 걸음 필수·주제 연결 질문·
  이어쓰기·호칭 금지) + maxTokens 500→1000·미완성 꼬리 제거 휴리스틱. 배관은 원래 완비였음
  (topicTitle·currentText·history 전달 중 — 메인 조사).
- ✅ **학교망 vercel.app 차단 판별법 확립**: 폰(통신사망) 접속 대조 → 서비스 정상/학교망 문제 즉시 판별.

**[재발 방지 규칙 — 신규 3건]**
- **spell 세션 시작 시 첫 명령 = pwd 확인. literacy-class-spell 폴더 아니면 진행 금지.**
  (7/9 실제로 메인 폴더에서 구동 중이었음 — step390 유실 사고와 동일 전제. 새 세션으로 재기동 완료.)
- **일괄 발송 전 confirm의 N을 예상 대상 수와 반드시 대조.** (7/9 1차 발송이 87명 예상인데 249명
  발송 — N 대조 안 해서 미정착 교사 이중 수신.)
- **커밋 직전 git fetch 후 origin/main 로그로 step 번호 확인.** (이틀간 중복 9건 — 해시가 권위이나
  번호 혼란 최소화.)

**[DB 수동 적용 추가분(마이그레이션 파일은 기록용)]**
messages(+edited_at·deleted_at·is_bulk, 415건 소급) / message_thread_status /
notifications CHECK 'message' / profiles.last_seen_at / submissions.teacher_score·teacher_score_at

**[종료 — 다시 만들지 말 것 (step308~418 완료 목록)]**
> ⚠️ step407·409·410은 두 세션 번호 중복. 알림/브리핑 세션 커밋: 407=c511e7d · 409=fe5b189 · 410=1361426. (맞춤법 세션: 407=1bdfc74 · 409=c329053 · 410=27fbda5)
- ✅ **핸드오버 갱신(step419)** + **학생 퀴즈 크래시 수정(step420)**: /student/quiz corrections 비문자열 필드 .trim() 크래시 → pickStr 헬퍼 방어(표시만, koreanRules 미접근). 실사용자(뽀로로반 22번) 발생 건.
- ✅ **koreanRules 회귀 게이트 스위트(step411, 맞춤법 세션)**: `scripts/gate-korean-rules.js` 34케이스(DETECT 18·오탐방지 10·MERGE 5·하위호환 1). **lib/koreanRules.js 수정 시 커밋 전 `node scripts/gate-korean-rules.js` 전체 PASS 필수**(CLAUDE.md에 절차 명시). 규칙을 의도적으로 바꾸면 게이트 기대값도 같은 커밋에서 갱신.
- ✅ **교사 활동 대시보드(step414)**: 관리자 선생님 탭에 활동 4단계 분류(🟢활성/🟡식어감/🔴이탈위험/⚪미정착, 상수 ACTIVE_DAYS=7·COOLING_DAYS=14 — 방학엔 조정) + 요약 카드 4장 클릭 필터 + 정렬 셀렉트 + 단계 통합 배지·진단 문구. DB 무변경(파생 계산). step418에서 행 밀도 복구(2단 배치+버튼 가로 1줄).
- ✅ **미정착 원인 지도(SQL 분석, 2026-07-08)**: 교사 249명 중 수업 도달 83(활성 42). 벽 3개 — 학생 등록 92 / 주제 등록 36 / 첫 수업 실행 32. **API 키 가설 기각**(실행 벽 74명 중 68명이 키 보유). 늦은 가입 탓 아님(미정착 중 6/20 이후 가입 16명뿐).
- ✅ **다음 걸음 카드(step415~418)**: 교사 상태별 온보딩 설문·안내. review(수업 3회+, 인라인 배너, 😀🙂😐+한줄) / no_students(모달, 3버튼) / no_topics(모달, 추천 주제 버튼) / no_class_run(모달, 활용 레시피: 아침 활동·교과 연계). 평생 1회(onboarding_responses, unique(teacher_id,card_type)), ✕·오버레이·ESC=dismissed. admin도 노출(관리자 배지로 구분). review good → 사전신청 이어묻기(step418, submitPreorder 재사용, soso/bad엔 지갑 질문 금지).
  - ⚠️ DB 수동 적용: onboarding_responses 테이블+RLS(본인 insert/본인+admin select/update·delete 차단). 기록용 migrations/step415 파일 있음.
  - 첫 실전 반응(2026-07-08): 방혜린 교사 — no_topics 버튼 클릭 → 1분 내 주제 등록 성공(상태가 no_class_run으로 전이) → 온보딩 카드 유효성 첫 증거.
- ✅ **교사 아침 브리핑(step402~409) — 구독 간판 완성**: 홈 진입 시 lazy 생성 → 종 알림. 직전(임계값: visible 학생 70%·최소 2명) 채점완료 주제의 채점요약 → AI({weakness, student_line}) → 2층 문구(교사 안내 + 학생에게 읽어줄 문장, \n 분리 저장) → 종에서 학생 문장 파란 박스 렌더. 주제당 1회 캐시(classes.morning_briefing_source_topic_id/text). 임퍼소네이션·API키 없음 시 스킵. 프롬프트=lib/briefingPrompt.server.js(스키마 포함, gemini.js 미접근), ai.js taskType 'briefing'. **프롬프트 규칙: 지난 주제 소재 언급 금지, 범용 글쓰기 기술만(step407)**. 뽀로로반 실검증 완료.
  - ⚠️ DB 수동 적용 3건(마이그레이션 파일 아님): classes 브리핑 컬럼 2개 / **notifications_type_check 제약에 'briefing' 추가(이거 빠지면 알림 조용히 실패 — step402 사고 원인)** / notifications.dismissed_at.
  - 캐시 재생성: 해당 학급 morning_briefing_source_topic_id/text를 null로(테스트 시 반 id로 좁혀 UPDATE).
- ✅ **알림 종 개선(step408~409)**: 개별 x 소프트 삭제(dismissed_at, 목록·카운트 쿼리 필터) / 타입별 이모지 아이콘 원 / 안읽음 강조 / '모두 읽음' 항상 표시(안읽음 0이면 비활성) / briefing body \n 분리 박스 렌더.
- ✅ **검증 스킬+커밋 보고 규칙(step410)**: .claude/skills/verify-ui-change/SKILL.md + CLAUDE.md 커밋 보고 첫 줄 규칙.
- ✅ **username DB 유니크 제약**: profiles_username_unique 수동 SQL 적용 완료(중복 0 확인 후). [대기열 소형]에서 제거.
- ✅ **학생 삭제 반쪽 패턴 조사**: 버그 아님 확정 — 학생은 소프트삭제만(auth deleteUser 없음), step387류 auth 잔존 불가능. [방학 본공사]에서 제거.
- ✅ **"찾기 요청함" 문구**: near-no-op 판단으로 스킵 확정. [대기열 소형]에서 제거.
- ✅ **문체 피드백: 프롬프트 규칙 11(step403) 단독 판단.** `isStyleChange` 필터는 393신설→400제거→401복원→**409최종제거**로 폐기. 데이터 분석상 옳은 통일 지적("모여 있다→모여 있어요")·맞춤법 교정("해결했습다→해결했습니다")까지 오차단해 제거. 틀린 문체 교정은 프롬프트 규칙 11이 예방하고, cron이 다른 유형 오교정을 계속 수집. ⚠️ 다시 손대기 전 §7·§1 경고줄 먼저 읽을 것(같은 자리 반복 수정 이력 — 필터 재신설 지양).
- ✅ **안/않 과차단 수정(step405)**: `isInvalidAnhToAn` 조기 가드로 '안'+공백+2글자 용언("안 지나"·"안 고파") 정당 교정 통과. "안 아"(1글자)는 계속 차단, "안 아서"(2글자) 잔여 누수는 감수(감시로 사후 대응). 이산 학생 실사례 해소.
- ✅ **C-2 차단 기록 맥락화(step398·399)**: correction_alerts에 `blocked_user_id`·`blocked_essay_excerpt` 저장(ai.js, 컬럼 Supabase 수동 추가) + 관리자 의심 교정 탭에서 학생 정보(배치 조인)·발췌 표시(admin/index.js). displayStudentName(미동의=닉네임), '글 보기'는 submission_id 있을 때만. ※배포 이전 차단 기록은 두 컬럼 null이라 여전히 '정보 없음'.
- ✅ **오른쪽 추천 패널 인기 배지(step394, 병렬 세션)**: '다른 선생님' 탭 오른쪽 추천 패널에도 인기순 정렬+🔥 배지(SuggestionLogPanel.js·topics.js).
- ✅ **교사 인증 정비(step381·383~387)**: 실이메일 가입 전환·재설정 페이지 / 가입 폼 제출 버그(DOM 실제값) / 이메일 검증 우회(앵커드) + 도메인 선택 UI / 계정 복구 3종(이메일 등록·아이디 찾기·재설정 쌍 검증) / 영구 삭제 반쪽 버그(auth 잔존) 수정 + admin 이메일 등록. 재설정 메일 실왕복 6단계 검증 완료.
- ✅ **인기 주제(step390 도입 → step391 정리)**: `topic_copy_counts` RPC로 '다른 선생님' 탭에서 2명 이상 가져간 상위 3개에만 🔥 인기 배지 + 인기순. `item.isPopular`·`buildSharedFlat`(topics.js). 모달·버튼은 정리 시 제거. 현재 해당 주제 0개라 배지 미표시(정상). ※step390은 병렬 세션 origin 재작성으로 유실→`8c68a50` 백업 복원 이력.
- ✅ **주제 수정 잠금(step385)**: 제출물 있는 주제는 제목·루브릭 편집 잠금(채점 일관성 보호) + 수정 목록 진입.
- ✅ **수익화 사전 신청(step380·382)**: preorders 테이블 + 교사 카드(가격 없는 2버튼) + 관리자 명단·카운트.
- ✅ **학생 화면 재설계(step363~377)**: 피드백 결과 재배치(의견 상단·접힘) / 채점 완료 상단 스크롤 / 글 기록 단일 뷰 / 채점 피드백 길이·눈높이 / 다시쓰기 체크리스트 / 온보딩 영구 숨김 / 첫 글 예시 저장 누락 수정.
- ✅ **맞춤법 파이프라인 A·C + 차단망(step327·350·354·355·359~362·373·375·378·398·399·405·407·409)**: A 서버 이전 / C 오교정 자동 감시(correction_alerts·cron·관리자 탭·차단 기록·발췌 맥락 확대 step407) / 안·않 차단망 강화 및 과차단 수정(step378·405) / 문체 필터 제거해 프롬프트 규칙 11 단독화(step409) / CORRECTIONS_RULES 범위 제한 / 였다·이였다·되다·시키다·의 규칙 / 학생 맞춤법 퀴즈 1차(step361).
- ✅ **알림 센터 1·2차(step348·358)**.
- ✅ **성장 그래프 3단 재설계 + 학년 맥락 보정(step342~346)**: 결론 카드·상대성장 그리드·개별 모달 / 학년 참조선 RPC(step346 grade 누락 수정).
- ✅ **교사 우리 반 랭킹 + 담임 도장(step323·325·330)**.
- ✅ **관리자 대시보드 최적화(step333·334)**: admin_class_stats RPC / 마지막 로그인 비차단.
- ✅ **동의 화면 B안 재배치 + 동의서 실명 칸(step340·341·344)** / 동의서 일괄 인쇄(step337).
- ✅ **교사 대시보드 신규/정착 분기(step316·335·336)** / SetupChecklist 잠금 해제(step318).
- ✅ **주제 가져오기 출처 원저자 로그 기록(step326)**.
- ✅ 문서/인프라: gitignore 정리(step339) · 미추적 마이그레이션 편입(step338) · 스냅샷 로컬화(step356) · 보고 규칙 v2 문서화(step366).
- ❌ 학년별 채점 차등 → 데이터로 기각(2026-07-03). 대체=학년 맥락 보정(step345).
- ❌ 맞춤법 누락 자동수집 → 폐기(규칙 보강으로 대체).

## 워킹트리 상태 (2026-12-15 갱신)
- 12/15: 세션 시작 때 로컬과 origin/main 모두 `57ed6d3`(step701). **693~701은 전부 push돼 있다**(아래 12/8 줄의 "15시 이후 push"와 §1의 "로컬 커밋" 표기는 지난 상태). step702(`daa0d03`, §1 최상단)와 step703(문서, [★제출 구조 계획] 블록)을 12/15 오후에 함께 push. step704(같은 글 다시 내기 막기, `d624cff`)도 12/15 저녁 push 완료. 705~707은 로컬 커밋(push는 사용자가 말할 때). 게이트 32종, build 통과. 적용 대기 SQL 없음(step701 `grade_sweeps` 적용 확인).
- 12/8: step693(위 [★12/8] 블록) 로컬 커밋, 15시 이후 push. 그 전까지 로컬과 origin/main은 `ea0f998`(step692)로 같았다. **681·683~692는 전부 push돼 있다**(아래 11/19 줄의 "push 대기"는 지난 상태). 게이트 27종, build 통과. **적용 대기 SQL: ① `migrations/step693-ai-probes.sql`(다른 AI 확인 기록 표) ② `create_notification`에 'rewrite_allowed' 추가 ③ 옛 컬럼 `classes.api_key` 5곳 null.** step684 컬럼 2개는 11/19에 적용됨(사용자 확인. 12/8 조회에서 두 컬럼이 읽힘). step688 표는 11/25 적용.
- 11/19: step681(인덱스 SQL 파일)·683(학생 홈)·684(제출 저장 구간)·685(교사 홈)·686(알림·코멘트 추천)·687(이 문서). 로컬이 origin/main(`924340e`)보다 6커밋 앞, push 대기. 게이트 25종(신설 gate-home-frame 47 / gate-save-stage 52 / gate-notify 22, gate-load-retry 60), build 통과. 적용 대기 SQL: step684(컬럼 2개), create_notification 한 줄. 상세는 §13 [★11/19 기준 이어갈 순서].
- 11/18: step676(`e92e5f5`)·677(`59453f8`)·678(문서). 로컬이 origin/main보다 3커밋 앞(push는 15시 이후). 게이트 22종(신설 gate-load-retry 26 / gate-net-retry 30, gate-test-student 53), build 통과. 적용 대기 SQL 없음. 상세는 §13 [★11/18 기준 이어갈 순서].
- 11/11: step673~675(시험 학생·시험 반 보조·채점 보류 전 학급 적용과 시험 학생 붙여넣기). 워킹트리 깨끗, origin/main과 동일. 게이트 20종(gate-test-student 52 신설 / gate-grade-pending 46), build 통과. 적용 대기 SQL 없음.
- 11/10 저녁: step671(채점 보류 전환, `0c64cd2`, 7420만 켬) + step672(문서만). 워킹트리 깨끗, origin/main과 동일. 게이트 19종(신설 grade-row 61 / grade-pending 38), build 통과. 적용 대기 SQL 없음. 집 PC에서 `git pull` 뒤 [★집에서 이어갈 순서]부터. 아래는 같은 날 오후 기록:
- 11/10: step665~669 커밋 5건 + 670 이 문서. 워킹트리 깨끗. 게이트 18종(신설 grade-pending 21 / congestion-policy 45 / grading-timing 59 / safety-block 59 / quota-error 19 / korean 221 / prompts 215), build 통과. SQL 3개 적용 완료(step666-grading-attempts·step668-attempt-timing·step668-grade-status). 적용 대기 SQL 없음. 아래는 11/4 기록:
- 11/4: step663(구글 혼잡 전환 단축, §1 최상단 블록) 커밋 1건. 게이트 congestion 27 / grading-timing 29 / quota-error 19 / safety-block 59, build 통과. 체크리스트 ① 종결·⑤ 쓰로틀 검증 기록·step660 SQL 적용 완료 정정. 아래는 10/30 기록:
- HEAD=b4d2be7(step661, main) + 이 갱신 문서 커밋(step662). 워킹트리 clean. 653~661 트랙은 §1 최상단 블록(git log 8375d65..origin/main 11건 전수 대조, 번호 중복 653·656/657·658). 오후 추가분: 654 채점 시간 칩 가독성·655 교사 글 모음 가시성·657 오류 탭 사람 문장·660 엿보기 상위 글 창 수리+열람 계측(SQL step660 적용 완료, 11/4 확인)·661 styleUnify '아니다' 정합 / spell 653→656 문체 방향 왕복 종결·658 문체역행 확장·659 '아니다' 반말 분류. 아래는 10/30 오전 기록:
- HEAD=8375d65(step652, main) + 이 갱신 문서 커밋(step653). 워킹트리 clean. 637~652 트랙은 §1 최상단 블록(git log e32f673..origin/main 21건 전수 대조, 번호 중복 637·641·644·649). 10/30 추가분: 초안 유실 사고 분석 → 651 저장 슬롯·652 새로고침·전환 방지(§13 [★초안 유실 사고] 블록), spell 1b42105 복합어분리. 아래는 10/29 기록:
- HEAD=7607417(step649, main) + 이 갱신 문서 커밋(step650). 워킹트리 clean. 637~649 트랙은 §1 최상단 블록(git log e32f673..origin/main 17건 전수 대조, 번호 중복 637·641·644). 2차 추가분: 647 신고 행 인라인·648 빠른 엿보기 검색·649 신고 사유 칩 + §13 [★신고 144건 판독] 블록(품질 6:안내 4, spell 이관 3건). 아래는 1차 기록:
- HEAD=6228b28(step645, main) + 이 갱신 문서 커밋(step646). 워킹트리 clean. 637~645 트랙은 §1 최상단 블록(git log e32f673..origin/main 13건 전수 대조, 번호 중복 637·641·644). 10/29 마감의 본질: **진입 속도·튕김 수리(637~641) + 채점 지연 실측 체계(643)와 429 판정·학년·교정 규칙·pending 적체 수리(644·645, spell 641·644)** — §13 맨 위 블록 4개 참조. 아래는 10/29 1차·10/15 2차 기록:
- HEAD=b822e64(step641, main) + 이 갱신 문서 커밋(step642). 워킹트리 clean. 637~641 트랙은 §1 최상단 블록(git log e32f673..origin/main 7건 전수 대조). 아래는 10/15 2차 기록:
- HEAD=c2029bc(step635, main) + 이 갱신 문서 커밋(step636). 워킹트리 clean.
  627~635 트랙(§1 최상단 블록, git log b0775cc..HEAD 9건 전수 대조로 미기재 커밋 없음). 10/15 2차 갱신의 본질:
  **채점 지연 수리(627 피크 창·전용 검사 생략·예시 온디맨드 / 628 쓰로틀 키별 14 RPM·20초 / 629 버튼 3단계·잠금 유예·교사 안내)**
  — 송림초 "3분" 원인은 구조(AI 3회 × 전역 쓰로틀 × 저장 기준 가드), 하한 1분 안팎, 다음 피크 실측 ②
  + **운영자·교사 가시성(630 쪽지 카드 / 631 신고→관리자 종+카드 / 632 🌏📚 배지 / 633 학생 화면 엿보기 — 쓰기 전수
  차단·rpc 허용 목록·교사 엿보기 회귀 확인 필요 / 634 학생 답장 배너 / 635 신고 전체 이력·확인 완료가 reported_at 지우던 것 보존)**
  + SQL: 625 적용 완료(10/15), 635 선택·624 확인(⑤) + 백로그 신규 4건(챗봇 품질·답장 학급 토글·수정본 단계 문구·온디맨드 계측)
  + 체크리스트 ①~⑦ 교체. 게이트 korean 200 / prompts 163 / change-facts 20 / safety-block 56 / style-unify 12 /
  peer-share 11 / **peak-window 12 / api-throttle 14 / lock-grace 10 / showcase-status 13**(신설).
- 번호 경합: **이번 구간 0건**(627~635 9건 전부 단일).
- (10/15 1차 갱신 기록 요지, 이력) HEAD=12e36d5(step625, main) + 갱신 문서 커밋(step626).
  616~625 트랙(§1 블록, git log 177abbd..HEAD 10건 전수 대조로 미기재 커밋 없음). 10/15 1차 갱신의 본질:
  **우리 반 글 모음 1단계 완료(619 배관 / 620 교사 / 621 학생 / 625 열람 계측 — step625 SQL 미적용, 619는 10/12 적용)**
  + **10/15 재판정 통과·종결**(529쌍 상승 95/정체 4/하락 1, 세 유형 0건, 첫 글 95+ 3%·평균 77.9 — 하락 1건은
  신규 문법 오류 감점이라 spell 이관 ④) + 챌린지 배너 문구 616~618(좋은 점 2줄·"올라와요"·대시 제거)
  + spell 622(문체 통일 결정화 — 서버 [문체 분포] 주입)·623(띄어쓰기 글자 보존)·main 624(styleUnify 표식 + 스캔 제외 SQL)
  + 발견: step147 sub_select가 같은 반 글 전체 개방 → RLS 조이기는 랭킹 서버 집계 이전 후(⑤) + 검증 원칙(§0: 6975는
  장난 글 전용, 일상 = 엿보기 보기 + 본인 반 누르기) + 체크리스트 ①~⑦ 교체.
  게이트 korean 200 / prompts 163 / change-facts 20 / safety-block 56 / style-unify 12 / peer-share 11.
- 번호 경합: **이번 구간 0건**(10건 전부 단일). 누적 이력은 아래 10/12·10/8 기록.
- (10/12 갱신 기록 요지, 이력) HEAD=3aa933a(step614, main) + 갱신 문서 커밋(step615).
  611~614 트랙(§1 최상단 블록, git log f774166..HEAD 15건 전수 대조로 미기재 커밋 없음). 10/12 갱신의 본질:
  **전국 챌린지 접근성(611 주제 관리 카드+"매일" 제거+학생 지난 글 정리 / 612 전국 주제 모음 / 613 공유 주제 기준
  재사용 AI 0 / 614 홈 카드 서버 API 전환)** + 전제 정정(수시 발행)·쪽지 초안 폐기 + 기준선(ON 2.2%·가져가기 16건,
  10/22 재측정) + 안전 필터 606·607·퀴즈 회귀 603·린트 604 정리 + 우리 반 글 모음 1단계 설계 확정(미착수) +
  체크리스트 ①~⑦ 교체. 게이트 korean 174 / prompts 121 / change-facts 20 / safety-block 56.
- 번호 경합: **이번 구간 1건: 611(spell c88edb0 문서 / main 8fd8149)**. 10/8 구간 608 포함 누적 2건.
- (10/8 갱신 기록 요지, 이력) HEAD=7096fdf(step610, spell) + 갱신 문서 커밋(step611 c88edb0).
  603~610 트랙(§1 최상단 블록, git log 34a03b8..HEAD 10건 전수 대조로 미기재 커밋 없음). 10/8 갱신의 본질:
  **10/8 실사례(표기만 고친 수정본 82→99)에 대한 3중 대응(spell 608 규칙 (타)(파) + main 608
  lib/changeFacts.js 포함 판정·notationOnly + spell 610 판정 순서 notationOnly 우선)** + 문체역행 '입이다'
  치환(609) + spell 규칙 4종(605) + AI 안전 필터 차단 처리(606·607) + 린트 도입(604) + 퀴즈 핫픽스(603).
  게이트 korean 174 / prompts 121 / change-facts 20. 10/15 관찰 ①~④는 §13 10/8 블록.
- 번호 경합: **이번 구간 1건: 608(spell f957602 / main fb7dc11)**. 이 폴더(spell)의 eslint는 `npm install --no-save`
  임시 설치 상태(package.json·lock 불변) — 유지하려면 `npm install` 한 번.
- (10/2 마감 기록 요지, 이력) HEAD=34a03b8(step601, main) + 마감 문서 커밋(step602).
  595~601 트랙 마감(§1 최상단 블록, git log 9256b56..HEAD 9건 전수 대조로 미기재 커밋 없음). 10/2 마감의 본질:
  **수정본 채점 계약 2.0 완성(595 배관 + spell 596 프롬프트 + 597 스키마 설명 — 직전 본문·변경 사실을 재료로
  주고 하락 사유는 인용 필수)** + 10/1 판정 통과(646쌍 상승 94/하락 4, 10/15 재판정 기준 = 세 유형 0건) +
  **첫 채점 이중 호출(600·601 + step600 SQL 적용, Hobby라 2분 크론 대신 폴링+일일 스윕)** + 퀴즈 안전화
  (main 598)·무의미 교정 정규화(spell 598) + 카테고리 10월 재검토 유지·종료 + 체크리스트 ①~⑧ 교체.
- 번호 경합: **이번 세션 2건: 597(spell a49b3f8 / main e48e123) · 598(main c96fd73 / spell df52b48)**. 누적 이력은 아래 9/15 기록 참조.
- (9/15 마감 기록 요지, 이력) HEAD=fdc23b2(step593)+step594. 582~593 트랙 마감. 본질:
  **수정본 채점 정책 전환("엄격화"→"조언 이행 계약", spell 591 + main 593 배관)** + 점수역전 감시
  한글화·자동 해결(590)·합계 확인(591) + 카테고리 4묶음 통일(589) + 전략 결정 병합(수익화 메시지 0·
  사과나무 원칙·의견 처리 규칙·도메인 트리거형) + 체크리스트 ①~⑧ 교체(6975 실검증·9/29 지표 판정 최우선).
- 번호 경합 이력(누적): 534·542·547·556·557·559(7월) + 562·564·569(8월) + **이번 세션 2건: 590·591
  (main/spell 경합)**. 해시가 권위, 커밋 직전 git fetch 필수. push 경합 시 pull --rebase 후 재push가 일상 절차
  (이번 세션에도 590·591·593 커밋 시 매번 발생).
- (8/21 마감 기록 요지, 이력) 개학 대비 온보딩 개선·엿보기 완성·8/20 제출 중복 사고 종결 + 유료화 공과금형
  검토 개시 + 체크리스트 교체. 미기재 커밋 보충 `0619e4f` step567.
- (8/4 마감 기록 요지, 이력) 유료화 프레임 전면 개정(병목 제거·인프라화)·가격 개별 검증 발송·
  체크리스트 교체. spell 559=`9c5dcd0`·560=`b7712a5`, 557=`849c824`·558=`87b6d2c`.
- spell은 literacy-class-spell 별도 폴더(정상화 완료). 두 세션 force-push 금지·커밋 전
  pull --rebase 유지. ⚠️ step 번호 중복 계속 발생 중(478·484 등 — 해시가 권위, 커밋 직전
  git fetch로 번호 확인). Vercel 웹훅 1회 누락 이력(93fae57 빈 커밋으로 재트리거) — 배포 안
  뜨면 빈 커밋 트리거가 검증된 해법.
- ⚠️ 인코딩 사고 이력(2026-07-16): PS 5.1 Get-Content/Set-Content 일괄 치환이 한글 파일을
  깨뜨림(즉시 checkout 복원). **한글 파일 치환은 Edit 도구로만.**
