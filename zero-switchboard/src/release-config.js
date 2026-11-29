// 上线前必须填写运营主体和有效联系方式；发布自检会阻止空值继续。
export const RELEASE_CONFIG = Object.freeze({
  appVersion: "0.9.2",
  privacyVersion: 2,
  ageRating: "12+",
  ageNotice: "含悬疑、惊吓与深夜氛围，建议 12 岁以上玩家体验。",
  operatorName: "",
  contactEmail: "",
  productionOrigin: "",
  targetPlatform: "H5 / PWA",
  rewardedAdUnitId: "",
  nativeWrappersReady: false,
  storeFinalScreenshotsReady: false,
  wechatMinigameReady: false,
});
