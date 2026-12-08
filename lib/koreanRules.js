// 규칙 기반 한국어 맞춤법/띄어쓰기 보강
// AI(Gemini)가 자주 놓치는 패턴들을 정규식으로 직접 잡아냄
// 학생 글 채점 후 AI 결과에 누락된 항목을 추가하는 후처리용
// step623: 편집거리는 lib/changeFacts.js(순수 모듈, import 없음) 것을 재사용. 확장자 명시는 node ESM 게이트 호환용.
import { editDistance } from './changeFacts.js'

/**
 * 텍스트에서 규칙 기반으로 잡을 수 있는 오류 찾기
 * @param {string} text - 학생이 쓴 글
 * @returns {Array} - [{ original, correction, reason }] 형식의 추가 corrections
 */
export function findRuleBasedErrors(text) {
  if (!text || typeof text !== 'string') return []
  const errors = []

  // ─────────────────────────────────────────────
  // 1. 온점 뒤 띄어쓰기 누락: "왔다.그래서" → "왔다. 그래서"
  // ─────────────────────────────────────────────
  // 마침표/물음표/느낌표 뒤에 한글이 바로 붙는 경우
  // 단, 숫자 뒤의 점(예: 3.14, 1.2.3)은 제외
  {
    const pattern = /([^\d\s])([.!?])([가-힣])/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      // 맥락 추출 (앞뒤 2글자 정도)
      const start = Math.max(0, match.index - 1)
      const end = Math.min(text.length, match.index + match[0].length + 1)
      const segment = text.slice(match.index, match.index + match[0].length)
      // original: "왔다.그래서" 같은 한 덩어리
      const punct = match[2]
      const fixed = `${match[1]}${punct} ${match[3]}`
      errors.push({
        original: segment,
        correction: fixed,
        reason: `문장 부호(${punct}) 뒤에는 한 칸 띄어쓰기가 필요해요`
      })
    }
  }

  // ─────────────────────────────────────────────
  // 2. 쉼표 뒤 띄어쓰기 누락: "예를들면,그것은" → ", 그것은"
  // ─────────────────────────────────────────────
  {
    const pattern = /([가-힣]),([가-힣])/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const segment = text.slice(match.index, match.index + match[0].length)
      const fixed = `${match[1]}, ${match[2]}`
      errors.push({
        original: segment,
        correction: fixed,
        reason: '쉼표(,) 뒤에는 한 칸 띄어쓰기가 필요해요'
      })
    }
  }

  // ─────────────────────────────────────────────
  // 3. 자주 틀리는 띄어쓰기 (제한적으로)
  // ─────────────────────────────────────────────
  // "할수있다" → "할 수 있다" 같은 패턴
  // ※ 과교정 위험이 있어 가장 확실한 것만
  const fixedPatterns = [
    // "할수있다" → "할 수 있다"
    {
      regex: /([가-힣])수있/g,
      check: (m) => ((m.charCodeAt(0) - 0xAC00) % 28) === 8,
      build: (m) => m.replace('수있', ' 수 있'),
      reason: '"할 수 있다"는 띄어 써요'
    },
    // "할수없다" → "할 수 없다"
    {
      regex: /([가-힣])수없/g,
      check: (m) => ((m.charCodeAt(0) - 0xAC00) % 28) === 8,
      build: (m) => m.replace('수없', ' 수 없'),
      reason: '"할 수 없다"는 띄어 써요'
    },
    // "첫번째" → "첫 번째" (의존명사 '번째'는 앞 수관형사와 띄어 씀)
    // 한정 접두사 + "번째"가 공백 없이 붙은 경우만 (긴 접두사 먼저 — 부분매칭 방지)
    {
      regex: /(다섯|여섯|일곱|여덟|아홉|여러|첫|두|세|네|열|몇|한)번째/g,
      build: (m) => m.replace('번째', ' 번째'),
      reason: '순서를 나타내는 "번째"는 앞말과 띄어 써요'
    },
    // "20일 입니다" → "20일입니다" ('입니다/습니다'는 앞말에 붙여 씀)
    {
      regex: /([가-힣0-9])\s+(입니다|입니까|습니다|습니까)/g,
      build: (m) => m.replace(/\s+/, ''),
      reason: '"입니다/습니다"는 앞말에 붙여 써요'
    },
  ]

  for (const fp of fixedPatterns) {
    let match
    const re = new RegExp(fp.regex.source, fp.regex.flags)
    while ((match = re.exec(text)) !== null) {
      const before = text.slice(Math.max(0, match.index - 1), match.index)
      if (fp.check && !fp.check(match[0], before)) continue
      const fixed = fp.build(match[0])
      if (fixed === match[0]) continue
      errors.push({
        original: match[0],
        correction: fixed,
        reason: fp.reason
      })
    }
  }

  // ─────────────────────────────────────────────
  // 4. 5학년 단골 실수: 안 / 않 구분
  // ─────────────────────────────────────────────
  // "않" + 받침/한글 그대로 (즉 "않좋다", "않된다", "않갔다" 등) → "안 좋다"
  // ※ "않다", "않은", "않을", "않고", "않으니" 등 "않" 자체가 동사 활용인 경우는 정상이므로 제외
  {
    // "않" 다음에 자음+모음+받침으로 시작하는 한글이 오면서, "않" 뒤가 '다/은/을/고/으/지/네/았/었/도/만'가 아닌 경우만
    const pattern = /않([가-힣])/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      // '-지 않-' 보조용언 맥락 가드: '않' 앞 글자(공백 건너뛰고)가 '지'면("지않"·"지 않" 모두)
      // 정당한 보조용언이므로 교정을 만들지 않는다. (실사례: "없어지지 않나요"의 '않나' 오교정)
      // ※ 알려진 미검출: "편지 않쓰고"처럼 '지'로 끝나는 명사 뒤 오류는 놓침 — 미검출은 감수, 오교정은 금물.
      let k = match.index - 1
      while (k >= 0 && /\s/.test(text[k])) k--
      if (k >= 0 && text[k] === '지') continue
      const next = match[1]
      // "않다", "않았", "않은", "않을", "않으", "않고", "않지", "않네", "않도록", "않습니다" 등은 정상 활용
      if (/^[다았었은을으고지네도만는기음겠냐아던게세소습][가-힣]?/.test(next + (text[match.index + 2] || ''))) continue
      if (['다','은','을','으','고','지','네','도','만','았','었','니','며','자','거','구','는','기','음','겠','냐','아','던','게','세','소','습'].includes(next)) continue
      // 외에 "않좋다", "않된다", "않갔다" 등은 "안 + ..." 의미일 가능성 매우 높음
      // step592: 앞 어절이 부사 '잘'이면 original을 "잘 않나"로 넓혀 생성(9/1 인천산곡초 ×4 과차단).
      //   '잘 않-'은 보조용언 '-지 않-' 구조가 불가능해 항상 '잘 안 ~'. 조각 "않나→안 나"만 만들면
      //   병합의 안/않 가드가 문맥을 못 봐 폐기하므로, 문맥('잘')을 original에 실어 통과시킨다.
      const wsStart = k + 1               // '않' 앞 공백 구간 시작(k는 공백 건너뛴 앞 글자 인덱스)
      const prevIsJal = k >= 0 && text[k] === '잘' && !(k > 0 && /[가-힣]/.test(text[k - 1]))
      if (prevIsJal) {
        errors.push({
          original: `잘${text.slice(wsStart, match.index)}않${next}`,
          correction: `잘 안 ${next}`,
          reason: '부정의 "안"은 띄어 써요 ("않"은 "그렇지 않다" 같은 동사 활용에만)'
        })
        continue
      }
      // step598: '않나' 뒤 문맥을 original에 실어 생성(9/30 동북초 "매연이 않나오면" ×5 과차단).
      //   '나'는 보조용언 어미("-지 않나(요)")이기도 하고 용언 첫 글자("나오다·나가다·나다")이기도 해,
      //   조각 "않나→안 나"만 만들면 병합의 안/않 가드가 구분 못 하고 폐기한다(문맥 없는 조각은 계속 차단이 맞음).
      //   부정 부사 자리임이 확실할 때만 넓힌다(fail-safe — 아니면 아래 조각 생성으로 떨어져 종전대로 폐기).
      //   (가) '않나' 뒤가 나오다·나가다·나서/나면 활용: "않나오면"→"안 나오면". 보조용언 '않나' 뒤엔 이 글자들이 못 온다.
      //   (나) 앞 어절이 조사 이/가로 끝남(지가/치가 제외 — 병합 화이트리스트 step484와 같은 근거):
      //        뒤에 글자가 있으면 "않나요"→"안 나요", 없으면 앞 어절을 실어 "실감이 않나"→"실감이 안 나".
      if (next === '나') {
        const tail = (text.slice(match.index + 2).match(/^[가-힣]+/) || [''])[0]
        let ws = k
        while (ws >= 0 && /[가-힣]/.test(text[ws])) ws--
        const prevWord = k >= 0 ? text.slice(ws + 1, k + 1) : ''
        // step605: 조사를 이/가 → 이/가/은/는/도로 확장("기억은 않나"·"눈물도 않나요"). 보조용언 '않'은 반드시
        //   '-지(+보조사) 않-' 꼴이라, 앞 어절이 '-지/-치' 계열이 아니면 조사 뒤 '않나'는 항상 '안 나'.
        //   '-지는/-지도/-지가/-치가/-지만은'은 정당한 '않'이라 제외(병합 화이트리스트 (b)와 같은 조건).
        const prevIsSubject = /[이가은는도]$/.test(prevWord) && prevWord.length >= 2 &&
          !/[지치][가은는도]$/.test(prevWord) && !/지만[은도]$/.test(prevWord)
        if (/^[오와왔온올가갔간갈서면]/.test(tail) || (prevIsSubject && tail)) {
          errors.push({
            original: `않나${tail}`,
            correction: `안 나${tail}`,
            reason: '부정의 "안"은 띄어 써요 ("않"은 "그렇지 않다" 같은 동사 활용에만)'
          })
          continue
        }
        // step605: 앞 어절이 '-지/-치 + 보조사'(힘들지는·먹지도·믿기지가·쉽지만은·하진)면 정당한 보조용언이라
        //   조각도 만들지 않는다(종전엔 "않나→안 나" 조각을 만들고 병합에서 폐기 — 감시 로그 잡음).
        //   '않나'에만 적용 — "강아지는 않짖었다" 같은 다른 글자 검출은 그대로.
        if (/([지치][가은는도]|지만[은도]|진)$/.test(prevWord)) continue
        if (prevIsSubject) {
          errors.push({
            original: `${prevWord}${text.slice(wsStart, match.index)}않나`,
            correction: `${prevWord} 안 나`,
            reason: '부정의 "안"은 띄어 써요 ("않"은 "그렇지 않다" 같은 동사 활용에만)'
          })
          continue
        }
      }
      const segment = match[0] // "않좋", "않된" 등
      errors.push({
        original: segment,
        correction: '안 ' + next,
        reason: '부정의 "안"은 띄어 써요 ("않"은 "그렇지 않다" 같은 동사 활용에만)'
      })
    }
  }

  // ─────────────────────────────────────────────
  // 5. 5학년 단골 실수: 되/돼 구분 (확실한 것만)
  // ─────────────────────────────────────────────
  // "안되" + 받침없는 종결어미 → "안 돼" (예: "안되요" → "안 돼요")
  // "되요" → "돼요"
  {
    // "되요" → "돼요" (확실한 오류)
    const pattern = /되요/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: '되요',
        correction: '돼요',
        reason: '"돼요"가 맞아요 ("되어요"의 줄임말)'
      })
      break // 첫 번째만 (중복 방지, 같은 글에서 더 있으면 모두 표시되므로 break)
    }
  }
  {
    // "되" 바로 뒤에 문장 끝 (마침표/물음표/느낌표/줄바꿈/문장 끝) → "돼"
    const pattern = /([가-힣])되([.!?\n]|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      // 앞 글자가 '하/되/이' 같이 "되다" 동사 어간을 만드는 경우는 제외
      // 단순히 "안되." 같은 경우만 잡기 위해 앞이 "안", "잘", "못" 등 부사일 때만
      const prev = match[1]
      if (!['안','잘','못','다'].includes(prev)) continue
      errors.push({
        original: prev + '되' + match[2],
        correction: prev + ' 돼' + match[2],
        reason: '문장 끝에서는 "돼"가 맞아요 ("되어"의 줄임말)'
      })
    }
  }

  // ─────────────────────────────────────────────
  // 6. 5학년 단골 실수: 종결어미 "~게요" / "~께요"
  // ─────────────────────────────────────────────
  // "할께요" → "할게요" (의지 표현은 'ㄹ게')
  {
    const pattern = /([가-힣])ㄹ?께요/g
    let match
    const targets = [
      { wrong: '할께요', right: '할게요' },
      { wrong: '갈께요', right: '갈게요' },
      { wrong: '볼께요', right: '볼게요' },
      { wrong: '올께요', right: '올게요' },
      { wrong: '쓸께요', right: '쓸게요' },
      { wrong: '먹을께요', right: '먹을게요' },
      { wrong: '읽을께요', right: '읽을게요' }
    ]
    for (const t of targets) {
      if (text.includes(t.wrong)) {
        errors.push({
          original: t.wrong,
          correction: t.right,
          reason: '의지를 나타낼 때는 "~게요"가 맞아요 ("ㄹ께요"는 틀린 표현)'
        })
      }
    }
  }

  // ─────────────────────────────────────────────
  // 7. 5학년 단골 실수: "왠지" vs "웬지"
  // ─────────────────────────────────────────────
  {
    if (text.includes('웬지')) {
      errors.push({
        original: '웬지',
        correction: '왠지',
        reason: '"왠지"가 맞아요 ("왜인지"의 줄임말)'
      })
    }
  }

  // 중복 제거 (같은 original이 여러 번 잡힌 경우, 한 번만)
  // 다만 같은 텍스트에 같은 오류가 여러 번 있으면 의미 있는 정보라 모두 유지
  // 여기서는 그대로 두기 (essayText에서 여러 번 등장 가능)

  // 항상 틀린 표기 (문맥 없이도 100% 오류인 것만 — 결정적 보강)
  // ※ '밥/밤', '빛/빚'처럼 둘 다 실제 단어인 건 절대 넣지 말 것(문맥 필요 → AI 담당)
  const COMMON_TYPOS = [
    { wrong: '됬',   right: '됐',   reason: '"됐"이 올바른 표기예요' },
    { wrong: '몇일',  right: '며칠',  reason: '"며칠"이 올바른 표기예요' },
    { wrong: '오랫만', right: '오랜만', reason: '"오랜만"이 올바른 표기예요' },
    { wrong: '왠만',  right: '웬만',  reason: '"웬만"이 올바른 표기예요' },
    { wrong: '왠일',  right: '웬일',  reason: '"웬일"이 올바른 표기예요' },
    { wrong: '역활',  right: '역할',  reason: '"역할"이 올바른 표기예요' },
    { wrong: '재대로', right: '제대로', reason: '"제대로"가 올바른 표기예요' },
    { wrong: '훑터',  right: '훑어',  reason: '"훑어"가 올바른 표기예요' },
    { wrong: '설겆이', right: '설거지', reason: '"설거지"가 올바른 표기예요' },
    { wrong: '어떻해', right: '어떡해', reason: '"어떡해"가 올바른 표기예요' },
    { wrong: '깨끗히', right: '깨끗이', reason: '"깨끗이"가 올바른 표기예요' },
    { wrong: '편한함', right: '편안함', reason: '"편안함"이 올바른 표기예요' }, // step447 (indexOf 기반이라 띄어진 '편한 함'은 미매칭)
  ]
  for (const t of COMMON_TYPOS) {
    let idx = 0
    while ((idx = text.indexOf(t.wrong, idx)) !== -1) {
      errors.push({ original: t.wrong, correction: t.right, reason: t.reason })
      idx += t.wrong.length
    }
  }

  // 조사 '의' 띄어쓰기: "아빠 의 몸" → "아빠의 몸"
  // '의' 앞뒤 모두 공백일 때만(독립 조사) 매칭. '의사/의견' 같은 단어 배제.
  {
    const pattern = /([가-힣]+)\s의(?=\s|[.,!?]|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const prev = match[1]
      // '의 좋은 형제'(전래동화 표현)는 '의좋은'의 띄어쓰기 오류라 앞말에 붙이지 않음.
      // lookahead라 match[0]에 뒤 공백이 없어 slice가 공백을 가리키므로 트림 후 '좋' 확인.
      if (text.slice(match.index + match[0].length).replace(/^\s+/, '').startsWith('좋')) continue
      errors.push({
        original: `${prev} 의`,
        correction: `${prev}의`,
        reason: "조사 '의'는 앞말에 붙여 써요"
      })
    }
  }

  // 관형사·부사 + 뒷말 붙여쓰기: 모양 고정된 것만
  // "어느날"→"어느 날", "다른점"→"다른 점", "멀리있"→"멀리 있"
  {
    const spacingPairs = [
      { wrong: '어느날', right: '어느 날', reason: '"어느 날"은 띄어 써요' },
      { wrong: '다른점', right: '다른 점', reason: '"다른 점"은 띄어 써요' },
      { wrong: '멀리있', right: '멀리 있', reason: '"멀리 있다"는 띄어 써요' },
      // step605: 글자 그대로만('여름방학때'도 부분 문자열로 잡힘). 점심때·저녁때·그때·이때·한때·제때는
      // 사전에 오른 한 단어라 절대 넣지 말 것(게이트 NO_FP로 고정).
      { wrong: '방학때', right: '방학 때', reason: '"방학 때"는 띄어 써요' },
    ]
    for (const p of spacingPairs) {
      let idx = 0
      while ((idx = text.indexOf(p.wrong, idx)) !== -1) {
        errors.push({ original: p.wrong, correction: p.right, reason: p.reason })
        idx += p.wrong.length
      }
    }
  }

  // 접미사 '시키다' 띄어쓰기: "작동 시킵니다" → "작동시킵니다"
  // '시키다'가 접미사로 확실히 붙는 동작성 명사만 화이트리스트로 잡는다.
  // ('심부름 시키다' '청소 시키다'처럼 본동사로 띄어 쓰는 경우 오탐을 피하려 좁게 한정)
  {
    const sikida = ['작동', '정지', '가동', '이동', '변화', '향상', '발전', '진정', '집중', '완성', '오염', '악화', '완화', '감소', '증가', '회복']
    for (const stem of sikida) {
      const pattern = new RegExp(`${stem}\\s(시[키켜킨킬킴킵켰])`, 'g')
      let match
      while ((match = pattern.exec(text)) !== null) {
        const tail = match[1]  // "시키" 또는 "시켜"
        errors.push({
          original: `${stem} ${tail}`,
          correction: `${stem}${tail}`,
          reason: "'시키다'는 앞말에 붙여 써요"
        })
      }
    }
  }

  // '이였다' → '이었다' — 단, '이'로 끝나는 명사(고양이·종이·민준이 등) 뒤 '였다'는 맞는 표현이라
  // 모양만으로 구분 불가. '이' 앞이 명사 일부일 수 없는 확실한 두 형태만 잡는다:
  // "~들이였다"(복수 '들'+조사 '이'), "~것이였다"(의존명사 '것'+조사 '이'). 나머지는 AI 담당.
  {
    const pattern = /(들|것)이였(다|고|어|을까|는데|지만|으니|어서)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const head = match[1]
      const tail = match[2]
      errors.push({
        original: `${head}이였${tail}`,
        correction: `${head}이었${tail}`,
        reason: '"이다"의 지난 일은 "이었다"로 써요 ("이였다"는 틀려요)'
      })
    }
  }

  // step605: '이였' 확장 — "경험이였다·느낌이였다·아니였다"(10/1 전수 실험에서 AI만 잡던 유형).
  // '이였' 전면 치환은 불가(고양이였다·종이였다·민준이였다는 맞는 표기) → 확실한 것만:
  //  (가) '아니였' → '아니었': '아니다'의 지난 일은 항상 '아니었'. 예외 없음.
  //  (나) 받침으로 끝나고 뒤 '이'가 명사 일부일 수 없는 고빈도 명사 + '이였'.
  //       이름과 겹치는 말('일' → 정일이였다, '마음' → 반려동물 마음이)은 넣지 말 것. 들·것은 위 규칙 담당.
  // 뒤 어미는 greedy로 잡아 단어 단위로 보이게 함('-고 싶-' 규칙과 같은 방식).
  {
    const pattern = /(아니|(?:경험|느낌|생각|기분|사람|때문|덕분|처음|마지막|순간|시간|학생|날|님|꿈|뿐)이)였([가-힣]*)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: match[0],
        correction: `${match[1]}었${match[2]}`,
        reason: match[1] === '아니'
          ? '"아니다"의 지난 일은 "아니었다"로 써요 ("아니였다"는 틀려요)'
          : '"이다"의 지난 일은 "이었다"로 써요 ("이였다"는 틀려요)'
      })
    }
  }

  // '였다' 분리형: "외계인들이 였다" → "외계인들이었다"
  // '였다'는 '이었다'의 준말이라 단독 어절 불가. 앞말 '이'가 명사 일부(고양이)인지
  // 조사(들이)인지 모양으로 구분 불가 → 조사 확정인 '들이·것이'로만 한정.
  {
    const pattern = /(들|것)이\s+였(다|고|어|을까|는데|지만|으니|어서)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const head = match[1]
      const tail = match[2]
      errors.push({
        original: match[0],
        correction: `${head}이었${tail}`,
        reason: '"이다"의 지난 일은 "이었다"로 붙여 써요'
      })
    }
  }

  // 접미사 '되다' 띄어쓰기: "마비 되는" → "마비되는"
  // '시키다'와 동일하게, 접미사로 확실히 붙는 동작성 명사만 화이트리스트로.
  {
    const doeda = ['마비', '완성', '오염', '악화', '완화', '진행', '지속', '중단', '해결', '변화', '발전', '회복', '감소', '증가', '반복', '완료', '충전', '방전', '작동', '본격화']
    for (const stem of doeda) {
      const pattern = new RegExp(`${stem}\\s(되[가-힣]+|된[가-힣]*|됐[가-힣]*|됨|됩[가-힣]*)`, 'g')
      let match
      while ((match = pattern.exec(text)) !== null) {
        const tail = match[1]  // "되는" "되어" "된다" 등 앞 두 글자
        errors.push({
          original: `${stem} ${tail}`,
          correction: `${stem}${tail}`,
          reason: "'되다'는 앞말에 붙여 써요"
        })
      }
    }
  }

  // 접미사 '하다' 띄어쓰기: "공개 해야" → "공개해야"
  // '하다'는 본동사 쓰임("요리를 해야")이 많아 확실한 동작성 명사만 화이트리스트로.
  // 둘째 글자를 활용 어미로 제한(하락·하루·하늘 같은 일반어 배제), 뒤 [가-힣]*로 활용 전체 캡처.
  {
    const hada = ['공개', '방지', '의무화', '본격화', '실천', '실현', '보장', '예방', '감소', '증가', '보호', '회복']
    for (const stem of hada) {
      const pattern = new RegExp(`${stem}\\s(하[는니다며면여겠려고지되자][가-힣]*|해[가-힣]*|했[가-힣]*|합니다|한다)`, 'g')
      let match
      while ((match = pattern.exec(text)) !== null) {
        const tail = match[1]
        errors.push({
          original: `${stem} ${tail}`,
          correction: `${stem}${tail}`,
          reason: "'~하다'가 붙은 말은 앞말에 붙여 써요"
        })
      }
    }
  }

  // '~기 위해' 띄어쓰기: "하기위해" → "하기 위해"
  // 명사형 어미 '기' + '위해'는 항상 띄움. "기위해"가 붙는 정당한 단어는 없어 예외 없음.
  {
    const pattern = /([가-힣]+기)위해/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const head = match[1]
      errors.push({
        original: `${head}위해`,
        correction: `${head} 위해`,
        reason: "'~기 위해'는 띄어 써요"
      })
    }
  }

  // ─────────────────────────────────────────────
  // 의존명사 '것/거' 띄어쓰기: 관형사형 어미 뒤의 '것/거'는 띄어 쓴다.
  // "없다는것"→"없다는 것", "좋을것"→"좋을 것", "갈거야"→"갈 거야"
  // 관형사형(ㄹ받침 / '는' / '던') 바로 뒤일 때만 잡아 '이것·별것' 등 오탐 방지.
  // ('은'받침은 '근거·논거'류 오교정 위험이 커 제외 — 미검출은 감수, 오교정은 금물)
  // ─────────────────────────────────────────────
  {
    // 명사 일부인 '것/거'(합성어·구어)는 건드리지 않는다
    const DEP_COMPOUNDS = ['이것', '그것', '저것', '아무것', '별것', '날것', '들것', '탈것', '물것', '별거']
    // 앞 한글 1글자 + 것/거 + (뒤가 조사·문장부호·공백·끝)일 때만
    const pattern = /([가-힣])(것|거)(?=[\s.,!?)"']|은|는|이|가|을|를|과|와|도|만|야|다|의|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const prev = match[1]
      const dep = match[2]
      if (DEP_COMPOUNDS.includes(prev + dep)) continue
      // 관형사형 어미 판별: 앞 음절이 ㄹ받침(종성 8)이거나 '는'·'던'
      const jong = (prev.charCodeAt(0) - 0xac00) % 28
      if (jong !== 8 && prev !== '는' && prev !== '던') continue
      errors.push({
        original: `${prev}${dep}`,
        correction: `${prev} ${dep}`,
        reason: `'${dep}'은 앞말과 띄어 써요`
      })
    }
  }

  // 의존명사 '것' + 조사 '이다' 결합: "것 이다" → "것이다"
  // 서술격 조사 '이다'는 앞말에 붙여 쓴다.
  {
    const pattern = /것\s+(이다|이고|이라|이야|입니다|이에요|이었다)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: `것 ${match[1]}`,
        correction: `것${match[1]}`,
        reason: "'이다'는 앞말에 붙여 써요"
      })
    }
  }

  // 의존명사 '건'('것은'의 준말) 띄어쓰기: "있는건" → "있는 건"
  // 물건·사건·조건 같은 명사 오탐 위험이 커서(앞이 '는'이 아님) '는건' 패턴만 잡는다.
  {
    const pattern = /([가-힣])는건(?=[\s.,!?이가을를도만]|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: `${match[1]}는건`,
        correction: `${match[1]}는 건`,
        reason: "'건'은 앞말과 띄어 써요"
      })
    }
  }

  // 관형형 'ㄹ' + 의존명사 '때' 붙여쓰기: "살때"→"살 때", "할때"→"할 때", "그럴때"→"그럴 때"
  // '때' 뒤가 경계(공백·문장부호·조사 에/는/가/도/마다/부터/까지·끝)일 때만 — '볼때기'(뺨) 오탐 방지.
  // '그때·이때·한때·제때'는 앞이 ㄹ받침이 아니라 구조적으로 제외. '물때'(끼는 때)는 ㄹ받침 정당 단어라 명시 제외.
  {
    const pattern = /([가-힣])때(?=[\s.,!?]|에|는|가|도|마다|부터|까지|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const prev = match[1]
      if (((prev.charCodeAt(0) - 0xac00) % 28) !== 8) continue  // ㄹ받침만
      if (prev === '물') continue  // '물때'는 한 단어
      errors.push({
        original: `${prev}때`,
        correction: `${prev} 때`,
        reason: "'때'는 앞말과 띄어 써요"
      })
    }
  }

  // step605: 관형형 'ㄹ' + 의존명사 '수' 붙여쓰기: "있을수 있다"→"있을 수 있다", "될수는 없다"→"될 수는 없다",
  // "어쩔수 없이"→"어쩔 수 없이" (10/1 전수 실험에서 AI만 잡던 최빈 유형). '때' 규칙과 같은 ㄹ받침 판정.
  //  - '수' 뒤가 공백+있/없 이거나, 조사(도·는·가·밖에·만) 바로 뒤에 있/없이 올 때만 — '갈수록'·"일수가 모자라다"·
  //    "철수는 갔다" 구조적 제외. 공백 없는 '수있/수없'은 위 fixedPatterns 담당(중복 생성 방지로 \s+ 필수).
  //  - 앞 글자 제외: ㄹ받침+수가 명사인 실수·철수·말수·별수·골수·술수("실수가 있었다"·"말수가 없다"·"별수 없이").
  //    ※ 알려진 미검출: "(짐을) 실수 있다"처럼 제외 글자와 겹치는 드문 활용 — 오교정 금물, 미검출 감수.
  {
    const pattern = /([가-힣])수(?:(\s+)(있|없)|(도|는|가|밖에|만)(?=\s*[있없]))/g
    const SU_NOUN_PREV = ['실', '철', '말', '별', '골', '술']
    let match
    while ((match = pattern.exec(text)) !== null) {
      const prev = match[1]
      if (((prev.charCodeAt(0) - 0xac00) % 28) !== 8) continue  // ㄹ받침만
      if (SU_NOUN_PREV.includes(prev)) continue
      const rest = match[3] ? ` ${match[3]}` : match[4]  // " 있"/" 없" 또는 조사
      errors.push({
        original: match[0],
        correction: `${prev} 수${rest}`,
        reason: "'수'는 앞말과 띄어 써요"
      })
    }
  }

  // 숫자 + '만원' 붙여쓰기: "150만원"→"150만 원" (단위명사 '원'은 띄어 씀)
  // 숫자 바로 뒤 '만원'만 — 한글 수사('오만원' 등)는 숫자가 아니라 구조적 제외(오탐 위험 회피).
  {
    const pattern = /(\d+)만원/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: `${match[1]}만원`,
        correction: `${match[1]}만 원`,
        reason: `"만 원"처럼 돈 단위 '원'은 띄어 써요`
      })
    }
  }

  // ─────────────────────────────────────────────
  // step575: 미검출 전수조사 편입(첫 채점이 놓치고 수정본에서 잡힌 빈도 상위 고정 패턴)
  // ─────────────────────────────────────────────

  // 시각 "6시30분"→"6시 30분": 단위명사 '분'은 띄어 씀. '시' 앞이 숫자일 때만 —
  // "3시간30분"은 '시' 뒤가 '간'이라 구조적으로 제외.
  {
    const pattern = /(\d{1,2})시(\d{1,2})분/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: match[0],
        correction: `${match[1]}시 ${match[2]}분`,
        reason: "'6시 30분'처럼 시와 분 사이는 띄어 써요"
      })
    }
  }

  // 날짜 "6월5일"→"6월 5일": '월' 앞이 숫자일 때만 — "3개월20일"은 '월' 앞이 '개'라 제외.
  {
    const pattern = /(\d{1,2})월(\d{1,2})일/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: match[0],
        correction: `${match[1]}월 ${match[2]}일`,
        reason: "'6월 5일'처럼 월과 일 사이는 띄어 써요"
      })
    }
  }

  // "한번하기/한번하는/한번하다/한번씩" — 횟수의 '한 번'은 띄어 씀.
  // 부사 '한번'(시험 삼아, "한번 해볼까")은 뒤가 띄어져 있어 구조적으로 제외.
  // '씩'은 조사라 '번'에 붙임("한 번씩"), '하-'는 동사라 띄움("한 번 하기").
  {
    const pattern = /한번(하[기는다]|씩)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const tail = match[1]
      errors.push({
        original: match[0],
        correction: tail === '씩' ? '한 번씩' : `한 번 ${tail}`,
        reason: "횟수를 셀 때 '한 번'은 띄어 써요"
      })
    }
  }

  // "우리반"→"우리 반": 뒤가 경계(조사·공백·문장부호·끝)일 때만 — '우리반짝' 같은 우연 결합 제외.
  {
    const pattern = /우리반(?=[이가을은에도의\s.,!?]|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: '우리반',
        correction: '우리 반',
        reason: "'우리 반'은 띄어 써요"
      })
    }
  }

  // 항상 틀린 연결 표현(정확 문자열): 그리고나서·이로인해
  // '그리고 나서'는 띄어도 틀린 표현('나서'는 동사 '나다'의 활용이라 접속부사 뒤에 못 옴) — '그러고 나서'로.
  {
    const linkFixes = [
      { wrong: '그리고나서', right: '그러고 나서', reason: "'그리고 나서'가 아니라 '그러고 나서'가 맞는 표현이에요" },
      { wrong: '이로인해', right: '이로 인해', reason: "'~로 인해'는 띄어 써요" },
    ]
    for (const f of linkFixes) {
      let idx = 0
      while ((idx = text.indexOf(f.wrong, idx)) !== -1) {
        errors.push({ original: f.wrong, correction: f.right, reason: f.reason })
        idx += f.wrong.length
      }
    }
  }

  // "안된다/안되니/안되고…"→"안 된다/안 되니…": 금지·불가의 '안 되다'는 띄어 씀.
  // 앞글자 가드: '안'으로 끝나는 명사+접미사 '되다'(제안된다·보안되면·고안되면·기안된다)는 제외 —
  // 오탐 금물, 미검출 감수. '안됐다'(안쓰럽다, 형용사)는 '됐'이라 구조적으로 제외.
  {
    const pattern = /안(된다|되[니고면서는다])/g
    const AN_NOUN_PREV = ['제', '보', '고', '기']  // 제안·보안·고안·기안
    let match
    while ((match = pattern.exec(text)) !== null) {
      const prev = text[match.index - 1]
      if (prev && AN_NOUN_PREV.includes(prev)) continue
      errors.push({
        original: match[0],
        correction: `안 ${match[1]}`,
        reason: "금지나 불가능을 뜻하는 '안 되다'는 띄어 써요"
      })
    }
  }

  // 부사 '다' + '같은/같이' 붙여쓰기: "다같은 옷"→"다 같은", "다같이 놀자"→"다 같이"
  // '다' 앞이 한글이면 제외 — "바다같이 넓다"의 '같이'는 조사라 붙여 쓰는 게 맞음(오탐 방지).
  // '다같-'으로 시작하는 정당한 단어 없음('다같이'는 '다 같이'의 비표준 붙여쓰기).
  {
    const pattern = /다같(은|이)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const prev = text[match.index - 1]
      if (prev && /[가-힣]/.test(prev)) continue
      errors.push({
        original: `다같${match[1]}`,
        correction: `다 같${match[1]}`,
        reason: `'다 같${match[1]}'처럼 '다'는 띄어 써요`
      })
    }
  }

  // '사라지다'의 오타 '사리지다': 활용형 커버 위해 정규식으로(COMMON_TYPOS는 단순 치환이라 부적합).
  // 명사 '사리'(라면 사리·사리 분별)는 뒤 글자가 목록에 없어 매칭 안 됨.
  // ※ 알려진 잔여 오탐: '몸을 사리진 않았다'·'도사리진' 같은 드문 활용이 '진'에 걸릴 수 있음(5학년 글에서 극히 드묾).
  {
    const pattern = /사리(집니다|진다|졌다|져서|지고|지면|질|진)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: `사리${match[1]}`,
        correction: `사라${match[1]}`,
        reason: "'사라지다'가 올바른 표현이에요"
      })
    }
  }

  // ─────────────────────────────────────────────
  // step590: 8/28 실사례 편입 — 첫 채점 주입 블록이 비어 AI 단독 채점이 되던 고정 패턴 3종.
  // ─────────────────────────────────────────────

  // '-고 싶-' 띄어쓰기: "가고싶다"→"가고 싶다", "먹고싶어서"→"먹고 싶어서", "하고싶습니다"→"하고 싶습니다"
  // '싶'은 보조형용사 '싶다'에만 쓰여 '고싶'이 다른 단어 안에 우연히 오는 일이 없다 → 예외 없음.
  // 뒤 어미를 greedy로 잡아 학생 화면에 단어 단위로 보이게 함(접미사 '되다/하다' 규칙과 같은 방식).
  // ※ "가고싶은것"처럼 뒷말까지 붙은 경우 tail이 '은것'까지 삼켜 "가고 싶은것"으로 교정(원문 부분문자열이라 안전).
  {
    const pattern = /([가-힣])고싶([가-힣]+)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: match[0],
        correction: `${match[1]}고 싶${match[2]}`,
        reason: "'~고 싶다'는 띄어 써요"
      })
    }
  }

  // 관형사 + '곳' 붙여쓰기: "어떤곳"→"어떤 곳", "여러곳"→"여러 곳"
  // 나열한 관형사 뒤에 '곳'이 바로 붙어 한 단어를 이루는 정당한 단어 없음 → 예외 없음.
  {
    const pattern = /(어떤|이런|그런|저런|어느|여러)곳/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      errors.push({
        original: match[0],
        correction: `${match[1]} 곳`,
        reason: "'어떤 곳'처럼 '곳'은 앞말과 띄어 써요"
      })
    }
  }

  // 조사 '라는' 띄어짐: "여행지 라는"→"여행지라는"
  // 한국어에 단독 어절 '라는'은 없다. 앞 어절 전체를 캡처(조사 '의' 규칙과 같은 방식).
  // 받침 가드: 앞 글자에 받침이 있으면("책 라는") 바른 형태가 '이라는'이라 붙이기만 하면 오교정 → 건너뜀(미검출 감수).
  // "하라는 대로"·"그러라는"은 앞이 붙어 있어 구조적으로 제외. 따옴표 뒤("'가라' 라는")는 앞 글자가 한글이 아니라 제외.
  {
    const pattern = /([가-힣]+)\s라는(?=[\s.,!?]|$)/g
    let match
    while ((match = pattern.exec(text)) !== null) {
      const word = match[1]
      const last = word[word.length - 1]
      if (((last.charCodeAt(0) - 0xac00) % 28) !== 0) continue  // 받침 있으면 제외
      errors.push({
        original: `${word} 라는`,
        correction: `${word}라는`,
        reason: "조사 '라는'은 앞말에 붙여 써요"
      })
    }
  }

  return errors
}

