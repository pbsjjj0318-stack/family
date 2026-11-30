/* 구글 드라이브 사진 저장 설정 (drive-config.js)
   아래 세 값이 비어 있으면 앨범은 이 기기(IndexedDB)에만 저장합니다.
   콘솔에서 만든 값을 넣으면 앨범이 자동으로 드라이브 모드로 바뀌고,
   앨범 탭 위쪽 안내가 “가족 드라이브에 저장됩니다”로 바뀝니다.
   순서는 저장소의 SETUP-DRIVE.md 에 적어 두었습니다. */

window.DRIVE_CONFIG = {
  /* OAuth 클라이언트 ID (웹 애플리케이션). 예: '123456789012-abc123.apps.googleusercontent.com' */
  CLIENT_ID: '',

  /* 가족 공유 폴더의 ID. 폴더를 열었을 때 주소의 /folders/ 뒤 문자열입니다. */
  FOLDER_ID: '',

  /* 권한 범위. 가족이 함께 보는 공유 폴더를 쓰려면 아래 전체 드라이브 범위가 필요합니다.
     (drive.file 은 앱이 직접 만든 파일만 보여 가족 공유가 되지 않습니다.)
     https://www.googleapis.com/auth/drive */
  SCOPE: ''
};
