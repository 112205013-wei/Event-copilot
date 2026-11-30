import { useState } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import {
  validateSecurityAccount,
  validateSecurityPassword,
  hashSecurityCredential
} from "../utils/securityService";
import { ShieldCheck, Lock, Eye, EyeOff, X, CheckCircle2, Circle } from "lucide-react";

export default function SecurityModal({
  mode, // "setup" | "unlock"
  uid,
  existingProfile,
  onClose,
  onSuccess
}) {
  const [account, setAccount] = useState(existingProfile?.securityAccount || "");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const accCheck = validateSecurityAccount(account);
  const pwdCheck = validateSecurityPassword(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (mode === "setup") {
      if (!accCheck.valid) {
        setErrorMsg("安全帳號必須為 4~20 碼，且同時包含英文字母與數字。");
        return;
      }
      if (!pwdCheck.valid) {
        setErrorMsg("安全密碼必須為 6~32 碼，且同時包含英文字母、數字與特殊符號。");
        return;
      }
      setSubmitting(true);
      try {
        const credentialHash = await hashSecurityCredential(account, password);
        const profileData = {
          securityAccount: account.trim(),
          credentialHash,
          updatedAt: serverTimestamp()
        };
        await setDoc(doc(db, "security_profiles", uid), profileData);
        onSuccess(profileData);
      } catch (err) {
        setErrorMsg("儲存安全設定失敗：" + err.message);
      } finally {
        setSubmitting(false);
      }
    } else {
      // unlock 驗證模式
      if (!existingProfile?.credentialHash) {
        setErrorMsg("尚未設定安全帳號密碼。");
        return;
      }
      setSubmitting(true);
      try {
        const inputHash = await hashSecurityCredential(account, password);
        if (inputHash === existingProfile.credentialHash) {
          onSuccess(existingProfile);
        } else {
          setErrorMsg("安全帳號或密碼錯誤，請重新確認大小寫與特殊符號。");
        }
      } catch (err) {
        setErrorMsg("驗證失敗：" + err.message);
      } finally {
        setSubmitting(false);
      }
    }
  };

  const RuleBadge = ({ ok, text }) => (
    <span className={`flex items-center gap-1 text-xs ${ok ? "text-emerald-600 font-medium" : "text-stone-400"}`}>
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
      {text}
    </span>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-stone-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-base text-stone-900">
            {mode === "setup" ? (
              <><ShieldCheck className="w-5 h-5 text-emerald-600" /> 設定專屬安全加密帳號與密碼</>
            ) : (
              <><Lock className="w-5 h-5 text-amber-600" /> 輸入安全帳密以解鎖保護</>
            )}
          </div>
          <button onClick={onClose} className="p-1 text-stone-400 hover:text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-stone-500 leading-relaxed">
          {mode === "setup"
            ? "設定後，您可以將籌備中的活動設為「未公開加密」，並自動遮罩報名者的 Email、手機與客製化個資，防止現場投屏或未授權瀏覽時外洩。"
            : "此資料已啟用加密隱私保護，請輸入您設定的安全帳號與密碼進行解鎖。"}
        </p>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              安全帳號（英文搭配數字）
            </label>
            <input
              type="text"
              required
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder="例如：nccu2026"
              className="w-full px-3.5 py-2 border border-stone-300 rounded-xl font-mono text-sm"
            />
            {mode === "setup" && (
              <div className="flex flex-wrap gap-3 mt-1.5">
                <RuleBadge ok={accCheck.hasLetter} text="含英文字母" />
                <RuleBadge ok={accCheck.hasNumber} text="含數字" />
                <RuleBadge ok={accCheck.validChars} text="4~20碼純英數" />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              安全密碼（英文、數字及特殊符號）
            </label>
            <div className="relative">
              <input
                type={showPwd ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="例如：Event@2026!"
                className="w-full px-3.5 py-2 pr-10 border border-stone-300 rounded-xl font-mono text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {mode === "setup" && (
              <div className="flex flex-wrap gap-3 mt-1.5">
                <RuleBadge ok={pwdCheck.hasLetter} text="含英文" />
                <RuleBadge ok={pwdCheck.hasNumber} text="含數字" />
                <RuleBadge ok={pwdCheck.hasSpecial} text="含特殊符號 (!@#$)" />
                <RuleBadge ok={pwdCheck.validLength} text="6~32碼" />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-xl"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-xl disabled:opacity-50"
            >
              {submitting ? "處理中..." : mode === "setup" ? "加密儲存設定" : "確認解鎖"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}