import { RELEASE_CONFIG } from "./release-config.js";

document.querySelector("[data-release-version]").textContent =
  RELEASE_CONFIG.appVersion;

const hasOperator = Boolean(RELEASE_CONFIG.operatorName.trim());
const hasContact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
  RELEASE_CONFIG.contactEmail.trim(),
);

document.querySelector("[data-operator]").textContent = hasOperator
  ? RELEASE_CONFIG.operatorName
  : "发布主体待配置（上架阻断项）";
document.querySelector("[data-contact]").textContent = hasContact
  ? RELEASE_CONFIG.contactEmail
  : "联系邮箱待配置（上架阻断项）";
document.querySelector("[data-release-contact-note]").textContent =
  hasOperator && hasContact
    ? "如对本说明或本地数据有疑问，请通过上方邮箱联系运营主体。"
    : "正式发布前，必须以实际运营主体名称和有效邮箱替换以上占位信息。";
document.querySelector("[data-release-notice]").textContent =
  hasOperator && hasContact
    ? "本页说明当前版本的本地数据、权限与删除方式；发布日期和适用地区以正式商店页面为准。"
    : "当前为发布候选页，运营主体和联系邮箱尚未配置，不得作为正式上架隐私政策提交。";
