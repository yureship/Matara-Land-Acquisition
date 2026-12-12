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
  password_hash: string;
  is_active: boolean;
  ds_approved: boolean;
  approval_ref?: string;
  linked_parcel_ids?: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface LandownerAccessRequest {
  id: string;
  nic_number: string;
  full_name: string;
  parcel_number: string;
  contact_number: string;
  request_note: string;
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
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  reviewed_at?: string;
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

interface AuthStore {
  users: StoredUser[];
  access_requests: LandownerAccessRequest[];
  submissions: StoredSubmission[];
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
    return { users: [], access_requests: [], submissions: [] };
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AuthStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      access_requests: Array.isArray(parsed.access_requests) ? parsed.access_requests : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return { users: [], access_requests: [], submissions: [] };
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

function parseSessionFromAuthHeader(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return verifyToken(authHeader.slice(7).trim());
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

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

    const { superUsername, superPassword, superFullName, systemAdminNic, systemAdminPassword, systemAdminName } =
      req.body as Record<string, string>;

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

  // Unified login route (supports username for Super Admin / System Admin and NIC for Subject Officer / Landowner)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier?.trim() || !password) {
      res.status(400).json({ error: 'Username / NIC and password are required.' });
      return;
    }

    const norm = normalizeIdentifier(identifier);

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
              is_active: true,
              ds_approved: true,
              linked_parcel_ids: [],
            },
          });
          return;
        }
      }
    }

    const store = readStore();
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
      password,
      ds_approved,
      approval_ref,
      linked_parcel_ids,
    } = req.body as {
      username?: string;
      nic_number?: string;
      full_name?: string;
      role?: UserRole;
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

  // Toggle active status or reset password (system_admin cannot modify super_admin)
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

    const { is_active, new_password, linked_parcel_ids, ds_approved } = req.body as {
      is_active?: boolean;
      new_password?: string;
      linked_parcel_ids?: string[];
      ds_approved?: boolean;
    };

    if (typeof is_active === 'boolean') target.is_active = is_active;
    if (typeof ds_approved === 'boolean') target.ds_approved = ds_approved;
    if (Array.isArray(linked_parcel_ids)) target.linked_parcel_ids = linked_parcel_ids;
    if (new_password && new_password.length >= 6) {
      target.password_hash = hashPassword(new_password);
    }
    target.updated_at = new Date().toISOString();
    store.users[idx] = target;
    writeStore(store);

    res.json({ user: sanitizeUser(target) });
  });

  // Landowner Access Requests (public submission -> Officer Identity Verification -> Admin/DS Approval Queue)
  app.post('/api/access-requests', (req, res) => {
    const {
      nic_number,
      full_name,
      parcel_number,
      contact_number,
      request_note,
      verification_method,
      verification_ref,
      lawyer_name,
      verification_doc_name,
      verification_doc_url,
      verification_doc_data_url,
    } = req.body as Record<string, string>;
    if (!nic_number?.trim() || !full_name?.trim() || !parcel_number?.trim()) {
      res.status(400).json({ error: 'NIC number, full name, and parcel number are required.' });
      return;
    }

    const store = readStore();
    const reqItem: LandownerAccessRequest = {
      id: `REQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      nic_number: nic_number.trim().toUpperCase(),
      full_name: full_name.trim(),
      parcel_number: parcel_number.trim(),
      contact_number: (contact_number || '').trim(),
      request_note: (request_note || '').trim(),
      verification_method: (verification_method || '').trim(),
      verification_ref: (verification_ref || '').trim(),
      lawyer_name: (lawyer_name || '').trim(),
      verification_doc_name: (verification_doc_name || '').trim(),
      verification_doc_url: isSafeHttpUrl(verification_doc_url),
      verification_doc_data_url: isSafeDataUrl(verification_doc_data_url),
      identity_verified: false,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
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

  // Officers legally verify landowner identity (e.g. Lawyer Confirmation Letter, Deed, Affidavit, GN Cert)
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
      } = req.body as {
        verification_method?: string;
        verification_ref?: string;
        lawyer_name?: string;
        verification_note?: string;
        verification_doc_name?: string;
        verification_doc_url?: string;
        verification_doc_data_url?: string;
        identity_verified?: boolean;
      };
      const existing = store.access_requests[idx];
      store.access_requests[idx] = {
        ...existing,
        verification_method: verification_method?.trim() || existing.verification_method || '',
        verification_ref: verification_ref?.trim() || existing.verification_ref || '',
        lawyer_name: lawyer_name?.trim() || existing.lawyer_name || '',
        verification_note: verification_note?.trim() || existing.verification_note || '',
        verification_doc_name: verification_doc_name?.trim() || existing.verification_doc_name || '',
        verification_doc_url: isSafeHttpUrl(verification_doc_url) || existing.verification_doc_url || '',
        verification_doc_data_url: isSafeDataUrl(verification_doc_data_url) || existing.verification_doc_data_url || '',
        identity_verified: typeof identity_verified === 'boolean' ? identity_verified : true,
        verified_by: req.sessionUser!.full_name,
        verified_at: new Date().toISOString(),
      };
      writeStore(store);
      res.json({ request: store.access_requests[idx] });
    }
  );

  app.patch('/api/access-requests/:id', requireAuth, requireRole(['super_admin', 'system_admin']), (req: AuthedRequest, res) => {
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
    store.access_requests[idx].status = status;
    store.access_requests[idx].reviewed_by = req.sessionUser!.full_name;
    store.access_requests[idx].reviewed_at = new Date().toISOString();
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
