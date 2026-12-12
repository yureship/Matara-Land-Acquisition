import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'auth_store.json');

export type UserRole =
  | 'super_admin'
  | 'system_admin'
  | 'divisional_secretary'
  | 'assistant_divisional_secretary'
  | 'land_officer'
  | 'section_head'
  | 'administrative_officer_2'
  | 'subject_officer'
  | 'landowner';

interface StoredUser {
  id: string;
  username: string;
  nic_number: string;
  full_name: string;
  role: UserRole;
  phone_number?: string;
  password_hash: string;
  is_active: boolean;
  ds_approved: boolean;
  approval_ref?: string;
  linked_parcel_ids?: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type RegistrationType = 'local' | 'foreign';
export type VideoCheckStatus = 'not_required' | 'pending' | 'scheduled' | 'passed' | 'failed';
export type AccessWorkflowStage =
  | 'submitted'
  | 'initial_verified'
  | 'recommended'
  | 'ds_approved'
  | 'account_activated'
  | 'rejected';

interface AccessRequestAuditEntry {
  id: string;
  stage: AccessWorkflowStage | 'otp_verified' | 'identity_verified' | 'notification';
  action: string;
  actor_name: string;
  actor_role: string;
  timestamp: string;
  note?: string;
}

interface LandownerAccessRequest {
  id: string;
  registration_type: RegistrationType;
  nic_number: string;
  passport_number?: string;
  full_name: string;
  parcel_number: string;
  contact_number: string;
  email?: string;
  residential_address?: string;
  request_note: string;
  // OTP Verification
  otp_verified?: boolean;
  otp_channel?: string;
  otp_verified_at?: string;
  // Scanned Identity & Title Documents (restricted to authorized officers only)
  nic_front_name?: string;
  nic_front_url?: string;
  nic_front_data_url?: string;
  nic_back_name?: string;
  nic_back_url?: string;
  nic_back_data_url?: string;
  passport_doc_name?: string;
  passport_doc_url?: string;
  passport_doc_data_url?: string;
  embassy_doc_name?: string;
  embassy_doc_url?: string;
  embassy_doc_data_url?: string;
  deed_doc_name?: string;
  deed_doc_url?: string;
  deed_doc_data_url?: string;
  survey_plan_doc_name?: string;
  survey_plan_doc_url?: string;
  survey_plan_doc_data_url?: string;
  // Supplemental Legal Proof
  verification_method?: string;
  verification_ref?: string;
  lawyer_name?: string;
  verification_doc_name?: string;
  verification_doc_url?: string;
  verification_doc_data_url?: string;
  identity_verified?: boolean;
  verified_by?: string;
  verified_at?: string;
  verification_note?: string;
  // Video Conference Verification (mandatory for Foreign, optional as-needed for Local)
  video_check_status?: VideoCheckStatus;
  video_check_date?: string;
  video_check_platform?: string;
  video_check_note?: string;
  video_verified_by?: string;
  // 4-Stage Official Workflow
  workflow_stage: AccessWorkflowStage;
  initial_verified?: boolean;
  initial_verified_by?: string;
  initial_verified_role?: string;
  initial_verified_at?: string;
  initial_verification_report?: string;
  land_officer_recommended?: boolean;
  land_officer_name?: string;
  land_officer_role?: string;
  land_officer_at?: string;
  land_officer_recommendation?: string;
  ds_final_approved?: boolean;
  ds_final_by?: string;
  ds_final_role?: string;
  ds_final_at?: string;
  ds_final_note?: string;
  activated_user_id?: string;
  activated_by?: string;
  activated_at?: string;
  notification_sent_at?: string;
  notification_channel?: string;
  audit_log?: AccessRequestAuditEntry[];
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

interface StoredOtpChallenge {
  id: string;
  target: string;
  channel: 'SMS' | 'Email';
  code_hash: string;
  expires_at: number;
  verified: boolean;
  created_at: string;
}

interface StoredLoginOtpChallenge {
  id: string;
  user_id: string;
  username: string;
  role: UserRole;
  phone_number: string;
  code_hash: string;
  attempts: number;
  expires_at: number;
  last_sent_at: number;
  created_at: string;
}

type SubmissionCategory = 'idea' | 'suggestion' | 'objection' | 'complaint' | 'request';
type SubmissionStatus = 'submitted' | 'officer_reviewed' | 'forwarded_to_ds' | 'ds_action_taken' | 'closed';

interface SubmissionAttachment {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  driveFileId?: string;
  previewDataUrl?: string;
  uploadedAt: string;
}

interface StoredSubmission {
  id: string;
  category: SubmissionCategory;
  source: 'public' | 'landowner';
  submitter_name: string;
  submitter_nic: string;
  submitter_phone: string;
  submitter_email: string;
  submitter_address?: string;
  project_code?: string;
  project_name?: string;
  parcel_id?: string;
  parcel_number?: string;
  subject: string;
  description: string;
  attachments: SubmissionAttachment[];
  status: SubmissionStatus;
  officer_action_note?: string;
  officer_name?: string;
  officer_acted_at?: string;
  forwarded_to_ds_at?: string;
  ds_decision_note?: string;
  ds_action_steps?: string;
  ds_officer_name?: string;
  ds_acted_at?: string;
  email_sent_at?: string;
  email_sent_to?: string;
  letter_printed_at?: string;
  created_at: string;
  updated_at: string;
}

interface StoredIssuedDocument {
  id: string;
  doc_kind: 'letter' | 'notice';
  notice_section_code?: string;
  notice_section_label?: string;
  project_id: string;
  project_code: string;
  project_name: string;
  parcel_id: string;
  parcel_number: string;
  preliminary_plan_no: string;
  person_id?: string;
  person_name?: string;
  person_nic?: string;
  my_no: string;
  your_no?: string;
  letter_date: string;
  recipient_name: string;
  recipient_address: string;
  subject: string;
  body_content: string;
  signatory_title?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  signature_status?: 'none' | 'pending_ds_sign' | 'digitally_signed';
  signature_target_role?: 'divisional_secretary' | 'assistant_divisional_secretary' | 'either_ds_ads' | '';
  forwarded_for_sign_by?: string;
  forwarded_for_sign_at?: string;
  signed_by?: string;
  signed_role?: string;
  signed_at?: string;
  digital_signature_hash?: string;
  digital_signature_note?: string;
}

interface AuthStore {
  users: StoredUser[];
  access_requests: LandownerAccessRequest[];
  submissions: StoredSubmission[];
  issued_documents: StoredIssuedDocument[];
  otp_challenges: StoredOtpChallenge[];
  login_otp_challenges: StoredLoginOtpChallenge[];
}

interface SessionPayload {
  sub: string;
  username: string;
  nic_number: string;
  full_name: string;
  role: UserRole;
  linked_parcel_ids?: string[];
  exp: number;
}

interface AuthedRequest extends Request {
  sessionUser?: SessionPayload;
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function ensureStoreDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStore(): AuthStore {
  ensureStoreDir();
  if (!fs.existsSync(STORE_PATH)) {
    return {
      users: [],
      access_requests: [],
      submissions: [],
      issued_documents: [],
      otp_challenges: [],
      login_otp_challenges: [],
    };
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AuthStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      access_requests: Array.isArray(parsed.access_requests) ? parsed.access_requests : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      issued_documents: Array.isArray(parsed.issued_documents) ? parsed.issued_documents : [],
      otp_challenges: Array.isArray(parsed.otp_challenges) ? parsed.otp_challenges : [],
      login_otp_challenges: Array.isArray(parsed.login_otp_challenges) ? parsed.login_otp_challenges : [],
    };
  } catch {
    return {
      users: [],
      access_requests: [],
      submissions: [],
      issued_documents: [],
      otp_challenges: [],
      login_otp_challenges: [],
    };
  }
}

function writeStore(store: AuthStore): void {
  ensureStoreDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    username: u.username,
    nic_number: u.nic_number,
    full_name: u.full_name,
    role: u.role,
    phone_number: u.phone_number || '',
    is_active: u.is_active,
    ds_approved: u.ds_approved,
    approval_ref: u.approval_ref || '',
    linked_parcel_ids: u.linked_parcel_ids || [],
    created_by: u.created_by,
    created_at: u.created_at,
    updated_at: u.updated_at,
  };
}

function hasEnvSuperAdmin(): boolean {
  return Boolean(process.env.SUPER_ADMIN_USERNAME?.trim() && process.env.SUPER_ADMIN_PASSWORD?.trim());
}

function isSystemBootstrapped(store: AuthStore): boolean {
  if (hasEnvSuperAdmin()) return true;
  return store.users.some((u) => u.role === 'super_admin' && u.is_active);
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }
  req.sessionUser = session;
  next();
}