/**
 * AI corrections와 규칙 기반 검사 결과를 병합
 * - AI가 이미 잡은 건 중복 제거
 * - AI가 놓친 건 추가
 *
 * @param {Array} aiCorrections - AI가 반환한 corrections
 * @param {string} essayText - 원본 글
 * @returns {Array} - 병합된 corrections
 */
// 정당한 '않→안' 교정 화이트리스트: 붙여 쓴 '안다'(품에 안다) 동사 활용형으로의 교정은 통과.
// 실전 과차단(07-06): "않아주고→안아주고"(옳은 교정)가 차단됨. 아래 두 검사가 모두 공백을
// 제거한 교정문으로 판정해 "안 아"(불가능 형태)와 "안아"(안다 활용)를 구분 못 하던 맹점.
// fail-safe: 명시된 활용형(안아·안고·안으며)만, 아래 조건 전부 충족할 때만 예외. 애매하면 차단 쪽.
function isAndaVerbCorrection(original, correction) {
  const o = String(original || '')
  const c = String(correction || '')
  // '-지 않-' 보조용언 문맥이면 예외 아님 ("먹지 않아→먹지 안아" 오교정은 기존대로 차단)
  if (/지\s*않/.test(o)) return false
  const oNoWs = o.replace(/\s+/g, '')
  const cNoWs = c.replace(/\s+/g, '')
  if (!/않/.test(oNoWs)) return false
  // 순수 않→안 치환만 (다른 글자 변화가 있으면 예외 아님)
  if (oNoWs.replace(/않/g, '안') !== cNoWs) return false
  // 띄어 쓴 '안 '(부사꼴)이 있거나 '안'으로 끝나면 예외 아님 ("않기→안 기", "않나→안 나" 차단 유지)
  if (/안\s/.test(c) || /안$/.test(cNoWs)) return false
  // 교정문의 모든 '안'이 명시된 안다 활용형(안아/안고/안으며)으로 이어져야 함
  const anParts = cNoWs.match(/안[가-힣]{1,2}/g) || []
  return anParts.length > 0 && anParts.every(p => /^안(아|고|으며)/.test(p))
}

