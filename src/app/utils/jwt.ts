export interface JwtPayload {
  sub: string;
  role: string;
  name: string;
  email: string;
  iat: number;
  exp: number;
}

/** Decodifica el payload de un JWT (la firma solo la puede validar el servidor). */
export function decodeJwt(token: string | null): JwtPayload | null {
  if (!token) return null;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(base64).split('').map(char => '%' + ('00' + char.charCodeAt(0).toString(16)).slice(-2)).join(''));
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string | null): boolean {
  const payload = decodeJwt(token);
  return !payload?.exp || payload.exp * 1000 <= Date.now();
}
