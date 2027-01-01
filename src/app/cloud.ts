import type { User } from 'firebase/auth';
import { firebaseReady } from './firebase';
import { parseProfile, type Profile } from './save';

export { firebaseReady };
export type { User };

/** Firebase paketi büyük olduğundan oyun açıldıktan sonra ayrı parça olarak yüklenir. */
const loadSdk = async () => (firebaseReady ? import('./firebase-sdk') : null);

async function requireSdk() {
  const sdk = await loadSdk();
  if (!sdk) throw new Error('not-configured');
  return sdk;
}

export function watchAuth(cb: (user: User | null) => void): void {
  void loadSdk()
    .then((sdk) => sdk?.onAuthStateChanged(sdk.auth, cb))
    .catch(() => {
      /* paket indirilemedi: oyun yerel kayıtla sürer */
    });
}

export async function signUp(email: string, password: string): Promise<void> {
  const sdk = await requireSdk();
  await sdk.createUserWithEmailAndPassword(sdk.auth, email, password);
}

export async function signIn(email: string, password: string): Promise<void> {
  const sdk = await requireSdk();
  await sdk.signInWithEmailAndPassword(sdk.auth, email, password);
}

export async function signInWithGoogle(): Promise<void> {
  const sdk = await requireSdk();
  await sdk.signInWithPopup(sdk.auth, new sdk.GoogleAuthProvider());
}

export async function signOutUser(): Promise<void> {
  const sdk = await loadSdk();
  if (sdk) await sdk.signOut(sdk.auth);
}

/** Buluttaki profili okur; kayıt yoksa ya da bozuksa null döner. */
export async function pullProfile(uid: string): Promise<Profile | null> {
  const sdk = await loadSdk();
  if (!sdk) return null;
  const snap = await sdk.getDoc(sdk.doc(sdk.db, 'profiles', uid));
  if (!snap.exists()) return null;
  return parseProfile(JSON.stringify(snap.data().profile ?? null));
}

export async function pushProfile(uid: string, profile: Profile): Promise<void> {
  const sdk = await loadSdk();
  if (sdk) await sdk.setDoc(sdk.doc(sdk.db, 'profiles', uid), { profile, updatedAt: Date.now() });
}

/** Firebase hata kodlarını kullanıcıya gösterilecek kısa Türkçe mesaja çevirir. */
export function authErrorMessage(err: unknown): string {
  const code = err instanceof Error && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'E-posta adresi geçersiz.';
    case 'auth/missing-password':
      return 'Şifre gerekli.';
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter olmalı.';
    case 'auth/email-already-in-use':
      return 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta ya da şifre hatalı.';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı, biraz sonra tekrar dene.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı yok gibi görünüyor.';
    default:
      return err instanceof Error && err.message === 'not-configured'
        ? 'Bu oyun kopyasında bulut girişi ayarlanmamış.'
        : 'Bir şeyler ters gitti, tekrar dene.';
  }
}