// 안/않 오교정 차단(false positive 가드):
// 보조용언 '-지 않-'(않는/않은/않을/않고/않다…)은 항상 '않'. 맞는 '않'을 '안'으로 바꾸는 교정은 무조건 틀림.
// original의 '않'을 전부 '안'으로 치환한 게 correction과 같고, 그 '안'이 활용어미 앞이면 오교정으로 판정.
// (안/않 능동 탐지는 추가하지 않음 — 과교정 유발. 여기선 "맞는 걸 틀리게 바꾸는 교정"만 폐기.)
function isInvalidAnhToAn(original, correction) {
  if (!original || !correction) return false
  // 붙여 쓴 '안다' 동사 활용형으로의 정당 교정은 오교정 아님 (위 화이트리스트)
  if (isAndaVerbCorrection(original, correction)) return false
  // '않' + 어미(습니다/습니까/습디다…)를 '안 ' + 어미로 쪼갠 교정은 무조건 오교정.
  // '안'은 부사라 뒤에 어미가 홀로 올 수 없음 → "안 습니다"는 존재 불가 형태.
  {
    const oNoWs = String(original).replace(/\s+/g, '')
    const cNoWs = String(correction).replace(/\s+/g, '')
    // 원문이 '않습/않습니/않습니다' 계열인데 교정이 '안'으로 시작하며 '습'을 어미로 떼어낸 경우
    if (/않습/.test(oNoWs) && /^안/.test(cNoWs) && oNoWs.replace(/않/g, '안') === cNoWs) {
      return true
    }
  }
  // (0) step477 화이트리스트: '기억/생각 + 않나(요)' → '같은 명사 + 안 나'는 정당한 교정
  //     ("기억 안 나"의 '나'는 1글자 용언이라 아래 step405 가드(2글자 요건)가 면제 못 함 — 실사례 구제).
  //     명사가 원문·교정문에 같이 있어야 하므로 bare '않나'는 계속 차단(문맥 확인 불가 — fail-safe).
  //     '-지 않나'("먹지 않나")는 기억/생각 바로 뒤가 아니라 매칭 안 됨 → 계속 차단.
  {
    const oW = String(original || '')
    const cW = String(correction || '')
    // (a) 기억/생각 + 않나 (붙여쓴 것 포함)
    const m = oW.match(/(기억|생각)\s*않나/)
    if (m && cW.includes(`${m[1]} 안 나`)) return false
    // (b) step484 일반화: 명사+조사(이/가) + 않나 → '안 나'는 항상 정당한 교정.
    //     보조용언 '않'은 반드시 '-지 않나' 꼴이라 조사 이/가 바로 뒤엔 올 수 없음.
    //     실사례(07-15 문화초): "실감이 않나→실감이 안 나", "상상이 않나→상상이 안 나"가 차단됐던 것 구제.
    //     '힘들어하진 않나'의 '진', '먹지 않나'의 '지'는 [이가]가 아니라 매칭 안 됨 → 계속 차단.
    //     '많이·같이' 같은 이-끝 부사가 걸려도 그 뒤 '않나'는 어차피 보조용언 불가('-지' 없음)라 안전.
    //     단 '-지가 않나'(믿기지가 않나)·'-치가 않나'(만만치가 않나)는 조사 '가'여도 정당한 '않'
    //     (보조사 가가 '-지/-치'에 붙은 꼴) → 지가/치가 끝은 제외하고 계속 차단(fail-safe).
    //     step605: 조사를 은/는/도까지 확장("기억은 않나→기억은 안 나"). '-지는/-지도/-치는/-치도/-지만은 않나'는
    //     정당한 '않'이라 같은 방식으로 제외 → 아래 step598 차단·검사(1)로 떨어져 계속 차단.
    const m2 = oW.match(/([가-힣]+[이가은는도])\s*않나/)
    if (m2 && !/[지치][가은는도]$/.test(m2[1]) && !/지만[은도]$/.test(m2[1]) && cW.includes(`${m2[1]} 안 나`)) return false
    // (c) step592: 부사 '잘' + 않나 → '잘 안 나'는 항상 정당한 교정(9/1 인천산곡초 "기억이 잘 않나기" ×4 과차단).
    //     보조용언 '않'은 '-지 않나' 꼴뿐이라 '잘' 바로 뒤엔 올 수 없음. (b)는 '이/가' 바로 뒤만 봐서 부사가 끼면 미매칭이었다.
    //     '잘' 앞이 한글이면('말잘 않나' 같은 붙은 꼴) 제외 — fail-safe.
    const m3 = oW.match(/(^|[^가-힣])잘\s*않나/)
    if (m3 && cW.includes('잘 안 나')) return false
  }
  const o = String(original).replace(/\s+/g, '')
  const c = String(correction).replace(/\s+/g, '')
  if (!/않/.test(o)) return false
  // step598: '-지 않나(요)' 보조용언을 '안 나(요)'로 바꾸는 교정은 오교정. "안 나요"가 한글 2글자라
  // 아래 부사+용언 면제를 통과해 새던 구멍("먹지 않나요→먹지 안 나요")을 면제보다 먼저 막는다.
  // '않나' 뒤에 글자가 더 있으면(않나왔다 등 용언) 해당 없음 — "편지 않나왔다→편지 안 나왔다"는 통과.
  if (/(지|진|지는|지도|지만|지가|치가)\s*않나요?(?![가-힣])/.test(String(original)) && /안\s*나/.test(String(correction))) return true
  // 부정부사 '안'+띄어쓴 용언은 정당 교정 → 검사(1)(2) 모두 제외.
  // '안 ' 뒤에 한글이 2글자 이상 이어질 때만(진짜 용언 "안 지나"·"안 고파"). 한 글자 어미뿐인 "안 아"·"안 은"은 계속 차단.
  // ("안 습니다"류와 "안 아서/안 아도"류(아+어미조각, 2글자라 이 가드를 통과 — step405 잔여 누수)는
  //  isImpossibleCorrection이 차단하므로 안전 — step542)
  if (/안\s[가-힣][가-힣]/.test(correction)) return false
  // (1) 순수 치환: original의 '않'을 전부 '안'으로 치환한 결과가 correction과 같고,
  //     그 '안'이 활용어미 앞이면(=원래 보조용언 '않') 무조건 오교정
  if (o.replace(/않/g, '안') === c && /안[는은을던고다아았지게며나도세기음겠냐]/.test(c)) return true
  // (2) 비순수 치환: AI가 다른 글자·어미도 함께 바꿔 (1)의 완전일치를 빠져나가는 경우
  //     (예: "않기로 했다" → "안 기로 했어요"). 원문에 정당한 '않+어미' 활용형이 있는데
  //     교정에서 '않' 개수가 줄고 '안+어미 조각'이 생겼으면 오교정으로 판정.
  //     정당 교정은 통과: "않되→안 돼"(되는 어미 아님), "하지않고→하지 않고"(않 개수 그대로).
  //     fail-safe: "보지 않았다→안았다" 같은 의미 재작성형도 차단되지만 그건 교정이 아니므로 과차단 허용.
  const ENDINGS = '다고지기아은는을으았었네습겠도던게며니냐자거소세음만'
  return new RegExp(`않[${ENDINGS}]`).test(o) &&
    (c.match(/않/g) || []).length < (o.match(/않/g) || []).length &&
    new RegExp(`안[${ENDINGS}]`).test(c)
}

