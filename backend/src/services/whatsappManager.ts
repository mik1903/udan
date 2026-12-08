import fs from 'fs';
import path from 'path';
import pino from 'pino';
import type { WASocket } from '@whiskeysockets/baileys';
import { prisma } from '../prisma';
import { RealtimeEvents } from '../websocket/socketServer';

const SESSIONS_ROOT = path.resolve(process.cwd(), 'wa_sessions');
const waLogger = pino({ level: 'warn' });

type BaileysModule = typeof import('@whiskeysockets/baileys');
let cachedBaileys: BaileysModule | null = null;

async function loadBaileys(): Promise<BaileysModule> {
  if (!cachedBaileys) {
    // Dynamic ESM import that survives CommonJS TypeScript compilation
    const dynamicImport = new Function('specifier', 'return import(specifier)') as (
      specifier: string
    ) => Promise<BaileysModule>;
    cachedBaileys = await dynamicImport('@whiskeysockets/baileys');
  }
  return cachedBaileys;
}

export function normalizeWhatsAppDigits(raw: string, defaultCountryCode = '91'): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `${defaultCountryCode}${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `${defaultCountryCode}${digits.slice(1)}`;
  return digits;
}

function extractPhoneFromJid(jid?: string | null): string | undefined {
  if (!jid) return undefined;
  const userPart = jid.split('@')[0];
  return userPart.split(':')[0] || undefined;
}

interface OrgSessionRuntime {
  sock: WASocket | null;
  status: 'DISCONNECTED' | 'PAIRING' | 'CONNECTED';
  qrCode: string | null;
  pairingCode: string | null;
  pairingPhone: string | null;
  pairingCodeRequested: boolean;
  reconnectAttempts: number;
  reconnectTimer: NodeJS.Timeout | null;
  sendQueue: Promise<void>;
}

export interface SendMessageParams {
  recipientPhone: string;
  message: string;
  triggerType: 'INVOICE' | 'LOW_STOCK' | 'Z_REPORT' | 'HOLD_REMINDER' | 'TEST';
  referenceId?: string;
}

class WhatsAppManagerService {
  private sessions = new Map<string, OrgSessionRuntime>();

  private getOrCreateRuntime(orgId: string): OrgSessionRuntime {
    let rt = this.sessions.get(orgId);
    if (!rt) {
      rt = {
        sock: null,
        status: 'DISCONNECTED',
        qrCode: null,
        pairingCode: null,
        pairingPhone: null,
        pairingCodeRequested: false,
        reconnectAttempts: 0,
        reconnectTimer: null,
        sendQueue: Promise.resolve(),
      };
      this.sessions.set(orgId, rt);
    }
    return rt;
  }

  private getSessionDir(orgId: string): string {
    const safeOrg = orgId.replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(SESSIONS_ROOT, safeOrg);
  }

  private clearSessionFiles(orgId: string) {
    const dir = this.getSessionDir(orgId);
    try {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    } catch (err) {
      console.warn(`[WhatsApp] Failed to clear session folder for ${orgId}:`, err);
    }
  }

  private async ensureConnectionRecord(orgId: string) {
    return prisma.whatsAppConnection.upsert({
      where: { orgId },
      update: {},
      create: { orgId, status: 'DISCONNECTED' },
    });
  }

  public async getStatus(orgId: string) {
    const record = await this.ensureConnectionRecord(orgId);
    const rt = this.getOrCreateRuntime(orgId);
    const effectiveStatus = rt.sock ? rt.status : (record.status === 'CONNECTED' ? 'DISCONNECTED' : record.status);

    return {
      orgId,
      status: effectiveStatus,
      phoneNumber: record.phoneNumber,
      pushName: record.pushName,
      ownerWhatsappPhone: record.ownerWhatsappPhone,
      autoInvoiceOnPaid: record.autoInvoiceOnPaid,
      autoLowStockAlert: record.autoLowStockAlert,
      autoZReportDaily: record.autoZReportDaily,
      autoHoldOrderReminder: record.autoHoldOrderReminder,
      holdReminderHours: record.holdReminderHours,
      dailyReportTime: record.dailyReportTime,
      lastConnectedAt: record.lastConnectedAt,
      lastError: record.lastError,
      qrCode: rt.qrCode,
      pairingCode: rt.pairingCode,
    };
  }

  private async emitStatus(orgId: string) {
    try {
      const payload = await this.getStatus(orgId);
      RealtimeEvents.notifyWhatsAppStatus(orgId, payload);
    } catch {
      // Ignore broadcast errors
    }
  }

  public async updateSettings(
    orgId: string,
    patch: Partial<{
      ownerWhatsappPhone: string | null;
      autoInvoiceOnPaid: boolean;
      autoLowStockAlert: boolean;
      autoZReportDaily: boolean;
      autoHoldOrderReminder: boolean;
      holdReminderHours: number;
      dailyReportTime: string;
    }>
  ) {
    await this.ensureConnectionRecord(orgId);
    const data: Record<string, any> = {};
    if (patch.ownerWhatsappPhone !== undefined) {
      data.ownerWhatsappPhone = patch.ownerWhatsappPhone
        ? normalizeWhatsAppDigits(patch.ownerWhatsappPhone)
        : null;
    }
    if (patch.autoInvoiceOnPaid !== undefined) data.autoInvoiceOnPaid = Boolean(patch.autoInvoiceOnPaid);
    if (patch.autoLowStockAlert !== undefined) data.autoLowStockAlert = Boolean(patch.autoLowStockAlert);
    if (patch.autoZReportDaily !== undefined) data.autoZReportDaily = Boolean(patch.autoZReportDaily);
    if (patch.autoHoldOrderReminder !== undefined) data.autoHoldOrderReminder = Boolean(patch.autoHoldOrderReminder);
    if (patch.holdReminderHours !== undefined) {
      data.holdReminderHours = Math.max(1, Math.min(720, Math.round(patch.holdReminderHours)));
    }
    if (patch.dailyReportTime !== undefined && /^\d{2}:\d{2}$/.test(patch.dailyReportTime)) {
      data.dailyReportTime = patch.dailyReportTime;
    }

    await prisma.whatsAppConnection.update({ where: { orgId }, data });
    await this.emitStatus(orgId);
    return this.getStatus(orgId);
  }

  public async startSession(orgId: string, options?: { pairingPhone?: string; fresh?: boolean }) {
    const rt = this.getOrCreateRuntime(orgId);
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer);
      rt.reconnectTimer = null;
    }

    if (rt.sock) {
      try {
        rt.sock.ev.removeAllListeners('connection.update');
        rt.sock.ev.removeAllListeners('creds.update');
        rt.sock.end(undefined);
      } catch {
        // Ignore teardown error
      }
      rt.sock = null;
    }

    const pairingPhone = options?.pairingPhone ? normalizeWhatsAppDigits(options.pairingPhone) : null;
    if (options?.fresh || pairingPhone) {
      // Fresh pairing requested; clear incomplete creds if not currently connected
      const existing = await this.ensureConnectionRecord(orgId);
      if (existing.status !== 'CONNECTED' || options?.fresh) {
        this.clearSessionFiles(orgId);
      }
    }

    rt.status = 'PAIRING';
    rt.qrCode = null;
    rt.pairingCode = null;
    rt.pairingPhone = pairingPhone;
    rt.pairingCodeRequested = false;

    await prisma.whatsAppConnection.upsert({
      where: { orgId },
      update: { status: 'PAIRING', lastError: null },
      create: { orgId, status: 'PAIRING' },
    });
    await this.emitStatus(orgId);

    const baileys = await loadBaileys();
    const {
      default: makeWASocket,
      useMultiFileAuthState,
      DisconnectReason,
      fetchLatestBaileysVersion,
      fetchLatestWaWebVersion,
      Browsers,
    } = baileys;

    const sessionDir = this.getSessionDir(orgId);
    fs.mkdirSync(sessionDir, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    const { version } = await fetchLatestWaWebVersion({})
      .then((res) => (res?.version ? res : fetchLatestBaileysVersion()))
      .catch(() => fetchLatestBaileysVersion())
      .catch(() => ({ version: [2, 3000, 1057172481] as [number, number, number] }));

    const sock = makeWASocket({
      version,
      auth: state,
      logger: waLogger as any,
      printQRInTerminal: false,
      browser: Browsers.macOS('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });

    (sock.ws as any)?.on?.('frame', (frame: any) => {
      if (frame && !(frame instanceof Uint8Array) && frame.tag === 'iq') {
        const t = frame.attrs?.type;
        if (t === 'error' || (rt.pairingCodeRequested && rt.status === 'PAIRING')) {
          console.log(`[WhatsApp] IQ frame org=${orgId}:`, JSON.stringify({ attrs: frame.attrs, content: frame.content }));
        }
      }
    });

    rt.sock = sock;
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      console.log(`[WhatsApp] update org=${orgId} conn=${connection || '-'} hasQr=${Boolean(qr)}`);

      if (qr) {
        if (rt.pairingPhone && !state.creds.registered && !rt.pairingCodeRequested) {
          rt.pairingCodeRequested = true;
          try {
            // Brief delay after pair-device ACK so WhatsApp server accepts companion_hello cleanly
            await new Promise((r) => setTimeout(r, 800));
            const rawCode = await sock.requestPairingCode(rt.pairingPhone);
            console.log(`[WhatsApp] Generated pairing code ${rawCode} for ${rt.pairingPhone}`);
            // Format nicely as XXXX-XXXX if 8 chars
            rt.pairingCode = rawCode.length === 8 ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}` : rawCode;
            rt.qrCode = null;
          } catch (err: any) {
            console.warn(`[WhatsApp] Pairing code request failed for ${orgId}:`, err?.message);
            await prisma.whatsAppConnection.update({
              where: { orgId },
              data: { lastError: err?.message || 'Failed to generate pairing code' },
            });
          }
        } else if (!rt.pairingPhone) {
          rt.qrCode = qr;
          rt.pairingCode = null;
        }
        await this.emitStatus(orgId);
      }

      if (connection === 'open') {
        rt.status = 'CONNECTED';
        rt.qrCode = null;
        rt.pairingCode = null;
        rt.pairingPhone = null;
        rt.reconnectAttempts = 0;

        const linkedPhone = extractPhoneFromJid(sock.user?.id);
        const pushName = sock.user?.name || null;
        const current = await this.ensureConnectionRecord(orgId);

        await prisma.whatsAppConnection.update({
          where: { orgId },
          data: {
            status: 'CONNECTED',
            phoneNumber: linkedPhone || current.phoneNumber,
            pushName: pushName || current.pushName,
            ownerWhatsappPhone: current.ownerWhatsappPhone || linkedPhone || null,
            lastConnectedAt: new Date(),
            lastError: null,
          },
        });

        await this.emitStatus(orgId);
        this.flushQueuedMessages(orgId).catch(() => {});
      }

      if (connection === 'close') {
        const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;

        rt.sock = null;
        rt.qrCode = null;
        rt.pairingCode = null;

        if (loggedOut) {
          rt.status = 'DISCONNECTED';
          this.clearSessionFiles(orgId);
          await prisma.whatsAppConnection.update({
            where: { orgId },
            data: {
              status: 'DISCONNECTED',
              phoneNumber: null,
              pushName: null,
              lastError: 'WhatsApp session was logged out from phone.',
            },
          });
          await this.emitStatus(orgId);
          return;
        }

        const restartRequired = statusCode === DisconnectReason.restartRequired || statusCode === 515;
        const hasPairedIdentity = Boolean(
          state.creds.registered || (state.creds.me?.id && state.creds.me.id.includes(':'))
        );

        if (restartRequired || (hasPairedIdentity && rt.reconnectAttempts < 5)) {
          const delayMs = restartRequired
            ? 600
            : Math.min(30000, (rt.reconnectAttempts + 1) * 4000);
          if (!restartRequired) {
            rt.reconnectAttempts += 1;
          }
          rt.status = 'PAIRING';
          console.log(`[WhatsApp] ${restartRequired ? '515 restartRequired' : 'Reconnecting'} for ${orgId} in ${delayMs}ms`);
          rt.reconnectTimer = setTimeout(() => {
            this.startSession(orgId).catch((err) =>
              console.warn(`[WhatsApp] Reconnect failed for ${orgId}:`, err?.message)
            );
          }, delayMs);
          await this.emitStatus(orgId);
        } else {
          rt.status = 'DISCONNECTED';
          const reason = (lastDisconnect?.error as any)?.message || 'Connection closed';
          await prisma.whatsAppConnection.update({
            where: { orgId },
            data: { status: 'DISCONNECTED', lastError: reason },
          });
          await this.emitStatus(orgId);
        }
      }
    });

    await this.emitStatus(orgId);

    // Wait briefly (up to 4s) for initial QR or 8-char pairing code so the client gets it immediately
    const waitStart = Date.now();
    while (Date.now() - waitStart < 4000) {
      const liveStatus = rt.status as OrgSessionRuntime['status'];
      if (liveStatus === 'CONNECTED' || liveStatus === 'DISCONNECTED' || rt.pairingCode || rt.qrCode) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    return this.getStatus(orgId);
  }

  public async disconnect(orgId: string) {
    const rt = this.getOrCreateRuntime(orgId);
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer);
      rt.reconnectTimer = null;
    }

    if (rt.sock) {
      try {
        await rt.sock.logout();
      } catch {
        try {
          rt.sock.end(undefined);
        } catch {
          // Ignore
        }
      }
      rt.sock = null;
    }

    rt.status = 'DISCONNECTED';
    rt.qrCode = null;
    rt.pairingCode = null;
    rt.pairingPhone = null;
    rt.reconnectAttempts = 0;

    this.clearSessionFiles(orgId);

    await prisma.whatsAppConnection.upsert({
      where: { orgId },
      update: {
        status: 'DISCONNECTED',
        phoneNumber: null,
        pushName: null,
        lastError: null,
      },
      create: { orgId, status: 'DISCONNECTED' },
    });

    await this.emitStatus(orgId);
    return this.getStatus(orgId);
  }

  public async restoreAllSessions() {
    try {
      const allOrgs = await prisma.whatsAppConnection.findMany();
      for (const conn of allOrgs) {
        const credsPath = path.join(this.getSessionDir(conn.orgId), 'creds.json');
        let hasValidCreds = false;
        if (fs.existsSync(credsPath)) {
          try {
            const raw = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
            hasValidCreds = Boolean(raw?.registered || (raw?.me?.id && String(raw.me.id).includes(':')));
          } catch {
            hasValidCreds = false;
          }
        }

        if (hasValidCreds) {
          console.log(`[WhatsApp] Restoring linked session for org ${conn.orgId}`);
          this.startSession(conn.orgId).catch((err) =>
            console.warn(`[WhatsApp] Restore error for ${conn.orgId}:`, err?.message)
          );
        } else if (conn.status === 'CONNECTED') {
          await prisma.whatsAppConnection.update({
            where: { orgId: conn.orgId },
            data: { status: 'DISCONNECTED', lastError: 'Session credentials missing' },
          });
        }
      }
    } catch (err) {
      console.warn('[WhatsApp] Could not restore sessions on startup:', err);
    }
  }

  private enqueueSend(orgId: string, task: () => Promise<void>): Promise<void> {
    const rt = this.getOrCreateRuntime(orgId);
    const next = rt.sendQueue.then(async () => {
      await task();
      // Gentle pacing between automated WhatsApp messages
      await new Promise((r) => setTimeout(r, 1100));
    });
    rt.sendQueue = next.catch(() => {});
    return next;
  }

  public async sendMessage(orgId: string, params: SendMessageParams) {
    const recipient = normalizeWhatsAppDigits(params.recipientPhone);
    if (recipient.length < 10) {
      throw new Error('Invalid recipient WhatsApp number');
    }

    const log = await prisma.whatsAppMessageLog.create({
      data: {
        orgId,
        triggerType: params.triggerType,
        recipient,
        message: params.message,
        referenceId: params.referenceId || null,
        status: 'QUEUED',
      },
    });
    RealtimeEvents.notifyWhatsAppMessageLog(orgId, log);

    const rt = this.getOrCreateRuntime(orgId);
    const conn = await this.ensureConnectionRecord(orgId);

    if (rt.status !== 'CONNECTED' || !rt.sock) {
      if (conn.status === 'CONNECTED' && fs.existsSync(path.join(this.getSessionDir(orgId), 'creds.json'))) {
        // Session is reconnecting; leave QUEUED for flush on open
        this.startSession(orgId).catch(() => {});
        return log;
      }

      const failed = await prisma.whatsAppMessageLog.update({
        where: { id: log.id },
        data: { status: 'FAILED', error: 'WhatsApp account is not linked' },
      });
      RealtimeEvents.notifyWhatsAppMessageLog(orgId, failed);
      return failed;
    }

    await this.enqueueSend(orgId, async () => {
      await this.dispatchLogEntry(orgId, log.id, recipient, params.message);
    });

    return prisma.whatsAppMessageLog.findUnique({ where: { id: log.id } });
  }

  private async dispatchLogEntry(orgId: string, logId: string, recipient: string, message: string) {
    const rt = this.getOrCreateRuntime(orgId);
    if (rt.status !== 'CONNECTED' || !rt.sock) {
      const failed = await prisma.whatsAppMessageLog.update({
        where: { id: logId },
        data: { status: 'FAILED', error: 'WhatsApp socket disconnected before dispatch' },
      });
      RealtimeEvents.notifyWhatsAppMessageLog(orgId, failed);
      return;
    }

    try {
      const jid = `${recipient}@s.whatsapp.net`;
      await rt.sock.sendMessage(jid, { text: message });
      const sent = await prisma.whatsAppMessageLog.update({
        where: { id: logId },
        data: { status: 'SENT', sentAt: new Date(), error: null },
      });
      RealtimeEvents.notifyWhatsAppMessageLog(orgId, sent);
    } catch (err: any) {
      const failed = await prisma.whatsAppMessageLog.update({
        where: { id: logId },
        data: { status: 'FAILED', error: err?.message || 'WhatsApp send failed' },
      });
      RealtimeEvents.notifyWhatsAppMessageLog(orgId, failed);
    }
  }

  public async retryLog(orgId: string, logId: string) {
    const existing = await prisma.whatsAppMessageLog.findFirst({ where: { id: logId, orgId } });
    if (!existing) throw new Error('Message log not found');

    const rt = this.getOrCreateRuntime(orgId);
    if (rt.status !== 'CONNECTED' || !rt.sock) {
      throw new Error('Link your WhatsApp account first before retrying');
    }

    await prisma.whatsAppMessageLog.update({
      where: { id: logId },
      data: { status: 'QUEUED', error: null },
    });

    await this.enqueueSend(orgId, async () => {
      await this.dispatchLogEntry(orgId, existing.id, existing.recipient, existing.message);
    });

    return prisma.whatsAppMessageLog.findUnique({ where: { id: logId } });
  }

  private async flushQueuedMessages(orgId: string) {
    const queued = await prisma.whatsAppMessageLog.findMany({
      where: { orgId, status: 'QUEUED' },
      orderBy: { createdAt: 'asc' },
      take: 25,
    });
    for (const entry of queued) {
      await this.enqueueSend(orgId, async () => {
        await this.dispatchLogEntry(orgId, entry.id, entry.recipient, entry.message);
      });
    }
  }

  public async getMessageLogs(orgId: string, limit = 30) {
    return prisma.whatsAppMessageLog.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(100, Math.max(1, limit)),
    });
  }
}

export const WhatsAppManager = new WhatsAppManagerService();
