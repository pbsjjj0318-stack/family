/* 우리 가족 앱 — 파이어베이스 설정
 *
 * 지금은 값이 비어 있어서 '미리보기 모드'(이 기기 localStorage 에만 저장)로 열립니다.
 * 가족 셋이 같은 내용을 함께 보려면 아래 값을 채우면 됩니다.
 *
 * 값을 어디서 얻는지 (자세한 순서는 SETUP-FIREBASE.md):
 *   1) https://console.firebase.google.com 에서 무료(Spark) 프로젝트를 만듭니다.
 *   2) 프로젝트 설정(⚙) > 일반 > 내 앱 > 웹 앱(</>) 추가 → 앱 등록
 *   3) 화면에 나오는 firebaseConfig 객체의 값을 그대로 아래에 옮겨 적습니다.
 *   4) 빌드 > Firestore Database 만들기 (프로덕션 모드 → 규칙은 firestore.rules 참고)
 *   5) 빌드 > Authentication > 로그인 방법 > Google 사용 설정
 *      Authentication > Settings > 승인된 도메인에 pbsjjj0318-stack.github.io 추가
 *   6) allowedEmails 에 들어갈 수 있는 세 분의 구글 계정 주소를 적습니다.
 *
 * 값이 하나라도 비어 있으면 앱은 자동으로 미리보기 모드로 열립니다(오류 나지 않음).
 */
window.FAMILY_CONFIG = {
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  },

  // 문서 하나에 전체 상태를 담습니다: families/{familyId}
  familyId: 'main',

  // 앱에 들어올 수 있는 구글 계정 (비워 두면 '로그인한 사람 누구나'가 됩니다.
  // 보안 규칙도 같은 주소로 막아야 실제로 안전합니다 — firestore.rules 참고)
  allowedEmails: [
    // 'pbsjjj0318@gmail.com',
    // 'yeju@gmail.com',
    // 'wife@gmail.com'
  ]
};
