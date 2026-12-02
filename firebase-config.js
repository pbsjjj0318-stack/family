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
    apiKey: 'AIzaSyDRZSA1Jx5XVyE_ZYJs5ZO0y9qyrR3c-XY',
    authDomain: 'famaily-app.firebaseapp.com',
    projectId: 'famaily-app',
    storageBucket: 'famaily-app.firebasestorage.app',
    messagingSenderId: '384872248553',
    appId: '1:384872248553:web:49c1f1756177968f53ac78'
  },

  // 문서 하나에 전체 상태를 담습니다: families/{familyId}
  familyId: 'main',

  // 앱에 들어올 수 있는 구글 계정 (이 세 계정만). 실제 차단은 firestore.rules 가 합니다.
  allowedEmails: [
    'pbsjjj0318@gmail.com',
    'jungjinju0626@gmail.com',
    'lily10186587@gmail.com'
  ]
};
