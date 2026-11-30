# 가족 앨범 사진을 구글 드라이브로 (SETUP-DRIVE)

지금은 사진이 **각자 폰 안(IndexedDB)** 에만 저장됩니다. 이 문서는 사진을 **가족이 함께 보는 구글 드라이브 폴더**로 옮기는 순서입니다.
정해 둔 구조(2026-12-01 01:57 확인): **글 데이터(일정·할일·숙제·메모)는 Firebase, 사진만 구글 드라이브.**

준비물: 병수 님 구글 계정(`pbsjjj0318@gmail.com`) 하나. **카드 등록은 필요 없습니다.** 구글 드라이브는 무료 15GB 안에서 씁니다.

---

## 1. 구글 클라우드 콘솔에서 프로젝트 만들기

1. https://console.cloud.google.com 접속 → 병수 님 구글 계정으로 로그인.
2. 위쪽 **프로젝트 선택** → **새 프로젝트**.
3. 프로젝트 이름: `family-album` (아무 이름이나 괜찮습니다) → **만들기**.
4. 만든 프로젝트가 선택되어 있는지 확인(위쪽 프로젝트 이름).

## 2. Google Drive API 켜기

1. 왼쪽 메뉴 **API 및 서비스 → 라이브러리**.
2. `Google Drive API` 검색 → 눌러서 **사용(Enable)**.

## 3. OAuth 동의 화면 만들기

1. **API 및 서비스 → OAuth 동의 화면**.
2. **사용자 유형: 외부(External)** → **만들기**.
3. 앱 정보
   - 앱 이름: `우리 가족`
   - 사용자 지원 이메일: `pbsjjj0318@gmail.com`
   - 개발자 연락처 이메일: `pbsjjj0318@gmail.com`
   - → **저장하고 계속하기**
4. **범위(Scopes) → 범위 추가 또는 삭제** → 아래 주소를 직접 입력해 추가:
   ```
   https://www.googleapis.com/auth/drive
   ```
   (민감한 범위라 ‘확인이 필요합니다’ 같은 안내가 뜨면 그대로 저장)
5. **테스트 사용자**에 세 계정을 넣습니다:
   - `pbsjjj0318@gmail.com`
   - `jungjinju0626@gmail.com`
   - `lily10186587@gmail.com`
6. **저장**. 게시 상태는 **테스트**로 그대로 둡니다. (검증/심사 신청은 하지 않습니다.)

## 4. OAuth 클라이언트 ID 만들기

1. **API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID**.
2. 애플리케이션 유형: **웹 애플리케이션**
3. 이름: `우리 가족 웹`
4. **승인된 자바스크립트 원본** — 추가:
   ```
   https://pbsjjj0318-stack.github.io
   ```
5. **승인된 리디렉션 URI** — 추가:
   ```
   https://pbsjjj0318-stack.github.io/family/
   ```
6. **만들기** → 나오는 **클라이언트 ID**를 복사합니다.
   (`...apps.googleusercontent.com` 으로 끝나는 값. 비밀 키(client secret)는 이 앱에서 쓰지 않습니다.)

## 5. 가족 공유 폴더 만들기 → FOLDER_ID 얻기

1. 드라이브(https://drive.google.com)에서 새 폴더 **`우리 가족 사진`** 을 만듭니다. **병수 님이 소유**합니다.
2. 폴더에서 **공유** → 아내분(`jungjinju0626@gmail.com`)과 예주(`lily10186587@gmail.com`)를 **편집자**로 추가.
3. 폴더를 열고 주소창을 봅니다:
   ```
   https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz
   ```
   `folders/` 뒤의 문자열(`1AbCd…`)이 **FOLDER_ID** 입니다.

## 6. 값 넣고 배포하기

`projects/family/drive-config.js` 를 열어 세 값을 채웁니다.

```js
window.DRIVE_CONFIG = {
  CLIENT_ID: '복사한 클라이언트 ID',
  FOLDER_ID: '공유 폴더 주소의 folders/ 뒤 문자열',
  SCOPE: 'https://www.googleapis.com/auth/drive'
};
```

커밋 → GitHub 에 올리면 Pages 가 자동으로 다시 배포합니다.
폰에서 앱을 새로 열면 **앨범 탭 위쪽 안내가 “가족 드라이브에 저장됩니다”** 로 바뀌고 **‘드라이브 연결하기’** 버튼이 나옵니다.

## 7. 세 명 폰에서 확인하기

1. 앨범 탭 → **드라이브 연결하기** → 가족 구글 계정 선택.
2. **“Google에서 확인하지 않은 앱”** 화면이 나오면 → **고급** → **‘(안전하지 않음)으로 이동’** → **계속** → 권한 허용.
3. 사진을 한 장 올리고, 다른 가족 폰에서 같은 앱을 열어 그 사진이 보이는지 확인.
   (각자 자기 구글 계정으로 한 번씩 연결해야 합니다.)

---

## 꼭 알아 둘 제약 (사실 그대로)

- **`drive.file` 범위로는 가족 공유가 안 됩니다.** `drive.file` 은 “그 앱이 직접 만든 파일”만 보여 줍니다. 그래서 남이 올린 사진은 목록에 나오지 않습니다. 공유 폴더를 함께 쓰려면 **`https://www.googleapis.com/auth/drive`(드라이브 전체)** 범위가 필요합니다.
- **전체 드라이브 범위는 ‘민감한 범위’** 입니다. 구글 검증(심사)을 받지 않은 앱은 처음 연결할 때 **“확인되지 않은 앱” 경고**를 한 번 넘겨야 합니다(7번 2단계). 검증을 받으면 경고가 사라지지만, 개인정보처리방침 공개·도메인 소유 확인 같은 절차가 필요하고 가족 3명이 쓰는 데는 필수가 아닙니다.
- **테스트 모드에서는 테스트 사용자로 등록한 계정만** 쓸 수 있습니다(최대 100명). 위 세 계정을 넣어 두면 가족이 쓰는 데 문제없습니다.
- 이 앱은 로그인 토큰을 **저장하지 않고 메모리에만** 둡니다(세션마다 새로 받음). 그래서 오래 지나 다시 열면 ‘드라이브 연결하기’를 한 번 더 눌러야 할 수 있습니다.
- **카드 등록은 필요 없습니다.** 드라이브 API 사용과 15GB 무료 용량 안에서 동작합니다.
- **Firebase Storage 는 쓰지 않습니다.** 새 Firebase 프로젝트에서 Storage 를 쓰려면 Blaze(카드 등록)로 올려야 해서, 무료·카드 없음 원칙에 어긋납니다.

## 참고: 앱이 드라이브에 하는 일

| 하는 일 | 호출 |
|---|---|
| 목록 | `GET https://www.googleapis.com/drive/v3/files?q='FOLDER_ID' in parents and trashed = false and mimeType contains 'image/'` (`orderBy=createdTime desc`) |
| 올리기 | `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart` — 축소한 JPEG + `name` + `parents:[FOLDER_ID]` + `appProperties{caption, date, uploadedBy}` |
| 보기 | 썸네일은 `thumbnailLink`, 크게 보기는 `GET files/{id}?alt=media` |
| 설명·날짜 고치기 | `PATCH files/{id}` — `name`·`appProperties` |
| 지우기 | `PATCH files/{id}` — `{ trashed: true }` (완전 삭제하지 않고 휴지통으로) |

지운 사진은 드라이브 **휴지통**에 30일간 남습니다. 완전히 지우려면 드라이브에서 휴지통을 비우면 됩니다.