// fail-safe 최종 필터: correction 모양 자체가 한국어에 불가능한 형태면 생성 경로 불문 폐기.
// '안'은 부사라 뒤에 용언(동사·형용사)이 와야 함. "안 기", "안 습니다"처럼
// '안 ' 뒤에 어미 조각이 홀로 오는 교정은 원문이 뭐든 무조건 오교정.
// ※ 어미 목록에서 빠진 게 있어도 "오교정 하나를 못 거름"으로 끝날 뿐,
//   정당한 교정("안 좋아요" 등 용언 시작)은 절대 안 버림 — 실패 방향이 안전한 나열.
// 기·게·지·고는 용언 시작 글자이기도 해 (?![가-힣])로 '뒤에 글자 없을 때'만 어미로 판정.
// '기'만은 뒤에 조사가 붙은 꼴("안 기로 했다", "안 기를")도 잡음 — 부사 '안' 뒤에
// 명사구 '기+조사'가 홀로 올 수 없어 안전. '기는'은 동사 '기다'의 "안 기는"이 정당해 제외.
// '아(서|도|야|라|다)'는 "않아서→안 아서"류(step405 잔여 누수, 07-21 실전 유출) 차단 — step542.
// '아서/아도/아야/아라/아다'로 시작하는 용언이 없어(아프-·아깝-·아름답-·아쉽-·아리- 모두
// 둘째 글자가 다름) 후방 가드 없이 안전하고, "안 아서요" 같은 꼬리 변형도 잡는다.
function isImpossibleCorrection(correction) {
  if (!correction) return false
  const c = String(correction)
  // "안 " 뒤가 어미 조각으로 시작하면 불가능 형태
  return /(^|[^가-힣])안\s(기[를로가만에]?(?![가-힣])|음|게(?![가-힣])|지(?![가-힣])|고(?![가-힣])|다(?![가-힣])|는|은|을|습|았|었|겠|냐|니(?![가-힣])|며|서(?![가-힣])|요(?![가-힣])|아(서|도|야|라|다))/.test(c)
}