function requireRole(allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.sessionUser || !allowed.includes(req.sessionUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

function normalizeIdentifier(raw: string): string {
  return raw.trim().toLowerCase();
}

function isSafeHttpUrl(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? s : '';
  } catch {
    return '';
  }
}

function isSafeDataUrl(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s || s.length > 2_500_000) return '';
  if (
    s.startsWith('data:image/png;base64,') ||
    s.startsWith('data:image/jpeg;base64,') ||
    s.startsWith('data:image/webp;base64,') ||
    s.startsWith('data:application/pdf;base64,')
  ) {
    return s;
  }
  return '';
}

function signOtpProof(challengeId: string, target: string): string {
  const payload = Buffer.from(JSON.stringify({ cid: challengeId, target, exp: Date.now() + 30 * 60 * 1000 }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOtpProof(token: string, expectedTarget: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { target?: string; exp?: number };
    if (!parsed.exp || Date.now() > parsed.exp) return false;
    return normalizeIdentifier(parsed.target || '') === normalizeIdentifier(expectedTarget);
  } catch {
    return false;
  }
}

function hashOtpCode(code: string, challengeId: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`${challengeId}:${code}`).digest('hex');
}

function maskPhoneNumber(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 3)}${'•'.repeat(Math.max(3, clean.length - 6))}${clean.slice(-3)}`;
}

async function dispatchSmsOtp(phone: string, message: string): Promise<boolean> {
  const smsWebhook = (process.env.SMS_WEBHOOK_URL || '').trim();
  if (!smsWebhook || !phone) return false;
  try {
    const parsedUrl = new URL(smsWebhook);
    if (parsedUrl.protocol !== 'https:') return false;
    const response = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: phone, message }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function parseSessionFromAuthHeader(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return verifyToken(authHeader.slice(7).trim());
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'matara-ds-land-acquisition' });
  });

  // Check whether first-run Super Admin setup has been completed
  app.get('/api/auth/bootstrap-status', (_req, res) => {
    const store = readStore();
    res.json({
      initialized: isSystemBootstrapped(store),
      envConfigured: hasEnvSuperAdmin(),
    });
  });

  // One-time atomic bootstrap route (locks once Super Admin exists or env secret is set)
  app.post('/api/auth/bootstrap', (req, res) => {
    const store = readStore();
    if (isSystemBootstrapped(store)) {
      res.status(409).json({ error: 'System administrator account is already initialized.' });
      return;
    }

    const {
      superUsername,
      superPassword,
      superFullName,
      superPhone,
      systemAdminNic,
      systemAdminPassword,
      systemAdminName,
      systemAdminPhone,
    } = req.body as Record<string, string>;

    if (!superUsername?.trim() || !superPassword || superPassword.length < 8) {
      res.status(400).json({ error: 'Super Admin username and password (min 8 chars) are required.' });
      return;
    }

    const now = new Date().toISOString();
    const superAdmin: StoredUser = {
      id: `USR-SA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      username: superUsername.trim(),
      nic_number: '',
      full_name: (superFullName || 'Super Administrator').trim(),
      role: 'super_admin',
      phone_number: (superPhone || '').trim(),
      password_hash: hashPassword(superPassword),
      is_active: true,
      ds_approved: true,
      created_by: 'bootstrap',
      created_at: now,
      updated_at: now,
    };
    store.users.push(superAdmin);

    if (systemAdminNic?.trim() && systemAdminPassword && systemAdminPassword.length >= 6) {
      const sysAdmin: StoredUser = {
        id: `USR-ADM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        username: systemAdminNic.trim(),
        nic_number: systemAdminNic.trim().toUpperCase(),
        full_name: (systemAdminName || 'Matara DS System Admin').trim(),
        role: 'system_admin',
        phone_number: (systemAdminPhone || '').trim(),
        password_hash: hashPassword(systemAdminPassword),
        is_active: true,
        ds_approved: true,
        created_by: superAdmin.id,
        created_at: now,
        updated_at: now,
      };
      store.users.push(sysAdmin);
    }

    writeStore(store);

    const token = signToken({
      sub: superAdmin.id,
      username: superAdmin.username,
      nic_number: superAdmin.nic_number,
      full_name: superAdmin.full_name,
      role: superAdmin.role,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(superAdmin),
    });
  });

  // Unified login: verify Username/NIC + password and issue direct session token (no SMS OTP)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier?.trim() || !password) {
      res.status(400).json({ error: 'Username / NIC and password are required.' });
      return;
    }

    const norm = normalizeIdentifier(identifier);
    const store = readStore();

    // Check env-configured Super Admin first if defined
    if (hasEnvSuperAdmin()) {
      const envUser = process.env.SUPER_ADMIN_USERNAME!.trim();
      const envPass = process.env.SUPER_ADMIN_PASSWORD!;
      if (normalizeIdentifier(envUser) === norm) {
        const a = Buffer.from(password, 'utf8');
        const b = Buffer.from(envPass, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          const session: SessionPayload = {
            sub: 'ENV-SUPER-ADMIN',
            username: envUser,
            nic_number: '',
            full_name: 'Super Administrator',
            role: 'super_admin',
            exp: Date.now() + 12 * 60 * 60 * 1000,
          };
          res.json({
            token: signToken(session),
            user: {
              id: session.sub,
              username: session.username,
              nic_number: '',
              full_name: session.full_name,
              role: session.role,
              phone_number: (process.env.SUPER_ADMIN_PHONE || '').trim(),
              is_active: true,
              ds_approved: true,
              linked_parcel_ids: [],
            },
          });
          return;
        }
      }
    }

    const matched = store.users.find(
      (u) => normalizeIdentifier(u.username) === norm || (u.nic_number && normalizeIdentifier(u.nic_number) === norm)
    );

    if (!matched || !verifyPassword(password, matched.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials. Please verify your Username/NIC and password.' });
      return;
    }

    if (!matched.is_active) {
      res.status(403).json({ error: 'Account is deactivated. Contact Matara DS System Admin.' });
      return;
    }

    if (matched.role === 'landowner' && !matched.ds_approved) {
      res.status(403).json({ error: 'Landowner access awaits Divisional Secretary approval.' });
      return;
    }

    const session: SessionPayload = {
      sub: matched.id,
      username: matched.username,
      nic_number: matched.nic_number,
      full_name: matched.full_name,
      role: matched.role,
      linked_parcel_ids: matched.linked_parcel_ids,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    };

    res.json({
      token: signToken(session),
      user: sanitizeUser(matched),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.sessionUser });
  });

  // List users: CRITICAL RULE — System Admin and supervisory inspectors CANNOT see Super Admin accounts
  app.get(
    '/api/users',
    requireAuth,
    requireRole([
      'super_admin',
      'system_admin',
      'divisional_secretary',
      'assistant_divisional_secretary',
      'land_officer',
      'section_head',
      'administrative_officer_2',
    ]),
    (req: AuthedRequest, res) => {
      const store = readStore();
      const callerRole = req.sessionUser!.role;
      const visibleUsers =
        callerRole === 'super_admin'
          ? store.users
          : store.users.filter((u) => u.role !== 'super_admin');
      res.json({ users: visibleUsers.map(sanitizeUser) });
    }
  );

  // Create user:
  // - super_admin can create super_admin, system_admin, subject_officer, landowner
  // - system_admin can create system_admin, subject_officer, landowner (cannot create super_admin)
  app.post('/api/users', requireAuth, requireRole(['super_admin', 'system_admin']), (req: AuthedRequest, res) => {
    const caller = req.sessionUser!;
    const {
      username,
      nic_number,
      full_name,
      role,
      phone_number,
      password,
      ds_approved,
      approval_ref,
      linked_parcel_ids,
    } = req.body as {
      username?: string;
      nic_number?: string;
      full_name?: string;
      role?: UserRole;
      phone_number?: string;
      password?: string;
      ds_approved?: boolean;
      approval_ref?: string;
      linked_parcel_ids?: string[];
    };

    const allowedRolesForCaller: UserRole[] =
      caller.role === 'super_admin'
        ? [
            'super_admin',
            'system_admin',
            'divisional_secretary',
            'assistant_divisional_secretary',
            'land_officer',
            'section_head',
            'administrative_officer_2',
            'subject_officer',
            'landowner',
          ]
        : [
            'system_admin',
            'divisional_secretary',
            'assistant_divisional_secretary',
            'land_officer',
            'section_head',
            'administrative_officer_2',
            'subject_officer',
            'landowner',
          ];

    if (!role || !allowedRolesForCaller.includes(role)) {
      res.status(403).json({ error: 'Not permitted to create this role.' });
      return;
    }

    const cleanNic = (nic_number || '').trim().toUpperCase();
    const cleanUsername = (username || cleanNic).trim();
    const cleanPhone = (phone_number || '').trim();
    if (!cleanUsername || !full_name?.trim() || !password || password.length < 6) {
      res.status(400).json({ error: 'Full name, Username/NIC, and password (min 6 chars) are required.' });
      return;
    }

    const rolesRequiringNic: UserRole[] = [
      'divisional_secretary',
      'assistant_divisional_secretary',
      'land_officer',
      'section_head',
      'administrative_officer_2',
      'subject_officer',
      'landowner',
    ];
    if (rolesRequiringNic.includes(role) && !cleanNic) {
      res.status(400).json({ error: 'NIC number is required for Officers and Landowners.' });
      return;
    }

    if (role === 'landowner' && !ds_approved) {
      res.status(400).json({ error: 'Divisional Secretary approval is required before activating landowner access.' });
      return;
    }

    const store = readStore();
    const duplicate = store.users.find(
      (u) =>
        normalizeIdentifier(u.username) === normalizeIdentifier(cleanUsername) ||
        (cleanNic && u.nic_number && normalizeIdentifier(u.nic_number) === normalizeIdentifier(cleanNic))
    );
    if (duplicate) {
      res.status(409).json({ error: 'An account with this Username or NIC already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      username: cleanUsername,
      nic_number: cleanNic,
      full_name: full_name.trim(),
      role,
      phone_number: cleanPhone,
      password_hash: hashPassword(password),
      is_active: true,
      ds_approved: role === 'landowner' ? Boolean(ds_approved) : true,
      approval_ref: approval_ref?.trim() || '',
      linked_parcel_ids: Array.isArray(linked_parcel_ids) ? linked_parcel_ids : [],
      created_by: caller.sub,
      created_at: now,
      updated_at: now,
    };

    store.users.push(newUser);
    writeStore(store);

    res.status(201).json({ user: sanitizeUser(newUser) });
  });

  // Toggle active status, update mobile phone, or reset password (system_admin cannot modify super_admin)
  app.patch('/api/users/:id', requireAuth, requireRole(['super_admin', 'system_admin']), (req: AuthedRequest, res) => {
    const caller = req.sessionUser!;
    const targetId = req.params.id;
    const store = readStore();
    const idx = store.users.findIndex((u) => u.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const target = store.users[idx];
    if (target.role === 'super_admin' && caller.role !== 'super_admin') {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const { is_active, new_password, linked_parcel_ids, ds_approved, phone_number } = req.body as {
      is_active?: boolean;
      new_password?: string;
      linked_parcel_ids?: string[];
      ds_approved?: boolean;
      phone_number?: string;
    };

    if (typeof is_active === 'boolean') target.is_active = is_active;
    if (typeof ds_approved === 'boolean') target.ds_approved = ds_approved;
    if (typeof phone_number === 'string') target.phone_number = phone_number.trim();
    if (Array.isArray(linked_parcel_ids)) target.linked_parcel_ids = linked_parcel_ids;
    if (typeof new_password === 'string' && new_password.length > 0) {
      if (new_password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }
      target.password_hash = hashPassword(new_password);
    }
    target.updated_at = new Date().toISOString();
    store.users[idx] = target;
    writeStore(store);

    res.json({ user: sanitizeUser(target) });
  });

  // Landowner Access Requests (Local & Foreign Registration -> 4-Stage Official Workflow)
  app.post('/api/access-requests', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const regType: RegistrationType = body.registration_type === 'foreign' ? 'foreign' : 'local';
    const nic_number = String(body.nic_number || '').trim().toUpperCase();
    const passport_number = String(body.passport_number || '').trim().toUpperCase();
    const full_name = String(body.full_name || '').trim();
    const parcel_number = String(body.parcel_number || '').trim();
    const contact_number = String(body.contact_number || '').trim();
    const email = String(body.email || '').trim();
    const residential_address = String(body.residential_address || '').trim();
    const request_note = String(body.request_note || '').trim();

    if (!full_name || !parcel_number) {
      res.status(400).json({ error: 'Full name and parcel reference are required.' });
      return;
    }
    if (regType === 'local' && !nic_number) {
      res.status(400).json({ error: 'NIC number is required for Local Landowner Registration.' });
      return;
    }
    if (regType === 'foreign' && !passport_number) {
      res.status(400).json({ error: 'Passport number is required for Foreign Landowner Registration.' });
      return;
    }

    const now = new Date().toISOString();
    const reqId = `REQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const initialAudit: AccessRequestAuditEntry[] = [
      {
        id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        stage: 'submitted',
        action: regType === 'foreign' ? 'Foreign Landowner Application Submitted' : 'Local Landowner Application Submitted',
        actor_name: full_name,
        actor_role: 'Applicant',
        timestamp: now,
        note: `Parcel: ${parcel_number}`,
      },
    ];

    const reqItem: LandownerAccessRequest = {
      id: reqId,
      registration_type: regType,
      nic_number,
      passport_number,
      full_name,
      parcel_number,
      contact_number,
      email,
      residential_address,
      request_note,
      otp_verified: false,
      otp_channel: '',
      otp_verified_at: '',
      nic_front_name: String(body.nic_front_name || '').trim(),
      nic_front_url: isSafeHttpUrl(String(body.nic_front_url || '')),
      nic_front_data_url: isSafeDataUrl(String(body.nic_front_data_url || '')),
      nic_back_name: String(body.nic_back_name || '').trim(),
      nic_back_url: isSafeHttpUrl(String(body.nic_back_url || '')),
      nic_back_data_url: isSafeDataUrl(String(body.nic_back_data_url || '')),
      passport_doc_name: String(body.passport_doc_name || '').trim(),
      passport_doc_url: isSafeHttpUrl(String(body.passport_doc_url || '')),
      passport_doc_data_url: isSafeDataUrl(String(body.passport_doc_data_url || '')),
      embassy_doc_name: String(body.embassy_doc_name || '').trim(),
      embassy_doc_url: isSafeHttpUrl(String(body.embassy_doc_url || '')),
      embassy_doc_data_url: isSafeDataUrl(String(body.embassy_doc_data_url || '')),
      deed_doc_name: String(body.deed_doc_name || '').trim(),
      deed_doc_url: isSafeHttpUrl(String(body.deed_doc_url || '')),
      deed_doc_data_url: isSafeDataUrl(String(body.deed_doc_data_url || '')),
      survey_plan_doc_name: String(body.survey_plan_doc_name || '').trim(),
      survey_plan_doc_url: isSafeHttpUrl(String(body.survey_plan_doc_url || '')),
      survey_plan_doc_data_url: isSafeDataUrl(String(body.survey_plan_doc_data_url || '')),
      verification_method: String(body.verification_method || '').trim(),
      verification_ref: String(body.verification_ref || '').trim(),
      lawyer_name: String(body.lawyer_name || '').trim(),
      verification_doc_name: String(body.verification_doc_name || '').trim(),
      verification_doc_url: isSafeHttpUrl(String(body.verification_doc_url || '')),
      verification_doc_data_url: isSafeDataUrl(String(body.verification_doc_data_url || '')),
      identity_verified: false,
      video_check_status: regType === 'foreign' ? 'pending' : (body.video_check_date ? 'scheduled' : 'not_required'),
      video_check_date: String(body.video_check_date || '').trim(),
      video_check_platform: String(body.video_check_platform || '').trim(),
      video_check_note: '',
      workflow_stage: 'submitted',
      initial_verified: false,
      land_officer_recommended: false,
      ds_final_approved: false,
      audit_log: initialAudit,
      status: 'pending',
      created_at: now,
    };

    const store = readStore();
    store.access_requests.unshift(reqItem);
    writeStore(store);
    res.status(201).json({ request: reqItem });
  });

  app.get(
    '/api/access-requests',
    requireAuth,
    requireRole([
      'super_admin',
      'system_admin',
      'divisional_secretary',
      'assistant_divisional_secretary',
      'land_officer',
      'section_head',
      'administrative_officer_2',
      'subject_officer',
    ]),
    (_req, res) => {
      const store = readStore();
      res.json({ requests: store.access_requests });
    }
  );

  // Officers verify supplemental legal proof (Lawyer Letter / Deed / Affidavit)
  app.patch(
    '/api/access-requests/:id/verify',
    requireAuth,
    requireRole([
      'super_admin',
      'system_admin',
      'divisional_secretary',
      'assistant_divisional_secretary',
      'land_officer',
      'section_head',
      'administrative_officer_2',
      'subject_officer',
    ]),
    (req: AuthedRequest, res) => {
      const store = readStore();
      const idx = store.access_requests.findIndex((r) => r.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      const {
        verification_method,
        verification_ref,
        lawyer_name,
        verification_note,
        verification_doc_name,
        verification_doc_url,
        verification_doc_data_url,
        identity_verified,
      } = req.body as Record<string, unknown>;
      const existing = store.access_requests[idx];
      const now = new Date().toISOString();
      const audit: AccessRequestAuditEntry[] = Array.isArray(existing.audit_log) ? [...existing.audit_log] : [];
      audit.push({
        id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        stage: 'identity_verified',
        action: `Legal Proof Verified (${String(verification_method || existing.verification_method || 'Legal Proof')})`,
        actor_name: req.sessionUser!.full_name,
        actor_role: req.sessionUser!.role,
        timestamp: now,
        note: String(verification_note || '').trim(),
      });

      store.access_requests[idx] = {
        ...existing,
        verification_method: String(verification_method || existing.verification_method || '').trim(),
        verification_ref: String(verification_ref || existing.verification_ref || '').trim(),
        lawyer_name: String(lawyer_name || existing.lawyer_name || '').trim(),
        verification_note: String(verification_note || existing.verification_note || '').trim(),
        verification_doc_name: String(verification_doc_name || existing.verification_doc_name || '').trim(),
        verification_doc_url: isSafeHttpUrl(String(verification_doc_url || '')) || existing.verification_doc_url || '',
        verification_doc_data_url: isSafeDataUrl(String(verification_doc_data_url || '')) || existing.verification_doc_data_url || '',
        identity_verified: typeof identity_verified === 'boolean' ? identity_verified : true,
        verified_by: req.sessionUser!.full_name,
        verified_at: now,
        audit_log: audit,
      };
      writeStore(store);
      res.json({ request: store.access_requests[idx] });
    }
  );

  // 4-Stage Landowner Account Approval Workflow + Direct Account Activation
  app.patch(
    '/api/access-requests/:id/workflow',
    requireAuth,
    requireRole([
      'super_admin',
      'system_admin',
      'divisional_secretary',
      'assistant_divisional_secretary',
      'land_officer',
      'section_head',
      'administrative_officer_2',
      'subject_officer',
    ]),
    (req: AuthedRequest, res) => {
      const store = readStore();
      const idx = store.access_requests.findIndex((r) => r.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }

      const existing = store.access_requests[idx];
      const caller = req.sessionUser!;
      const body = req.body as Record<string, unknown>;
      const stepAction = String(body.step_action || '') as
        | 'initial_verify'
        | 'recommend'
        | 'ds_approve'
        | 'activate'
        | 'reject';
      const now = new Date().toISOString();
      const audit: AccessRequestAuditEntry[] = Array.isArray(existing.audit_log) ? [...existing.audit_log] : [];

      if (stepAction === 'initial_verify') {
        if (!['subject_officer', 'super_admin', 'system_admin'].includes(caller.role)) {
          res.status(403).json({ error: 'Only the Land Acquisition Subject Officer (or Admin) can record Stage 2 Initial Verification.' });
          return;
        }
        const videoStatus = String(body.video_check_status || existing.video_check_status || 'not_required') as VideoCheckStatus;
        const report = String(body.initial_verification_report || '').trim();
        if (existing.registration_type === 'foreign' && videoStatus !== 'passed') {
          res.status(400).json({ error: 'Foreign Landowner Registration requires Video Conference verification to be Passed before completing Stage 2.' });
          return;
        }
        if (!report) {
          res.status(400).json({ error: 'Initial verification report note is required.' });
          return;
        }

        audit.push({
          id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          stage: 'initial_verified',
          action: 'Stage 2: Initial Verification Completed (Documents, Parcel & Video Check)',
          actor_name: caller.full_name,
          actor_role: caller.role,
          timestamp: now,
          note: `Video: ${videoStatus} · ${report}`,
        });

        store.access_requests[idx] = {
          ...existing,
          video_check_status: videoStatus,
          video_check_date: String(body.video_check_date || existing.video_check_date || '').trim(),
          video_check_platform: String(body.video_check_platform || existing.video_check_platform || '').trim(),
          video_check_note: String(body.video_check_note || existing.video_check_note || '').trim(),
          video_verified_by: videoStatus === 'passed' ? caller.full_name : existing.video_verified_by,
          initial_verified: true,
          identity_verified: true,
          verified_by: existing.verified_by || caller.full_name,
          verified_at: existing.verified_at || now,
          initial_verified_by: caller.full_name,
          initial_verified_role: caller.role,
          initial_verified_at: now,
          initial_verification_report: report,
          workflow_stage: 'initial_verified',
          audit_log: audit,
        };
        writeStore(store);
        res.json({ request: store.access_requests[idx] });
        return;
      }

      if (stepAction === 'recommend') {
        if (!['land_officer', 'section_head', 'super_admin', 'system_admin'].includes(caller.role)) {
          res.status(403).json({ error: 'Only the Land Officer (Colonization Officer) or Admin can submit Stage 3 Recommendation.' });
          return;
        }
        if (!existing.initial_verified) {
          res.status(400).json({ error: 'Stage 2 Initial Verification by the Land Acquisition Officer must be completed first.' });
          return;
        }
        const recNote = String(body.land_officer_recommendation || '').trim();
        if (!recNote) {
          res.status(400).json({ error: 'Land Officer recommendation note is required.' });
          return;
        }
        audit.push({
          id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          stage: 'recommended',
          action: 'Stage 3: Land Officer Recommendation Submitted',
          actor_name: caller.full_name,
          actor_role: caller.role,
          timestamp: now,
          note: recNote,
        });
        store.access_requests[idx] = {
          ...existing,
          land_officer_recommended: true,
          land_officer_name: caller.full_name,
          land_officer_role: caller.role,
          land_officer_at: now,
          land_officer_recommendation: recNote,
          workflow_stage: 'recommended',
          audit_log: audit,
        };
        writeStore(store);
        res.json({ request: store.access_requests[idx] });
        return;
      }

      if (stepAction === 'ds_approve') {
        if (!['divisional_secretary', 'assistant_divisional_secretary', 'super_admin', 'system_admin'].includes(caller.role)) {
          res.status(403).json({ error: 'Only the Divisional Secretary (or Admin) can grant Stage 4 Final Administrative Approval.' });
          return;
        }
        if (!existing.land_officer_recommended) {
          res.status(400).json({ error: 'Stage 3 Land Officer Recommendation must be submitted before Divisional Secretary approval.' });
          return;
        }
        const dsNote = String(body.ds_final_note || '').trim() || 'Administrative portal registration approved (subject to Sec 9/10 statutory title inquiry).';
        audit.push({
          id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          stage: 'ds_approved',
          action: 'Stage 4: Divisional Secretary Final Administrative Approval',
          actor_name: caller.full_name,
          actor_role: caller.role,
          timestamp: now,
          note: dsNote,
        });
        store.access_requests[idx] = {
          ...existing,
          ds_final_approved: true,
          ds_final_by: caller.full_name,
          ds_final_role: caller.role,
          ds_final_at: now,
          ds_final_note: dsNote,
          status: 'approved',
          reviewed_by: caller.full_name,
          reviewed_at: now,
          workflow_stage: 'ds_approved',
          audit_log: audit,
        };
        writeStore(store);
        res.json({ request: store.access_requests[idx] });
        return;
      }

      if (stepAction === 'activate') {
        if (!['divisional_secretary', 'super_admin', 'system_admin'].includes(caller.role)) {
          res.status(403).json({ error: 'Only Divisional Secretary, System Admin, or Super Admin can activate the Landowner account.' });
          return;
        }
        if (!existing.ds_final_approved && existing.status !== 'approved') {
          res.status(400).json({ error: 'Divisional Secretary Final Approval (Stage 4) is required before account activation.' });
          return;
        }
        const password = String(body.password || '');
        if (!password || password.length < 6) {
          res.status(400).json({ error: 'Initial account password (min 6 characters) is required to activate the account.' });
          return;
        }

        const loginKey = existing.nic_number || existing.passport_number || existing.email || existing.id;
        const cleanNic = (existing.nic_number || existing.passport_number || '').trim().toUpperCase();
        const activatedPhone = String(body.phone_number || existing.contact_number || '').trim();
        const linkedParcelIds = Array.isArray(body.linked_parcel_ids)
          ? (body.linked_parcel_ids as string[])
          : [];
        const approvalRef = String(body.approval_ref || `DS-ADMIN-${existing.id}`).trim();

        const duplicate = store.users.find(
          (u) =>
            normalizeIdentifier(u.username) === normalizeIdentifier(loginKey) ||
            (cleanNic && u.nic_number && normalizeIdentifier(u.nic_number) === normalizeIdentifier(cleanNic))
        );

        let activatedUser: StoredUser;
        if (duplicate) {
          duplicate.is_active = true;
          duplicate.ds_approved = true;
          duplicate.password_hash = hashPassword(password);
          if (activatedPhone) duplicate.phone_number = activatedPhone;
          duplicate.approval_ref = approvalRef;
          if (linkedParcelIds.length > 0) duplicate.linked_parcel_ids = linkedParcelIds;
          duplicate.updated_at = now;
          activatedUser = duplicate;
        } else {
          activatedUser = {
            id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            username: loginKey,
            nic_number: cleanNic,
            full_name: existing.full_name,
            role: 'landowner',
            phone_number: activatedPhone,
            password_hash: hashPassword(password),
            is_active: true,
            ds_approved: true,
            approval_ref: approvalRef,
            linked_parcel_ids: linkedParcelIds,
            created_by: caller.sub,
            created_at: now,
            updated_at: now,
          };
          store.users.push(activatedUser);
        }

        const notifyChannel = existing.email && existing.contact_number
          ? 'Email & SMS'
          : existing.email
          ? 'Email'
          : 'SMS / Office Dispatch';

        audit.push({
          id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          stage: 'account_activated',
          action: 'Stage 5: Landowner User Account Activated & Notification Logged',
          actor_name: caller.full_name,
          actor_role: caller.role,
          timestamp: now,
          note: `User ID: ${activatedUser.id} · Ref: ${approvalRef} · Channel: ${notifyChannel}`,
        });

        store.access_requests[idx] = {
          ...existing,
          workflow_stage: 'account_activated',
          activated_user_id: activatedUser.id,
          activated_by: caller.full_name,
          activated_at: now,
          notification_sent_at: now,
          notification_channel: notifyChannel,
          audit_log: audit,
        };
        writeStore(store);
        res.json({ request: store.access_requests[idx], user: sanitizeUser(activatedUser) });
        return;
      }

      if (stepAction === 'reject') {
        if (!['subject_officer', 'land_officer', 'divisional_secretary', 'assistant_divisional_secretary', 'super_admin', 'system_admin'].includes(caller.role)) {
          res.status(403).json({ error: 'Not authorized to reject this application.' });
          return;
        }
        const reason = String(body.note || '').trim() || 'Rejected upon officer / DS review.';
        audit.push({
          id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          stage: 'rejected',
          action: 'Application Rejected',
          actor_name: caller.full_name,
          actor_role: caller.role,
          timestamp: now,
          note: reason,
        });
        store.access_requests[idx] = {
          ...existing,
          status: 'rejected',
          workflow_stage: 'rejected',
          reviewed_by: caller.full_name,
          reviewed_at: now,
          ds_final_note: reason,
          audit_log: audit,
        };
        writeStore(store);
        res.json({ request: store.access_requests[idx] });
        return;
      }

      res.status(400).json({ error: 'Invalid workflow action.' });
    }
  );

  app.patch('/api/access-requests/:id', requireAuth, requireRole(['super_admin', 'system_admin', 'divisional_secretary']), (req: AuthedRequest, res) => {
    const store = readStore();
    const idx = store.access_requests.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    const { status } = req.body as { status?: 'approved' | 'rejected' };
    if (status !== 'approved' && status !== 'rejected') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const now = new Date().toISOString();
    const existing = store.access_requests[idx];
    const audit: AccessRequestAuditEntry[] = Array.isArray(existing.audit_log) ? [...existing.audit_log] : [];
    audit.push({
      id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      stage: status === 'approved' ? 'ds_approved' : 'rejected',
      action: status === 'approved' ? 'Administrative Approval Recorded' : 'Application Rejected',
      actor_name: req.sessionUser!.full_name,
      actor_role: req.sessionUser!.role,
      timestamp: now,
    });
    store.access_requests[idx] = {
      ...existing,
      status,
      workflow_stage: status === 'approved' ? 'ds_approved' : 'rejected',
      ds_final_approved: status === 'approved',
      ds_final_by: status === 'approved' ? req.sessionUser!.full_name : existing.ds_final_by,
      ds_final_at: status === 'approved' ? now : existing.ds_final_at,
      reviewed_by: req.sessionUser!.full_name,
      reviewed_at: now,
      audit_log: audit,
    };
    writeStore(store);
    res.json({ request: store.access_requests[idx] });
  });

  // Citizen & Landowner Submissions (Ideas, Suggestions, Objections, Complaints, Requests)
  app.post('/api/submissions', (req, res) => {
    const session = parseSessionFromAuthHeader(req);
    const body = req.body as Record<string, unknown>;
    const allowedCategories: SubmissionCategory[] = ['idea', 'suggestion', 'objection', 'complaint', 'request'];
    const category = String(body.category || '') as SubmissionCategory;
    if (!allowedCategories.includes(category)) {
      res.status(400).json({ error: 'Valid submission category is required.' });
      return;
    }
    const submitter_name = String(body.submitter_name || session?.full_name || '').trim();
    const submitter_nic = String(body.submitter_nic || session?.nic_number || '').trim().toUpperCase();
    const subject = String(body.subject || '').trim();
    const description = String(body.description || '').trim();
    if (!submitter_name || !subject || !description) {
      res.status(400).json({ error: 'Name, subject, and description are required.' });
      return;
    }

    const rawAttachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 5) : [];
    const attachments: SubmissionAttachment[] = rawAttachments
      .map((a): SubmissionAttachment | null => {
        if (!a || typeof a !== 'object') return null;
        const item = a as Record<string, unknown>;
        const safeUrl = isSafeHttpUrl(String(item.url || ''));
        const safeData = isSafeDataUrl(String(item.previewDataUrl || ''));
        if (!safeUrl && !safeData) return null;
        return {
          id: String(item.id || `ATT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`),
          name: String(item.name || 'Document').slice(0, 140),
          mimeType: String(item.mimeType || 'application/octet-stream').slice(0, 80),
          ...(safeUrl ? { url: safeUrl } : {}),
          ...(item.driveFileId ? { driveFileId: String(item.driveFileId) } : {}),
          ...(safeData ? { previewDataUrl: safeData } : {}),
          uploadedAt: String(item.uploadedAt || new Date().toISOString()),
        };
      })
      .filter((x): x is SubmissionAttachment => x !== null);

    const now = new Date().toISOString();
    const sub: StoredSubmission = {
      id: `SUB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      category,
      source: session?.role === 'landowner' ? 'landowner' : body.source === 'landowner' ? 'landowner' : 'public',
      submitter_name,
      submitter_nic,
      submitter_phone: String(body.submitter_phone || '').trim(),
      submitter_email: String(body.submitter_email || '').trim(),
      submitter_address: String(body.submitter_address || '').trim(),
      project_code: String(body.project_code || '').trim(),
      project_name: String(body.project_name || '').trim(),
      parcel_id: String(body.parcel_id || '').trim(),
      parcel_number: String(body.parcel_number || '').trim(),
      subject,
      description,
      attachments,
      status: 'submitted',
      created_at: now,
      updated_at: now,
    };

    const store = readStore();
    store.submissions.unshift(sub);
    writeStore(store);
    res.status(201).json({ submission: sub });
  });

  app.get('/api/submissions', (req, res) => {
    const session = parseSessionFromAuthHeader(req);
    const store = readStore();

    if (session) {
      if (session.role === 'landowner') {
        const myNic = (session.nic_number || '').trim().toUpperCase();
        const mine = store.submissions.filter(
          (s) =>
            (myNic && s.submitter_nic.toUpperCase() === myNic) ||
            (s.parcel_id && (session.linked_parcel_ids || []).includes(s.parcel_id))
        );
        res.json({ submissions: mine });
        return;
      }
      res.json({ submissions: store.submissions });
      return;
    }

    // Unauthenticated public lookup strictly requires both Reference ID and NIC to prevent enumeration
    const refQ = String(req.query.ref || '').trim().toUpperCase();
    const nicQ = String(req.query.nic || '').trim().toUpperCase();
    if (!refQ || !nicQ) {
      res.status(401).json({ error: 'Authentication or matching Reference ID + NIC required.' });
      return;
    }
    const matched = store.submissions.filter(
      (s) => s.id.toUpperCase() === refQ && s.submitter_nic.toUpperCase() === nicQ
    );
    res.json({ submissions: matched });
  });

  app.patch(
    '/api/submissions/:id',
    requireAuth,
    requireRole([
      'super_admin',
      'system_admin',
      'divisional_secretary',
      'assistant_divisional_secretary',
      'land_officer',
      'section_head',
      'administrative_officer_2',
      'subject_officer',
    ]),
    (req: AuthedRequest, res) => {
      const store = readStore();
      const idx = store.submissions.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const existing = store.submissions[idx];
      const body = req.body as Partial<StoredSubmission>;
      const allowedStatuses: SubmissionStatus[] = [
        'submitted',
        'officer_reviewed',
        'forwarded_to_ds',
        'ds_action_taken',
        'closed',
      ];
      const nextStatus =
        body.status && allowedStatuses.includes(body.status) ? body.status : existing.status;

      const updated: StoredSubmission = {
        ...existing,
        status: nextStatus,
        officer_action_note:
          typeof body.officer_action_note === 'string' ? body.officer_action_note : existing.officer_action_note,
        officer_name: typeof body.officer_name === 'string' ? body.officer_name : existing.officer_name,
        officer_acted_at:
          typeof body.officer_acted_at === 'string' ? body.officer_acted_at : existing.officer_acted_at,
        forwarded_to_ds_at:
          typeof body.forwarded_to_ds_at === 'string' ? body.forwarded_to_ds_at : existing.forwarded_to_ds_at,
        ds_decision_note:
          typeof body.ds_decision_note === 'string' ? body.ds_decision_note : existing.ds_decision_note,
        ds_action_steps:
          typeof body.ds_action_steps === 'string' ? body.ds_action_steps : existing.ds_action_steps,
        ds_officer_name:
          typeof body.ds_officer_name === 'string' ? body.ds_officer_name : existing.ds_officer_name,
        ds_acted_at: typeof body.ds_acted_at === 'string' ? body.ds_acted_at : existing.ds_acted_at,
        email_sent_at: typeof body.email_sent_at === 'string' ? body.email_sent_at : existing.email_sent_at,
        email_sent_to: typeof body.email_sent_to === 'string' ? body.email_sent_to : existing.email_sent_to,
        letter_printed_at:
          typeof body.letter_printed_at === 'string' ? body.letter_printed_at : existing.letter_printed_at,
        updated_at: new Date().toISOString(),
      };
      store.submissions[idx] = updated;
      writeStore(store);
      res.json({ submission: updated });
    }
  );

  // Official Issued Letters & Statutory Notices (viewable and manageable by all officers)
  const OFFICER_ROLES: UserRole[] = [
    'super_admin',
    'system_admin',
    'divisional_secretary',
    'assistant_divisional_secretary',
    'land_officer',
    'section_head',
    'administrative_officer_2',
    'subject_officer',
  ];

  app.get('/api/issued-documents', requireAuth, requireRole(OFFICER_ROLES), (_req: AuthedRequest, res) => {
    const store = readStore();
    res.json({ documents: store.issued_documents });
  });

  app.post('/api/issued-documents', requireAuth, requireRole(['subject_officer']), (req: AuthedRequest, res) => {
    const body = req.body as Partial<StoredIssuedDocument>;
    const docKind = body.doc_kind === 'notice' ? 'notice' : 'letter';
    const myNo = String(body.my_no || '').trim();
    const subject = String(body.subject || '').trim();
    const bodyContent = String(body.body_content || '');

    if (docKind === 'letter' && !myNo) {
      res.status(400).json({ error: 'මගේ අංකය (My No) is required for official letters.' });
      return;
    }
    if (!subject && !bodyContent.trim()) {
      res.status(400).json({ error: 'Document subject or content is required.' });
      return;
    }

    const now = new Date().toISOString();
    const validTargetRole =
      body.signature_target_role === 'divisional_secretary' ||
      body.signature_target_role === 'assistant_divisional_secretary' ||
      body.signature_target_role === 'either_ds_ads'
        ? body.signature_target_role
        : '';
    const requestedPending = body.signature_status === 'pending_ds_sign' && Boolean(validTargetRole);

    const record: StoredIssuedDocument = {
      id: body.id && String(body.id).trim() ? String(body.id).trim() : `DOC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      doc_kind: docKind,
      notice_section_code: String(body.notice_section_code || '').trim(),
      notice_section_label: String(body.notice_section_label || '').trim(),
      project_id: String(body.project_id || '').trim(),
      project_code: String(body.project_code || '').trim(),
      project_name: String(body.project_name || '').trim(),
      parcel_id: String(body.parcel_id || '').trim(),
      parcel_number: String(body.parcel_number || '').trim(),
      preliminary_plan_no: String(body.preliminary_plan_no || '').trim(),
      person_id: String(body.person_id || '').trim(),
      person_name: String(body.person_name || '').trim(),
      person_nic: String(body.person_nic || '').trim().toUpperCase(),
      my_no: myNo,
      your_no: String(body.your_no || '').trim(),
      letter_date: String(body.letter_date || now.slice(0, 10)).trim(),
      recipient_name: String(body.recipient_name || '').trim(),
      recipient_address: String(body.recipient_address || '').trim(),
      subject,
      body_content: bodyContent,
      signatory_title: String(body.signatory_title || '').trim(),
      created_by: String(body.created_by || req.sessionUser?.full_name || 'Officer').trim(),
      created_at: body.created_at ? String(body.created_at) : now,
      updated_at: now,
      signature_status: requestedPending ? 'pending_ds_sign' : 'none',
      signature_target_role: requestedPending ? validTargetRole : '',
      forwarded_for_sign_by: requestedPending ? req.sessionUser?.full_name || 'Subject Officer' : '',
      forwarded_for_sign_at: requestedPending ? now : '',
      signed_by: '',
      signed_role: '',
      signed_at: '',
      digital_signature_hash: '',
      digital_signature_note: '',
    };

    const store = readStore();
    const existingIdx = store.issued_documents.findIndex((d) => d.id === record.id);
    if (existingIdx >= 0) {
      store.issued_documents[existingIdx] = {
        ...store.issued_documents[existingIdx],
        ...record,
        created_at: store.issued_documents[existingIdx].created_at,
        updated_at: now,
      };
    } else {
      store.issued_documents.unshift(record);
    }
    writeStore(store);
    res.status(201).json({ document: record });
  });

  app.patch(
    '/api/issued-documents/:id',
    requireAuth,
    requireRole(['subject_officer', 'divisional_secretary', 'assistant_divisional_secretary']),
    (req: AuthedRequest, res) => {
      const store = readStore();
      const idx = store.issued_documents.findIndex((d) => d.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Issued document not found.' });
        return;
      }
      const existing = store.issued_documents[idx];
      const body = req.body as Partial<StoredIssuedDocument>;
      const callerRole = req.sessionUser?.role;
      const now = new Date().toISOString();

      // DS / Asst. DS can apply Digital Signature without modifying document text
      if (callerRole === 'divisional_secretary' || callerRole === 'assistant_divisional_secretary') {
        if (body.signature_status !== 'digitally_signed') {
          res.status(403).json({
            error: 'Divisional Secretary / Asst. DS can only apply a digital signature to documents.',
          });
          return;
        }
        const targetRole = existing.signature_target_role || '';
        if (
          (targetRole === 'divisional_secretary' && callerRole !== 'divisional_secretary') ||
          (targetRole === 'assistant_divisional_secretary' && callerRole !== 'assistant_divisional_secretary')
        ) {
          res.status(403).json({
            error: 'This document is routed to a specific signatory role for digital signature.',
          });
          return;
        }
        const updatedSigned: StoredIssuedDocument = {
          ...existing,
          signature_status: 'digitally_signed',
          signed_by: req.sessionUser?.full_name || 'Signatory Officer',
          signed_role: callerRole,
          signed_at: now,
          digital_signature_hash:
            existing.digital_signature_hash ||
            `DSIG-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
          digital_signature_note:
            typeof body.digital_signature_note === 'string'
              ? body.digital_signature_note.trim()
              : existing.digital_signature_note || '',
          updated_at: now,
        };
        store.issued_documents[idx] = updatedSigned;
        writeStore(store);
        res.json({ document: updatedSigned });
        return;
      }

      // Subject Officer editing/updating or forwarding for digital signature
      const nextKind =
        body.doc_kind === 'notice' || body.doc_kind === 'letter' ? body.doc_kind : existing.doc_kind;
      const nextMyNo = typeof body.my_no === 'string' ? body.my_no.trim() : existing.my_no;
      if (nextKind === 'letter' && !nextMyNo) {
        res.status(400).json({ error: 'මගේ අංකය (My No) is required for official letters.' });
        return;
      }

      const nextSubject = typeof body.subject === 'string' ? body.subject.trim() : existing.subject;
      const nextBody = typeof body.body_content === 'string' ? body.body_content : existing.body_content;
      const contentModified =
        nextKind !== existing.doc_kind ||
        nextMyNo !== existing.my_no ||
        (typeof body.your_no === 'string' && body.your_no.trim() !== (existing.your_no || '')) ||
        (typeof body.letter_date === 'string' && body.letter_date.trim() !== existing.letter_date) ||
        (typeof body.recipient_name === 'string' && body.recipient_name.trim() !== existing.recipient_name) ||
        (typeof body.recipient_address === 'string' &&
          body.recipient_address.trim() !== existing.recipient_address) ||
        nextSubject !== existing.subject ||
        nextBody !== existing.body_content ||
        (typeof body.signatory_title === 'string' &&
          body.signatory_title.trim() !== (existing.signatory_title || ''));

      const validTargetRole =
        body.signature_target_role === 'divisional_secretary' ||
        body.signature_target_role === 'assistant_divisional_secretary' ||
        body.signature_target_role === 'either_ds_ads'
          ? body.signature_target_role
          : body.signature_target_role === ''
            ? ''
            : existing.signature_target_role || '';

      const wantsForward =
        body.signature_status === 'pending_ds_sign' && Boolean(validTargetRole);
      const keepExistingSigned =
        !contentModified &&
        existing.signature_status === 'digitally_signed' &&
        body.signature_status !== 'none' &&
        !wantsForward;

      const updated: StoredIssuedDocument = {
        ...existing,
        doc_kind: nextKind,
        notice_section_code:
          typeof body.notice_section_code === 'string'
            ? body.notice_section_code.trim()
            : existing.notice_section_code,
        notice_section_label:
          typeof body.notice_section_label === 'string'
            ? body.notice_section_label.trim()
            : existing.notice_section_label,
        project_id: typeof body.project_id === 'string' ? body.project_id.trim() : existing.project_id,
        project_code: typeof body.project_code === 'string' ? body.project_code.trim() : existing.project_code,
        project_name: typeof body.project_name === 'string' ? body.project_name.trim() : existing.project_name,
        parcel_id: typeof body.parcel_id === 'string' ? body.parcel_id.trim() : existing.parcel_id,
        parcel_number:
          typeof body.parcel_number === 'string' ? body.parcel_number.trim() : existing.parcel_number,
        preliminary_plan_no:
          typeof body.preliminary_plan_no === 'string'
            ? body.preliminary_plan_no.trim()
            : existing.preliminary_plan_no,
        person_id: typeof body.person_id === 'string' ? body.person_id.trim() : existing.person_id,
        person_name: typeof body.person_name === 'string' ? body.person_name.trim() : existing.person_name,
        person_nic:
          typeof body.person_nic === 'string' ? body.person_nic.trim().toUpperCase() : existing.person_nic,
        my_no: nextMyNo,
        your_no: typeof body.your_no === 'string' ? body.your_no.trim() : existing.your_no,
        letter_date: typeof body.letter_date === 'string' ? body.letter_date.trim() : existing.letter_date,
        recipient_name:
          typeof body.recipient_name === 'string' ? body.recipient_name.trim() : existing.recipient_name,
        recipient_address:
          typeof body.recipient_address === 'string'
            ? body.recipient_address.trim()
            : existing.recipient_address,
        subject: nextSubject,
        body_content: nextBody,
        signatory_title:
          typeof body.signatory_title === 'string' ? body.signatory_title.trim() : existing.signatory_title,
        signature_status: keepExistingSigned
          ? 'digitally_signed'
          : wantsForward
            ? 'pending_ds_sign'
            : 'none',
        signature_target_role: keepExistingSigned
          ? existing.signature_target_role || ''
          : wantsForward
            ? validTargetRole
            : '',
        forwarded_for_sign_by: keepExistingSigned
          ? existing.forwarded_for_sign_by || ''
          : wantsForward
            ? req.sessionUser?.full_name || 'Subject Officer'
            : '',
        forwarded_for_sign_at: keepExistingSigned
          ? existing.forwarded_for_sign_at || ''
          : wantsForward
            ? now
            : '',
        signed_by: keepExistingSigned ? existing.signed_by || '' : '',
        signed_role: keepExistingSigned ? existing.signed_role || '' : '',
        signed_at: keepExistingSigned ? existing.signed_at || '' : '',
        digital_signature_hash: keepExistingSigned ? existing.digital_signature_hash || '' : '',
        digital_signature_note: keepExistingSigned ? existing.digital_signature_note || '' : '',
        updated_at: now,
      };
      store.issued_documents[idx] = updated;
      writeStore(store);
      res.json({ document: updated });
    }
  );

  app.delete('/api/issued-documents/:id', requireAuth, requireRole(['subject_officer']), (req: AuthedRequest, res) => {
    const store = readStore();
    const idx = store.issued_documents.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Issued document not found.' });
      return;
    }
    store.issued_documents.splice(idx, 1);
    writeStore(store);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Matara DS Land Acquisition Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
