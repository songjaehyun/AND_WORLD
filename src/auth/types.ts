export interface PlayerProfile {
  uid: string;
  username: string;
  nickname: string;
  email: string;
  createdAt: number;
}

export type AuthSession =
  | {
      kind: 'player';
      uid: string;
      username: string;
      nickname: string;
      email: string;
    }
  | {
      kind: 'admin';
      uid: string;
      nickname: string;
      email: string;
    };

export type SignupInput = {
  username: string;
  password: string;
  nickname: string;
  email: string;
};

export type LoginInput = {
  /** Login id = username */
  username: string;
  password: string;
};

export type AuthResult =
  | { ok: true; session: AuthSession }
  | { ok: false; reason: string };

/**
 * Recovery is stubbed this PR: we store email on the profile / username index
 * so a later flow can email a one-time code. No code send/verify yet.
 */
export type RecoveryStubResult = {
  ok: false;
  stubbed: true;
  reason: string;
};