// 🆕 step649: 사전 등재 합성어 분리 차단 — 복합어 띄어쓰기 오교정 왕복(핑퐁) 방지.
// 배경(10/29 신고 144건 판독): "'가전 제품'으로 고치라더니 다시 '가전제품'으로", "매일매일 ↔ 매일 매일",
//   "'어린아이들'을 어린 아이들로 고치라 해놓고 다시 '어린아이들'로", '여름 방학에'를 같은 형태로 고치라고 함.
//   아래 낱말은 표준국어대사전에 한 단어로 올라 있어 붙여 쓴 꼴이 표준이다. 붙여 쓴 것을 띄우라는 교정은
//   원문이 맞는데 틀렸다고 하는 오교정이므로 생성 경로 불문 폐기한다(drop_reason '복합어분리').
//   띄어 쓴 것을 붙이라는 교정(정답 방향)은 코드로 막지 않는다 — 반대 방향이 막혀 있어 왕복이 생기지 않는다.
//   프롬프트(lib/prompts.server.js NO_CORRECT_LIST)는 이 목록을 import해 양방향 모두 교정하지 말라고 지시한다(단일 소스).
//   목록 추가 기준: 사전 등재가 확실한 합성어만. 띄어 쓰는 것이 원칙인 구('여러 가지'·'쉬는 시간')는 절대 넣지 않는다.
export const COMPOUND_WORDS = [
  '어린아이', '매일매일', '가전제품', '여름방학', '겨울방학', // 신고 재료 4종(+겨울방학 짝)
  '우리나라', '하나하나', '이것저것', '점심시간', '집안일', '생일선물', '생일잔치', '학교생활', // 5학년 글 빈출 등재 합성어
]
// original에 목록 낱말이 붙여 쓴 꼴로 있고, correction에서 그 낱말 사이에 공백이 들어갔으면 true.
// 글자가 바뀐 경우(다른 교정)는 해당 없음 — 공백만 끼어든 분리만 잡는다(fail-safe).
export function isCompoundSplitCorrection(original, correction) {
  const o = String(original == null ? '' : original)
  const c = String(correction == null ? '' : correction)
  if (!o || !c) return false
  for (const w of COMPOUND_WORDS) {
    if (!o.includes(w)) continue   // 원문에 붙여 쓴 꼴이 있을 때만
    if (c.includes(w)) continue    // 교정에서도 붙어 있으면 분리 아님
    const splitRe = new RegExp(w.split('').join('\\s*'))
    if (splitRe.test(c)) return true
  }
  return false
}

