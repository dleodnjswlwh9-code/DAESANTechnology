// 공개 웹 앱 구성값만 입력하세요. 비밀번호나 서비스 계정 키는 여기에 넣지 마세요.
// 운영용 공개 설정. Firestore 규칙 및 App Check 강제 적용 확인 후 배포.
export const settings = {
  enabled: true,
  firebase: {
    apiKey: "AIzaSyBPEWp0vwDf7GoEKvliTYhXw7e1E9xSK8k",
    authDomain: "daesants.firebaseapp.com",
    projectId: "daesants",
    storageBucket: "daesants.firebasestorage.app",
    messagingSenderId: "130968727140",
    appId: "1:130968727140:web:80c3640d42c48637237971"
  },
  adminEmail: "dleodnjswlwh@naver.com", // 관리자 로그인용 이메일 (공개 웹 설정이므로 업무용 전용 계정 권장)
  adminUid: "eWK9CnbdFOdFmx1tSh9kH5SbpQb2", // Firebase Authentication에서 생성한 관리자 사용자 UID
  appCheckSiteKey: "6Lf_yVIuAAAAAP-WJIF_qDpnkneAB7-fkvP9DBcm", // reCAPTCHA Enterprise 공개 사이트 키
};
export function ready() {
  return settings.enabled === true &&
    ["apiKey","authDomain","projectId","appId"].every(k => typeof settings.firebase[k]==="string" && settings.firebase[k].trim()) &&
    !!settings.adminEmail.trim() && !!settings.adminUid.trim() && !!settings.appCheckSiteKey.trim();
}
