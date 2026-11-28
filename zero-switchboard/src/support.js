import { RELEASE_CONFIG } from "./release-config.js";

document.querySelector("[data-support-version]").textContent =
  RELEASE_CONFIG.appVersion;

const operator = RELEASE_CONFIG.operatorName.trim();
const email = RELEASE_CONFIG.contactEmail.trim();
const hasOperator = Boolean(operator);
const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

document.querySelector("[data-support-operator]").textContent = hasOperator
  ? operator
  : "发布主体待配置（上架阻断项）";

const emailLink = document.querySelector("[data-support-email]");
emailLink.textContent = hasEmail ? email : "客服邮箱待配置（上架阻断项）";
if (hasEmail) {
  emailLink.href = `mailto:${email}`;
} else {
  emailLink.removeAttribute("href");
}

document.querySelector("[data-support-notice]").textContent =
  hasOperator && hasEmail
    ? "支持入口已配置。正式商店页面仍以实际运营主体、适用地区和服务承诺为准。"
    : "当前为发布候选页。运营主体或客服邮箱尚未配置，不得作为正式客服入口提交。";