// 🆕 step623: 띄어쓰기 교정의 글자 보존 검사 — 공백 없는 글에서 단어 삭제·대량 변경 차단.
// 배경(10/2 송림초 23번): 공백이 전혀 없는 글을 AI가 문장 통째로 "띄어쓰기 교정"하며 "등등을"·"싶었다도"를
// 빼고 "우리은행"→"우리 은행"으로 갈랐다. 띄어쓰기 교정은 공백만 넣어야 하고 글자를 빼거나 바꾸면 안 된다.
//   hasLongNoSpaceRun(essay, min): 공백 없이 min자 이상 이어지는 구간의 최대 길이(없으면 0). 줄바꿈도 구간을 끊고,
//     쉼표·마침표는 구간에 포함(글자처럼 센다). 프롬프트 [띄어쓰기] 줄 주입 조건(lib/prompts.server.js).
//   checkSpacingIntegrity(original, corrected): original에 공백 없는 20자 이상 구간이 있을 때만 검사(checked).
//     둘 다 공백·쉼표·마침표·물음표·느낌표를 뺀 글자열이 같으면 통과(순수 띄어쓰기), 다르면 편집거리 ≤ 2까지 통과
//     (오타 1~2글자 섞임 허용), 그 이상이면 ok=false → mergeCorrectionsDetailed가 '띄어쓰기변형'으로 폐기.
//     "우리은행"→"우리 은행" 같은 고유명사 분리는 글자가 같아 여기서는 못 잡는다(프롬프트 [띄어쓰기] 줄의 몫).
//   편집거리는 lib/changeFacts.js editDistance(순수 함수, limit 조기 종료) 재사용.
const SPACING_CHECK_MIN_RUN = 20
const SPACING_EDIT_ALLOW = 2
const SPACING_STRIP_RE = /[\s,.?!]/g
export function hasLongNoSpaceRun(essayText, min = 40) {
  if (!essayText) return 0
  let max = 0
  for (const m of String(essayText).matchAll(/\S+/g)) if (m[0].length > max) max = m[0].length
  return max >= min ? max : 0
}
export function checkSpacingIntegrity(original, corrected) {
  const o = String(original == null ? '' : original)
  if (!new RegExp(`\\S{${SPACING_CHECK_MIN_RUN},}`).test(o)) return { checked: false, ok: true, distance: 0 }
  const a = o.replace(SPACING_STRIP_RE, '')
  const b = String(corrected == null ? '' : corrected).replace(SPACING_STRIP_RE, '')
  if (a === b) return { checked: true, ok: true, distance: 0 }
  const distance = editDistance(a, b, SPACING_EDIT_ALLOW)
  return { checked: true, ok: distance <= SPACING_EDIT_ALLOW, distance }
}

