import { firebaseReady, type User } from '../../app/cloud';
import { money } from '../../app/format';
import { canVibrate } from '../../app/haptics';
import { REFERRAL_SHARE_BONUS, REFERRAL_WELCOME_BONUS } from '../../app/referral';
import type { Profile } from '../../app/save';

export type Setting = keyof Profile['settings'];

export interface AuthState {
  authMode: 'signin' | 'signup';
  authBusy: boolean;
  authError: string | null;
}

const SETTING_LABELS: [Setting, string][] = [
  ['music', '🌊 Deniz sesi'],
  ['sound', '🔔 Oyun efektleri'],
  ['haptics', canVibrate() ? '📳 Titreşim' : '📳 Titreşim (bu cihaz desteklemiyor)'],
  ['drag', '☝️ Sürükleyerek olta kontrolü'],
];

export function settingsView(p: Profile, user: User | null, auth: AuthState): string {
  const toggles = SETTING_LABELS.map(
    ([key, label]) => `
      <button class="toggle" role="switch" data-act="toggle-setting" data-arg="${key}" aria-checked="${p.settings[key]}">
        <span>${label}</span><span class="toggle-knob"></span>
      </button>`,
  ).join('');
  const account = user ? loggedInView(user) : firebaseReady ? authFormView(auth) : notConfiguredView();
  return `
    ${toggles}
    <div class="row-label">Hesap</div>
    ${account}
    ${inviteView(p)}`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function inviteView(p: Profile): string {
  const r = p.referral;
  return `
    <div class="invite-card">
      <div class="invite-head">🎁 Arkadaşını Davet Et</div>
      <p class="auth-note">Linkini paylaş: arkadaşın ilk girişinde ${money(REFERRAL_WELCOME_BONUS)}, sen paylaşınca ${money(REFERRAL_SHARE_BONUS)} kazanırsın.</p>
      <div class="invite-code">${r.code}</div>
      <button class="btn primary" data-act="invite-share" ${r.sharedBonusClaimed ? 'disabled' : ''}>
        ${r.sharedBonusClaimed ? 'Paylaşıldı ✓' : `Paylaş · +${money(REFERRAL_SHARE_BONUS)}`}
      </button>
    </div>`;
}

function loggedInView(user: User): string {
  return `
    <p class="auth-note">${escapeHtml(user.email ?? 'Google hesabı')} ile giriş yaptın. İlerlemen buluta kaydediliyor, başka cihazdan aynı hesapla girip devam edebilirsin.</p>
    <button class="btn" data-act="account-signout">Çıkış Yap</button>`;
}

function notConfiguredView(): string {
  return `<p class="auth-note">Bu oyun kopyasında bulut girişi henüz ayarlanmamış.</p>`;
}

function authFormView(state: AuthState): string {
  const { authMode, authBusy, authError } = state;
  return `
    <div class="chips">
      <button class="chip ${authMode === 'signin' ? 'on' : ''}" data-act="account-mode" data-arg="signin">Giriş</button>
      <button class="chip ${authMode === 'signup' ? 'on' : ''}" data-act="account-mode" data-arg="signup">Kayıt Ol</button>
    </div>
    <label class="field">E-posta<input type="email" id="auth-email" autocomplete="email" placeholder="ornek@mail.com"></label>
    <label class="field">Şifre<input type="password" id="auth-pass" autocomplete="${authMode === 'signin' ? 'current-password' : 'new-password'}" placeholder="En az 6 karakter"></label>
    ${authError ? `<p class="auth-error">${escapeHtml(authError)}</p>` : ''}
    <button class="btn primary" data-act="account-submit" ${authBusy ? 'disabled' : ''}>${authBusy ? '…' : authMode === 'signin' ? 'Giriş Yap' : 'Kayıt Ol'}</button>
    <button class="btn" data-act="account-google" ${authBusy ? 'disabled' : ''}>Google ile devam et</button>
    <p class="auth-note">İlerlemen bu hesaba kaydedilir; başka cihazdan aynı hesapla girip devam edebilirsin.</p>`;
}
