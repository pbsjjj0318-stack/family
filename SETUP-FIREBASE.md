# 파이어베이스 연결하기 (병수 님이 이어서 할 일)

지금 배포본은 **미리보기 모드**(이 폰에만 저장)로 열립니다.
가족 셋이 같은 내용을 함께 보려면 아래 순서대로 콘솔에서 작업한 뒤, `firebase-config.js` 값만 채우면 됩니다.
**무료(Spark) 요금제만 씁니다. 카드 등록이 필요한 Blaze로 올리지 마세요.**

---

## 1. 프로젝트 만들기

1. https://console.firebase.google.com 접속 (가족 계정 중 하나, 보통 병수 님 구글 계정)
2. **프로젝트 추가** → 이름 예: `family-app` → 계속
3. Google 애널리틱스는 **사용 안 함**으로 해도 됩니다(무료 범위 유지에 도움).
4. 요금제는 **Spark(무료)** 인지 확인.

## 2. 웹 앱 등록 → 설정값 복사

1. 프로젝트 개요 옆 **⚙ 프로젝트 설정** → **일반** 탭 아래로 내려 **내 앱** → **웹 `</>`** 클릭
2. 앱 닉네임 예: `family-web` → **앱 등록**
3. 화면에 나오는 `firebaseConfig = { apiKey: "…", authDomain: "…", projectId: "…", storageBucket: "…", messagingSenderId: "…", appId: "…" }` 값을 **그대로** `firebase-config.js`의 같은 이름 칸에 붙여 넣기.

```js
window.FAMILY_CONFIG = {
  firebase: {
    apiKey: "AIza…",
    authDomain: "family-app-xxxx.firebaseapp.com",
    projectId: "family-app-xxxx",
    storageBucket: "family-app-xxxx.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abcdef"
  },
  familyId: "main",
  allowedEmails: ["pbsjjj0318@gmail.com", "…", "…"]
};
```

## 3. Firestore 데이터베이스 만들기

1. 왼쪽 메뉴 **빌드 > Firestore Database** → **데이터베이스 만들기**
2. 위치: `asia-northeast3 (서울)` 권장
3. 모드: **프로덕션 모드**로 만든 뒤, 아래 규칙을 붙여 넣습니다.
4. **규칙** 탭에 이 저장소의 `firestore.rules` 내용을 붙여 넣고 **게시**.
   - `pbsjjj0318@gmail.com`, `WIFE_EMAIL@gmail.com`, `YEJU_EMAIL@gmail.com` 세 줄을 실제 주소로 바꾸세요.
   - 규칙에 적는 주소와 `firebase-config.js`의 `allowedEmails`는 **같은 값**이어야 합니다.

> 문서는 앱이 처음 저장할 때 `families/main` 이 자동으로 생깁니다. 콘솔에서 미리 만들 필요 없습니다.

## 4. 구글 로그인 켜기

1. **빌드 > Authentication** → **시작하기**
2. **Sign-in method** 탭 → **Google** → 사용 설정 → 저장(프로젝트 지원 이메일 선택)
3. **Settings** 탭 → **승인된 도메인**에 아래 주소를 추가:
   - `pbsjjj0318-stack.github.io`
   - (`localhost`는 기본으로 들어 있습니다. 폰에서 바로 시험하려면 위 주소가 꼭 필요합니다.)
4. 같은 화면의 **승인된 도메인**에 `firebaseapp.com` 이 원래 들어 있는지 확인.

## 5. 값 채우고 올리기

1. `firebase-config.js` 수정 → 저장
2. GitHub에 올리기:

```sh
cd projects/family
git add firebase-config.js
git -c user.name="pbsjjj0318-stack" \
    -c user.email="pbsjjj0318-stack@users.noreply.github.com" \
    commit -m "파이어베이스 설정값 연결"
git push origin main
```

3. 1~2분 뒤 폰에서 앱을 새로 열기(위에서 아래로 당겨 새로고침).
   - 상단의 노란 ‘미리보기 모드’ 띠가 사라지고 **구글 계정으로 들어가기** 화면이 나오면 성공입니다.
   - 두 번째 사람이 같은 주소로 들어와 로그인하면 같은 내용을 봅니다.

## 6. 확인할 것

- [ ] 세 계정 모두 로그인되고, 허용하지 않은 계정은 ‘이 계정은 쓸 수 없어요’가 뜨는지
- [ ] 한 사람이 숙제를 체크하면 다른 사람 화면에 1~2초 안에 반영되는지
- [ ] 홈 · 가족 일정 · 예주 · 메모 네 탭이 모두 저장·유지되는지
- [ ] Firestore 사용량이 무료 한도(하루 읽기 5만·쓰기 2만) 안에 있는지 — 가족 규모에서는 충분합니다.

## 잘 안 될 때

| 증상 | 원인과 해결 |
|---|---|
| 계속 미리보기 모드로 열림 | `firebase-config.js` 값이 비었거나 오타. apiKey·projectId·appId 세 개가 꼭 있어야 합니다. |
| `auth/unauthorized-domain` | Authentication > Settings > 승인된 도메인에 `pbsjjj0318-stack.github.io` 추가. |
| `auth/popup-blocked` | 크롬에서 팝업 허용 후 다시 시도. |
| 로그인은 되는데 저장이 안 됨 | Firestore 규칙의 이메일 목록 확인(`request.auth.token.email`). 규칙 게시 여부도 확인. |
| ‘이 계정은 쓸 수 없어요’ | 그 계정이 `allowedEmails`에 없음. 목록에 추가하거나 다른 계정으로 로그인. |
| 예전 화면이 계속 보임 | 서비스워커 캐시. 폰 크롬 ⋮ > 설정 > 사이트 설정에서 이 사이트 데이터를 지우거나, 새로고침을 두 번. |