// 🆕 step560: essay 문체 분포 카운트 — 문체역행 필터의 발동 조건 판정용 순수 함수.
// 문장 단위([.!?\n] 분할)로 끝맺음을 분류해 { formal, plain } 카운트를 반환한다.
//   존댓말(formal): '니다'·'요'로 끝남 ('니다' 우선 — '~습니다'가 '다$'로 반말 오분류되지 않게)
//   반말(plain):   그 외 '다'로 끝남
//   끝맺음 불명 문장(명사 끝, 쉼표 끝 등)은 카운트 제외.
// step622: 반환 확장(기존 { formal, plain } 호환) — 프롬프트 [문체 분포] 주입용.
//   + minority: 'formal' | 'plain' | null — 소수 문체(더 적은 쪽). 한쪽이 0·동률·판정 문장 2개 미만이면 null.
//   + minoritySentences: 소수 문체 문장 원문(끝 문장부호 포함, 등장 순, 최대 5개). AI가 original로 그대로 복사할 수 있게.
//   + 따옴표(" " ' ' 「」 『』) 안은 집계·목록에서 제외 — 대화문 "밥 먹어요"가 소수로 잡혀 교정되면 오교정(10/12 유형).
//     구현: 따옴표 구간을 같은 길이의 공백으로 마스킹해 분할·판정하고, 문장 원문은 마스킹 전 본문의 같은 구간에서 잘라낸다.
//     그래서 '동생이 "같이 읽자" 하고 말했다.'는 끝맺음 '말했다'로 판정되고 목록엔 따옴표째 원문이 들어간다.
//     통째로 따옴표인 문장은 마스킹 후 빈 문자열이라 제외. 짝 안 맞는 따옴표는 매칭이 안 돼 마스킹 없음(기존 동작).
const QUOTE_SPAN_RE = /"[^"]*"|“[^”]*”|'[^']*'|‘[^’]*’|「[^」]*」|『[^』]*』/g
const MINORITY_MAX = 5
// step696: 존댓말 청유형 '-ㅂ시다/-읍시다'(봅시다·됩시다·합시다·줄입시다·둡시다)와 '-십시오' 판정(파일 내부용).
//   끝이 '다'라 반말로 세던 사각지대. 존댓말 글에서 이 문장이 "반말 소수"로 프롬프트에 인용되어
//   AI가 "관찰해 봅시다→관찰해 보십시오"·"사람들이 됩시다→되십시오"처럼 청유를 명령으로 바꿨다(11/20·11/24·12/2 실사례, 11월 10건 이상).
//   '시다' 앞 글자의 받침이 ㅂ(종성 번호 17)일 때만 해당. '하시다'처럼 받침 없는 '-시다'는 해당 없음.
//   s는 끝 문장부호를 떼어 낸 문자열이어야 한다.
function isPoliteEnding(s) {
  if (!s) return false
  const t = String(s)
  if (/(읍시다|십시오)$/.test(t)) return true
  if (!/시다$/.test(t) || t.length < 3) return false
  const code = t.charCodeAt(t.length - 3)
  return code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 === 17
}
export function countSentenceStyles(essayText) {
  const result = { formal: 0, plain: 0, minority: null, minoritySentences: [] }
  if (!essayText) return result
  const text = String(essayText)
  const masked = text.replace(QUOTE_SPAN_RE, m => ' '.repeat(m.length))
  const formalSentences = []
  const plainSentences = []
  for (const m of masked.matchAll(/[^.!?\n]+[.!?]*/g)) {
    // 끝 기호(따옴표·물결·말줄임·괄호 등) 제거 후 끝맺음만 본다 (마스킹된 본문 기준)
    const s = m[0].trim().replace(/["'”’」』)\]~…ㅋㅎㅠㅜ!?.\s]+$/, '')
    if (!s) continue
    // 문장 앞에 통째로 따옴표인 대화문이 붙어 있으면("밥 먹어요." 동생이 말했다.) 마스킹된 앞 공백만큼 건너뛰어 원문을 자른다
    const lead = m[0].length - m[0].trimStart().length
    const original = text.slice(m.index + lead, m.index + m[0].length).trim()
    // step659: '아니다'는 끝글자가 '니다'라 존댓말로 잘못 세던 사각지대 — 존댓말 검사보다 먼저 반말로 분류.
    //   배경: 핸드오버 §13 실사례 "아니다→아니에요" 10건이 분포에서 존댓말로 세어져 문체역행 필터도 꺼졌음(step658 보고).
    if (/아니다$/.test(s)) { result.plain++; plainSentences.push(original) }
    // step696: 존댓말 청유형('-ㅂ시다/-읍시다')·'-십시오'는 존댓말로 분류('다'로 끝나도 반말이 아님).
    else if (isPoliteEnding(s)) { result.formal++; formalSentences.push(original) }
    else if (/(니다|요)$/.test(s)) { result.formal++; formalSentences.push(original) }
    else if (/다$/.test(s)) { result.plain++; plainSentences.push(original) }
  }
  const { formal, plain } = result
  if (formal + plain < 2 || formal === 0 || plain === 0 || formal === plain) return result
  result.minority = formal < plain ? 'formal' : 'plain'
  result.minoritySentences = (result.minority === 'formal' ? formalSentences : plainSentences).slice(0, MINORITY_MAX)
  return result
}

// step560: 반말→존댓말 변환 교정인지 판정 — 문체역행 필터의 항목 단위 조건.
// original 끝이 반말 '다'류(단 '니다'·'습다' 제외)이고 correction 끝이 존댓말이면 true.
// '습다' 제외 이유: '해결했습다'는 '습니다' 오타라 반말이 아님 — 과거 isStyleChange(step393,
// step409 제거)가 이 오타 교정까지 죽였던 실패 재발 방지.
function isPlainToPoliteChange(original, correction) {
  if (!original || !correction) return false
  // 한 쌍(문장 조각 또는 전체 문자열)에 대한 판정. step697 이전의 함수 본문 그대로다.
  const judge = (orig, corr) => {
    const o = String(orig).trim().replace(/["'”’」』)\]~…\s]+$/, '').replace(/[.!?]+$/, '')
    const c = String(corr).trim()
    const politeEnd = /(습니다|ㅂ니다|입니다|됩니다|합니다|닙니다|어요|아요|에요|예요|해요|이에요|세요)[.!?]?$/.test(c) // step659: '닙니다'('아닙니다') 추가
    if (!politeEnd) return false
    // step659: '아니다'는 반말 종결이라 '니다' 제외 규칙에서 뺀다('아니다→아니에요'·'아니다→아닙니다'를 반말→존댓말로 판정).
    if (/아니다$/.test(o)) return true
    // step696: original이 존댓말 청유형('-ㅂ시다/-읍시다')·'-십시오'면 반말이 아니므로 반말→존댓말 변환이 아니다.
    if (isPoliteEnding(o)) return false
    return /다$/.test(o) && !/니다$/.test(o) && !/습다$/.test(o)
  }
  // step697: 문장 조각 단위 판정. original이 문장 경계를 걸쳐 다음 문장 첫 단어까지 물면("싶다. 가장"→"싶어요. 가장",
  //   "생각한다. 그러니"→"생각해요. 그러니", 11/2 실사례) 끝글자가 '가장'·'그러니'로 떨어져 필터를 빠져나갔다.
  //   [.!?]+ 뒤 공백에서 조각내 같은 순서끼리 판정하고 하나라도 true면 true. 조각 수가 다르면 공통 길이까지만.
  //   마지막에 전체 문자열 판정을 한 번 더 한다. 조각이 하나뿐이면 조각 판정과 전체 판정이 같아 종전 결과와 동일.
  const pieces = (v) => String(v).trim().split(/(?<=[.!?])\s+/).filter(Boolean)
  const os = pieces(original)
  const cs = pieces(correction)
  const n = Math.min(os.length, cs.length)
  for (let i = 0; i < n; i++) {
    if (judge(os[i], cs[i])) return true
  }
  return judge(original, correction)
}

// 🆕 step609: 문체역행 치환 — original이 '~입이다' 꼴 오타('입니다'·'이다' 혼동)이고 correction이 '~입니다'면,
// 반말 압도 글에서는 폐기하지 않고 correction만 '이다'형으로 바꿔 통과시킨다("말입이다→말이다", "때문입이다→때문이다").
// 배경: 9/3 "때문입이다"·10/8 "말입이다" 실사례 — 오타는 분명한데 AI가 '입니다'로 고쳐 문체역행에 걸려 통째로 사라졌음.
// correction 끝이 '입니다'가 아니면(예: '~이에요') null → 기존대로 폐기. 반말 글이 아닐 때는 이 함수를 타지 않는다.
function toPlainIdaCorrection(original, correction) {
  if (!original || !correction) return null
  const o = String(original).trim().replace(/["'”’」』)\]~…\s]+$/, '').replace(/[.!?]+$/, '')
  if (!/입이다$/.test(o)) return null
  const m = String(correction).trim().match(/^([\s\S]*)입니다([.!?]*)$/)
  if (!m) return null
  return `${m[1]}이다${m[2]}`
}

// 🆕 공백 허용 매칭: original을 본문에서 찾되, 못 찾으면 공백(\s — 전각공백 　·BOM 포함)을
// 무시하고 매칭한 뒤, 원본 essayText의 실제 구간 인덱스로 환산해 반환한다.
// 하이라이트 4곳과 저장 보정(snap)에서 공용으로 쓴다.
// 반환: { start, end, exact, ambiguous } 또는 null.
//  - exact=true  : 공백까지 정확히 일치(지금 잘 되던 경우 — 동작 불변)
//  - exact=false : 공백 무시로 찾음. ambiguous=true면 공백무시 매칭이 2곳 이상(모호)
// ★위치가 불확실(null)하면 호출부에서 "그 correction은 조용히 건너뛴다"(억지로 긋지 않음).
export function findOriginalRange(essayText, original) {
  if (!essayText || !original) return null

  // 1) 정확 일치 — 지금 잘 되는 건 그대로
  const i = essayText.indexOf(original)
  if (i !== -1) return { start: i, end: i + original.length, exact: true, ambiguous: false }

  // 2) 공백 무시 매칭: 본문에서 공백 제거 + 각 글자의 원본 인덱스 매핑
  let essayNoWs = ''
  const map = [] // map[k] = essayNoWs의 k번째 글자가 원본 essayText에서 갖는 인덱스
  for (let idx = 0; idx < essayText.length; idx++) {
    const ch = essayText[idx]
    if (!/\s/.test(ch)) { // \s는 　(전각공백)·﻿(BOM) 포함
      essayNoWs += ch
      map.push(idx)
    }
  }
  const origNoWs = original.replace(/\s/g, '')
  if (!origNoWs) return null

  const j = essayNoWs.indexOf(origNoWs)
  if (j === -1) return null
  const j2 = essayNoWs.indexOf(origNoWs, j + 1)

  // 공백 포함 실제 구간으로 환산: 시작 = 첫 글자의 원본 인덱스, 끝 = 마지막 글자의 원본 인덱스 + 1
  const start = map[j]
  const end = map[j + origNoWs.length - 1] + 1
  return { start, end, exact: false, ambiguous: j2 !== -1 }
}

// 🆕 (B) 저장 보정: original을 본문의 실제 문자열로 스냅 — "확실할 때만".
// exact로 찾히면(공백 손 안 댐) / 못 찾으면(null) / 공백무시가 모호하면(2곳+) → 손대지 않음.
// 공백무시로 '정확히 한 곳'에서 찾았을 때만 original을 본문 실제 구간으로 교체(correction·reason은 불변).
function snapOriginalToEssay(c, essayText) {
  if (!c || !c.original) return c
  const range = findOriginalRange(essayText, c.original)
  if (!range || range.exact || range.ambiguous) return c
  const actual = essayText.slice(range.start, range.end)
  if (!actual || actual === c.original) return c
  return { ...c, original: actual }
}

// 🆕 mergeCorrections의 본체 — 필터에서 폐기된 항목까지 함께 반환하는 버전.
// 오교정 자동 감시(품질 모니터)에서 "AI가 뭘 잘못 시도했는지"를 기록하기 위한 관찰 지점.
// 반환: { corrections: [...최종 배열...], dropped: [...폐기 항목(+drop_reason)...] }
//  - drop_reason '안않오교정': isInvalidAnhToAn에 걸린 항목 (AI·규칙기반 양쪽 경로)
//  - drop_reason '불가능형태': isImpossibleCorrection에 걸린 항목
//  - drop_reason '문체역행': 반말 압도 글에서 반말→존댓말로 바꾸는 항목 (step560)
//  - drop_reason '띄어쓰기변형': 공백 없는 긴 original에서 글자를 빼거나 3자 이상 바꾼 띄어쓰기 교정 (step623)
//  - drop_reason '복합어분리': 사전 등재 합성어(COMPOUND_WORDS)를 띄우라는 교정 (step649)
//  - 무의미 교정(original===correction)과 중복 회피(dedup)는 오교정이 아니므로 기록 안 함.
export function mergeCorrectionsDetailed(aiCorrections, essayText) {
  const dropped = []
  // AI corrections 정규화: 필드가 비문자열(undefined/숫자/객체)이어도 이후 단계·저장·화면이 안전하게.
  // original이 없거나 빈 항목은 화면에 표시 불가라 제거. (규칙 기반 산출물은 전부 문자열이라 영향 없음)
  const normalized = (Array.isArray(aiCorrections) ? aiCorrections : [])
    .map(c => {
      if (!c || typeof c !== 'object') return null
      const original = c.original == null ? '' : String(c.original)
      const correction = c.correction == null ? '' : String(c.correction)
      const reason = c.reason == null ? '' : String(c.reason)
      if (!original.trim()) return null
      return { ...c, original, correction, reason }
    })
    .filter(Boolean)
  // AI corrections에서 안/않 오교정을 먼저 폐기(원문이 이미 맞으므로 대체 교정 만들지 않음)
  // 이어서 original을 본문 실제 문자열로 스냅(확실할 때만) — 띄어쓰기 교정에서 AI가
  // 공백을 '정리'해 본문과 어긋나던 original을 미래 저장분에 한해 바로잡는다.
  const ai = normalized
    .filter(c => {
      if (isInvalidAnhToAn(c.original, c.correction)) {
        dropped.push({ ...c, drop_reason: '안않오교정' })
        return false
      }
      return true
    })
    .map(c => snapOriginalToEssay(c, essayText))
  const ruleBased = findRuleBasedErrors(essayText)

  // AI가 이미 잡은 original을 set으로 만들기 (중복 회피)
  const aiOriginals = new Set(ai.map(c => c.original).filter(Boolean))

  // 규칙 기반에서 AI가 안 잡은 것만 추가
  for (const rb of ruleBased) {
    // 🆕 step257: 규칙기반 경로에도 안/않 오교정 가드 적용 (맞는 '않'을 '안'으로 바꾸는 항목 폐기)
    if (isInvalidAnhToAn(rb.original, rb.correction)) {
      dropped.push({ ...rb, drop_reason: '안않오교정' })
      continue
    }
    // 정확히 같은 original이 AI에 있으면 건너뛰기
    if (aiOriginals.has(rb.original)) continue
    // 또는 AI의 어떤 original이 이 ruleBased의 original을 포함하면 건너뛰기
    // (예: AI가 "왔다.그래서 아침에"로 잡았다면, "왔다.그래서"는 중복)
    const isContained = ai.some(c =>
      c.original && String(c.original).includes(rb.original)
    )
    if (isContained) continue

    ai.push(rb)
  }

  // 🆕 original과 correction이 사실상 동일한(고칠 게 없는) 교정 제거.
  // 예: AI가 "제 4조" → "제 4조"처럼 똑같이 주는 경우.
  // trim 후 같을 때만 버림 → 내부 공백이 다른 유효 띄어쓰기 교정("제 4조"→"제4조")은 유지.
  // (무의미 교정은 노이즈라 dropped에도 넣지 않음)
  // step598: 비교 전에 정규화 — 눈에는 같은데 코드만 다른 쌍("여름 방학"→"여름 방학": NBSP·전각 공백·
  // zero-width·자모 분리(NFD)·연속 공백)이 저장되던 것을 원천 차단. 비교에만 쓰고 저장값은 그대로 둔다.
  const normalizeForNoopCheck = (v) => String(v == null ? '' : v)
    .normalize('NFC')
    .replace(/[   -‍  ⁠　﻿]/g, ' ')  // NBSP·전각·zero-width류 → 일반 공백
    .replace(/\s+/g, ' ')
    .trim()
  const filtered = ai.filter(c => {
    const o = normalizeForNoopCheck(c && c.original)
    const k = normalizeForNoopCheck(c && c.correction)
    if (!o) return false   // original 없으면 화면에 표시 불가 → 제거
    return o !== k         // 정규화 후 완전히 같으면(고칠 것 없음) 제거
  }).filter(c => {
    if (isImpossibleCorrection(c.correction)) {
      dropped.push({ ...c, drop_reason: '불가능형태' })
      return false
    }
    return true
  }).filter(c => {
    // 🆕 step649: 복합어분리 폐기 — 사전 등재 합성어(가전제품·매일매일·어린아이…)를 띄우라는 교정(AI·규칙 경로 불문).
    if (isCompoundSplitCorrection(c.original, c.correction)) {
      dropped.push({ ...c, drop_reason: '복합어분리' })
      return false
    }
    return true
  }).filter(c => {
    // 🆕 step623: 띄어쓰기변형 폐기 — 공백 없는 20자 이상 구간을 가진 original에서 글자가 3자 이상 사라지거나 바뀐 교정.
    //   규칙 기반 항목은 original이 짧아 검사 대상이 아니고, 공백 있는 일반 교정도 손대지 않는다.
    const sp = checkSpacingIntegrity(c.original, c.correction)
    if (sp.checked && !sp.ok) {
      dropped.push({ ...c, drop_reason: '띄어쓰기변형' })
      return false
    }
    return true
  })

  // 🆕 step560: 문체역행 폐기 — 반말 다수 글(plain > formal && plain ≥ 3)에서 발동.
  // 반말→존댓말 오교정이 프롬프트 금지(step485) 후에도 재발(7/23 대구범어초·7/24 신리초 등
  // 누적 4건)해 코드 레벨 결정적 차단으로 전환. 과거 isStyleChange(step393→409 제거)는
  // 문장 단독 판정이라 옳은 통일 지적·오타 교정까지 죽였음 — essay 전체 다수결로 그 실패 방지.
  // 동률(plain === formal)·존댓말 다수 글·짧은 글(반말 3문장 미만)은 일절 손대지 않는다.
  // step658: 발동 조건을 formal ≤ 1 → plain > formal로 확장(존댓말 우선 원칙의 코드 쪽 짝).
  //   배경(10/14~10/29, 핸드오버 §13 문체개입 감시 판정 정정): 반말 13~17:존댓말 1~2 글에서 AI가 프롬프트 금지를
  //   어기고 반말 한 문장만 존댓말로 바꾼 교정 10건 이상 저장. 종전 조건은 존댓말 2문장만 있어도 필터가 꺼졌다.
  const { formal, plain } = countSentenceStyles(essayText)
  const styleGuardOn = plain > formal && plain >= 3
  // step609: '~입이다' 오타는 폐기 대신 correction을 '이다'형으로 치환해 통과(toPlainIdaCorrection). 그 외는 기존대로 폐기.
  //   reason이 '입니다/습니다'를 말해 새 correction과 어긋나면 반말 기준 문구로 바꾸고, 아니면 AI reason 유지.
  const corrections = !styleGuardOn ? filtered : filtered.map(c => {
    if (!isPlainToPoliteChange(c.original, c.correction)) return c
    const plainIda = toPlainIdaCorrection(c.original, c.correction)
    if (plainIda) {
      const reason = /입니다|습니다/.test(String(c.reason || ''))
        ? "'입이다'는 없는 말이에요. 이 글은 반말로 썼으니 '이다'로 써요"
        : c.reason
      return { ...c, correction: plainIda, reason }
    }
    dropped.push({ ...c, drop_reason: '문체역행' })
    return null
  }).filter(Boolean)

  return { corrections, dropped }
}

// 기존 호출부용 래퍼 — 최종 corrections만 반환 (동작 불변).
export function mergeCorrections(aiCorrections, essayText) {
  return mergeCorrectionsDetailed(aiCorrections, essayText).corrections
}
