import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {Request} from '../Request';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SECONDS = 300;

export interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  name?: string;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

interface JwtPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  email?: string;
  name?: string;
}

let cachedCerts: Record<string, string> | undefined;
let cachedCertsExpiry = 0;
let cachedProjectId: string | null | undefined;

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function getFirebaseProjectId(): string | undefined {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  if (process.env.GOOGLE_CLOUD_PROJECT) {
    return process.env.GOOGLE_CLOUD_PROJECT;
  }
  if (cachedProjectId !== undefined) {
    return cachedProjectId ?? undefined;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {projectId?: string};
      cachedProjectId = typeof parsed.projectId === 'string' && parsed.projectId ? parsed.projectId : null;
      return cachedProjectId ?? undefined;
    }
  } catch (err) {
    console.warn('Could not read firebase-applet-config.json for projectId:', err);
  }
  cachedProjectId = null;
  return undefined;
}

async function fetchPublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCertsExpiry) {
    return cachedCerts;
  }

  const response = await fetch(FIREBASE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public keys: HTTP ${response.status}`);
  }

  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = certs;
  cachedCertsExpiry = now + Math.max(60, maxAgeSeconds) * 1000;
  return certs;
}

/**
 * Verifies a Firebase Auth ID token (RS256 JWT) against Google's public X.509
 * certificates (or a supplied key map for unit testing).
 */
export async function verifyFirebaseIdToken(
  token: string,
  options?: {projectId?: string; publicKeys?: Record<string, string>; nowSeconds?: number},
): Promise<VerifiedFirebaseUser | undefined> {
  const projectId = options?.projectId ?? getFirebaseProjectId();
  if (!projectId) {
    return undefined;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return undefined;
  }

  let header: JwtHeader;
  let payload: JwtPayload;
  try {
    header = JSON.parse(decodeBase64Url(parts[0]).toString('utf-8')) as JwtHeader;
    payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf-8')) as JwtPayload;
  } catch {
    return undefined;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return undefined;
  }

  const nowSeconds = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds - CLOCK_SKEW_SECONDS) {
    return undefined;
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + CLOCK_SKEW_SECONDS) {
    return undefined;
  }
  if (payload.aud !== projectId) {
    return undefined;
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    return undefined;
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return undefined;
  }

  let keys: Record<string, string>;
  try {
    keys = options?.publicKeys ?? await fetchPublicCerts();
  } catch (err) {
    console.error('Error fetching Firebase public certs:', err);
    return undefined;
  }

  const cert = keys[header.kid];
  if (!cert) {
    return undefined;
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = decodeBase64Url(parts[2]);
    if (!verifier.verify(cert, signature)) {
      return undefined;
    }
  } catch {
    return undefined;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

/**
 * Extracts and verifies the Firebase Auth Bearer token from an incoming HTTP request.
 * Returns undefined when no Authorization header is present or the token is invalid.
 */
export function extractRequestFirebaseUser(req: Request): Promise<VerifiedFirebaseUser | undefined> {
  const authHeader = req.headers['authorization'];
  const headerValue = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerValue || !headerValue.startsWith('Bearer ')) {
    return Promise.resolve(undefined);
  }
  const token = headerValue.slice('Bearer '.length).trim();
  if (!token) {
    return Promise.resolve(undefined);
  }
  return verifyFirebaseIdToken(token);
}
