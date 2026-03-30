export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  password: string;
}

export interface AuthUser {
  username: string;
  userKeyHash: string;
}

export interface AuthSession {
  token: string;
  expiresAtEpochMs: number;
  ttlSeconds: number;
  user: AuthUser;
}

export interface LoginResponse {
  success: boolean;
  message?: string;
  token?: string;
  expiresAtEpochMs?: number;
  ttlSeconds?: number;
  user?: AuthUser;
}

export interface TokenValidationResponse {
  success: boolean;
  valid: boolean;
  message?: string;
  expiresAtEpochMs?: number;
}
