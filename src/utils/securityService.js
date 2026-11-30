// 驗證安全帳號：4~20碼，必須同時包含「英文字母」與「數字」，不可含特殊符號
export function validateSecurityAccount(account) {
  const trimmed = (account || "").trim();
  const hasLetter = /[a-zA-Z]/.test(trimmed);
  const hasNumber = /\d/.test(trimmed);
  const validChars = /^[a-zA-Z0-9]{4,20}$/.test(trimmed);
  return {
    valid: hasLetter && hasNumber && validChars,
    hasLetter,
    hasNumber,
    validChars
  };
}

// 驗證安全密碼：6~32碼，必須同時包含「英文字母」、「數字」與「特殊符號」
export function validateSecurityPassword(password) {
  const val = password || "";
  const hasLetter = /[a-zA-Z]/.test(val);
  const hasNumber = /\d/.test(val);
  const hasSpecial = /[^a-zA-Z0-9\s]/.test(val);
  const validLength = val.length >= 6 && val.length <= 32 && !/\s/.test(val);
  return {
    valid: hasLetter && hasNumber && hasSpecial && validLength,
    hasLetter,
    hasNumber,
    hasSpecial,
    validLength
  };
}

// 使用 Web Crypto API 進行 SHA-256 不可逆雜湊加密（不儲存明文密碼）
export async function hashSecurityCredential(account, password) {
  const normalized = `${account.trim().toLowerCase()}::${password}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 個資隱碼：遮罩 Email（例如 xli***@gmail.com）
export function maskEmail(email) {
  if (!email || !email.includes("@")) return "***";
  const [local, domain] = email.split("@");
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}***@${domain}`;
}

// 個資隱碼：遮罩手機號碼（例如 0987-***-372）
export function maskPhone(phone) {
  if (!phone) return "***";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return "***";
  return `${digits.slice(0, 4)}-***-${digits.slice(-3)}`;
}