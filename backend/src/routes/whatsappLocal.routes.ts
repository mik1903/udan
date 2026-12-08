import { Router, Request, Response, NextFunction } from 'express';
import QRCode from 'qrcode';
import { prisma } from '../prisma';
import { WhatsAppManager } from '../services/whatsappManager';

const router = Router();

function requireLocalhost(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || '';
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') {
    return next();
  }
  return res.status(403).json({ error: 'Localhost access only' });
}

router.use(requireLocalhost);

async function resolveTargetOrgId(queryOrgId?: string): Promise<string> {
  if (queryOrgId) return queryOrgId;
  const latest = await prisma.whatsAppConnection.findFirst({
    orderBy: { updatedAt: 'desc' },
  });
  return latest?.orgId || 'cb64a099-71de-4be8-b809-09d93605ca05';
}

router.get('/whatsapp-link/status', async (req: Request, res: Response) => {
  try {
    const orgId = await resolveTargetOrgId(typeof req.query.orgId === 'string' ? req.query.orgId : undefined);
    const status = await WhatsAppManager.getStatus(orgId);
    let qrSvg: string | null = null;
    if (status.qrCode) {
      qrSvg = await QRCode.toString(status.qrCode, {
        type: 'svg',
        width: 260,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
    }
    return res.json({ ...status, qrSvg });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/whatsapp-link/start-qr', async (req: Request, res: Response) => {
  try {
    const orgId = await resolveTargetOrgId(typeof req.body?.orgId === 'string' ? req.body.orgId : undefined);
    const status = await WhatsAppManager.startSession(orgId, { fresh: true });
    let qrSvg: string | null = null;
    if (status.qrCode) {
      qrSvg = await QRCode.toString(status.qrCode, {
        type: 'svg',
        width: 260,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
    }
    return res.json({ ...status, qrSvg });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/whatsapp-link/disconnect', async (req: Request, res: Response) => {
  try {
    const orgId = await resolveTargetOrgId(typeof req.body?.orgId === 'string' ? req.body.orgId : undefined);
    const status = await WhatsAppManager.disconnect(orgId);
    return res.json(status);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/whatsapp-link', async (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Udan POS — Link WhatsApp</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0B0D13; color: #F8FAFC; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .card { width: 100%; max-width: 440px; background: #161922; border: 1px solid #262B38; border-radius: 20px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.5); text-align: center; }
    .badge { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-bottom: 16px; background: #202430; color: #94A3B8; }
    .badge.connected { background: rgba(16,185,129,0.16); color: #10B981; }
    .badge.pairing { background: rgba(245,158,11,0.16); color: #F59E0B; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
    h1 { margin: 0 0 6px; font-size: 20px; font-weight: 800; }
    p { margin: 0 0 18px; font-size: 13px; color: #94A3B8; line-height: 1.5; }
    .qr-box { background: #FFFFFF; border-radius: 16px; padding: 14px; display: inline-block; margin-bottom: 18px; min-height: 260px; min-width: 260px; display: flex; align-items: center; justify-content: center; margin-left: auto; margin-right: auto; }
    .btn { background: #25D366; color: #FFFFFF; border: 0; border-radius: 12px; padding: 12px 18px; font-size: 14px; font-weight: 800; cursor: pointer; width: 100%; }
    .btn:hover { opacity: 0.92; }
    .btn.secondary { background: #252A36; color: #E2E8F0; margin-top: 10px; }
    .steps { text-align: left; background: #11141C; border: 1px solid #222733; border-radius: 12px; padding: 14px; margin-top: 16px; font-size: 12.5px; color: #CBD5E1; line-height: 1.6; }
    .meta { font-size: 11px; color: #64748B; margin-top: 12px; word-break: break-all; }
  </style>
</head>
<body>
  <div class="card">
    <div id="badge" class="badge"><span class="dot"></span><span id="statusText">Loading...</span></div>
    <h1>Udan WhatsApp Link</h1>
    <p id="subText">Scan this QR code from WhatsApp on your Poco phone to enable automated receipts & alerts.</p>
    <div id="qrBox" class="qr-box"><span style="color:#64748B;font-size:13px;">Click "Generate QR Code" below</span></div>
    <button id="genBtn" class="btn" onclick="startQr()">Generate / Refresh QR Code</button>
    <button id="discBtn" class="btn secondary" style="display:none" onclick="disconnectWa()">Unlink WhatsApp</button>
    <div class="steps">
      <strong>On your Poco phone:</strong><br/>
      1. Open <strong>WhatsApp</strong> (or WhatsApp Business)<br/>
      2. Tap <strong>⋮ → Linked devices → Link a device</strong><br/>
      3. Point the camera at this QR code
    </div>
    <div id="orgMeta" class="meta"></div>
  </div>
  <script>
    async function refresh() {
      try {
        const res = await fetch('/whatsapp-link/status');
        const data = await res.json();
        const badge = document.getElementById('badge');
        const statusText = document.getElementById('statusText');
        const subText = document.getElementById('subText');
        const qrBox = document.getElementById('qrBox');
        const genBtn = document.getElementById('genBtn');
        const discBtn = document.getElementById('discBtn');
        document.getElementById('orgMeta').textContent = 'Org ID: ' + (data.orgId || '');

        badge.className = 'badge ' + (data.status === 'CONNECTED' ? 'connected' : data.status === 'PAIRING' ? 'pairing' : '');
        statusText.textContent = data.status || 'DISCONNECTED';

        if (data.status === 'CONNECTED') {
          subText.textContent = 'Connected to +' + (data.phoneNumber || '') + (data.pushName ? ' (' + data.pushName + ')' : '') + '. You can now return to Udan on your Poco!';
          qrBox.style.display = 'none';
          genBtn.style.display = 'none';
          discBtn.style.display = 'block';
        } else {
          qrBox.style.display = 'flex';
          genBtn.style.display = 'block';
          discBtn.style.display = 'none';
          if (data.qrSvg) {
            qrBox.innerHTML = data.qrSvg;
          } else if (data.pairingCode) {
            qrBox.innerHTML = '<div style="color:#0F172A;padding:12px;"><div style="font-size:12px;font-weight:700;color:#64748B;margin-bottom:6px;">PAIRING MODE ACTIVE</div><div style="font-size:13px;">Click <strong>Generate / Refresh QR Code</strong> to switch to QR scan.</div></div>';
          } else {
            qrBox.innerHTML = '<span style="color:#64748B;font-size:13px;">Click "Generate / Refresh QR Code" below</span>';
          }
        }
      } catch (e) {}
    }
    async function startQr() {
      document.getElementById('qrBox').innerHTML = '<span style="color:#64748B;font-size:13px;">Generating QR...</span>';
      await fetch('/whatsapp-link/start-qr', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      await refresh();
    }
    async function disconnectWa() {
      await fetch('/whatsapp-link/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      await refresh();
    }
    refresh();
    setInterval(refresh, 2000);
  </script>
</body>
</html>`);
});

export default router;
