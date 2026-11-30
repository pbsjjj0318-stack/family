/* 가족 앨범 저장 설정 (album-config.js)
   사진을 구글 앱스 스크립트 웹 앱(가족 드라이브 폴더)에 모읍니다.
   비워 두면 지금처럼 이 기기(IndexedDB)에만 저장합니다.

   ★ 기본은 '폰에서 한 번 넣기'입니다.
     가족 앱 → 앨범 탭 → 맨 아래 '가족 앨범(구글 드라이브) 연결' → 웹 앱 주소와 가족 암호를
     붙여넣으면 그 폰에만 저장됩니다(localStorage). 아래 값을 채우지 않아도 됩니다.

   ⚠ 이 저장소는 공개(Public)입니다. 아래에 실제 암호를 적으면 누구나 볼 수 있어
     사진을 보고 올릴 수 있게 됩니다. 꼭 필요할 때만, 그것도 기기마다 넣기 번거로울 때만
     쓰고, 그때는 암호를 따로 바꿔 주세요.

   순서는 SETUP-APPS-SCRIPT.md 에 적어 두었습니다. */

window.ALBUM_CONFIG = {
  /* 앱스 스크립트 배포 화면에서 복사한 '웹 앱 주소'
     예: 'https://script.google.com/macros/s/AKfycb.../exec' */
  SCRIPT_URL: '',

  /* 가족 앱에서 만든 '가족 암호'(Code.gs 의 SETTINGS.TOKEN 과 같은 값) */
  TOKEN: ''
};
