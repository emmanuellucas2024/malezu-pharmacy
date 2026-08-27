import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure data and backup directories exist
const DATA_DIR = path.join(process.cwd(), 'data');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

const PROD_DB_FILE = path.join(DATA_DIR, 'malezu_pharmacy_db_prod.json');
const SANDBOX_DB_FILE = path.join(DATA_DIR, 'malezu_pharmacy_db_sandbox.json');

// Helper to get local network IP addresses for LAN access
function getLocalNetworkAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const k in interfaces) {
    for (const k2 in interfaces[k]) {
      const address = interfaces[k]![k2];
      if (address.family === 'IPv4' && !address.internal) {
        addresses.push(address.address);
      }
    }
  }
  return addresses;
}

// ==================== API ROUTES ====================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    system: 'Malezu Nkwavi Pharmacy Management System',
    serverTime: new Date().toISOString(),
    timezone: 'Africa/Dar_es_Salaam',
    version: '1.0.0'
  });
});

app.get('/api/lan-info', (req, res) => {
  const localIps = getLocalNetworkAddresses();
  const primaryIp = localIps[0] || '127.0.0.1';
  res.json({
    primaryIp,
    allIps: localIps,
    port: PORT,
    localUrl: `http://localhost:${PORT}`,
    lanUrl: `http://${primaryIp}:${PORT}`,
    hostname: os.hostname(),
    osType: os.type(),
    networkStatus: 'Active Local Server'
  });
});

// Database Synchronization endpoint
app.get('/api/db/sync', (req, res) => {
  const mode = req.query.mode === 'sandbox' ? 'sandbox' : 'production';
  const targetFile = mode === 'sandbox' ? SANDBOX_DB_FILE : PROD_DB_FILE;

  if (fs.existsSync(targetFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
      return res.json({ success: true, mode, database: data });
    } catch {
      return res.json({ success: false, mode, database: null });
    }
  }
  res.json({ success: true, mode, database: null });
});

app.post('/api/db/sync', (req, res) => {
  try {
    const { mode, database } = req.body;
    const isSandbox = mode === 'sandbox';
    const targetFile = isSandbox ? SANDBOX_DB_FILE : PROD_DB_FILE;

    if (database) {
      fs.writeFileSync(targetFile, JSON.stringify(database, null, 2), 'utf-8');

      // Create an automatic timestamped backup every few saves (if production)
      if (!isSandbox) {
        const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const backupFileName = `MalezuNkwavi_AutoBackup_${dateStr}.json`;
        const backupFilePath = path.join(BACKUPS_DIR, backupFileName);
        
        // Keep backups pruned to recent 20
        fs.writeFileSync(backupFilePath, JSON.stringify(database, null, 2), 'utf-8');
        const existingBackups = fs.readdirSync(BACKUPS_DIR)
          .filter(f => f.endsWith('.json'))
          .sort()
          .reverse();

        if (existingBackups.length > 25) {
          existingBackups.slice(25).forEach(f => {
            try { fs.unlinkSync(path.join(BACKUPS_DIR, f)); } catch {}
          });
        }
      }
    }

    res.json({
      success: true,
      mode: isSandbox ? 'sandbox' : 'production',
      savedAt: new Date().toISOString()
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to persist database.' });
  }
});

// Remote Owner Reports endpoint
app.get('/api/owner/reports', (req, res) => {
  try {
    if (!fs.existsSync(PROD_DB_FILE)) {
      return res.json({
        success: true,
        salesCount: 0,
        todaySales: 0,
        todayProfit: 0,
        todayExpenses: 0,
        netProfit: 0,
        totalMedicines: 0,
        lowStockCount: 0,
        expiringCount: 0,
        expiredCount: 0,
        lastUpdated: new Date().toISOString()
      });
    }

    const db = JSON.parse(fs.readFileSync(PROD_DB_FILE, 'utf-8'));
    const today = new Date().toISOString().slice(0, 10);

    const todaySalesList = (db.sales || []).filter((s: any) => s.timestamp && s.timestamp.startsWith(today));
    const todayExpensesList = (db.expenses || []).filter((e: any) => e.date && e.date.startsWith(today));

    const todaySales = todaySalesList.reduce((acc: number, s: any) => acc + (s.totalAmount || 0), 0);
    const todayCost = todaySalesList.reduce((acc: number, s: any) => acc + (s.totalCost || 0), 0);
    const todayProfit = todaySales - todayCost;
    const todayExpenses = todayExpensesList.reduce((acc: number, e: any) => acc + (e.amount || 0), 0);
    const netProfit = todayProfit - todayExpenses;

    const medicines = db.medicines || [];
    const batches = db.batches || [];

    let lowStockCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (const b of batches) {
      if (b.status === 'active' && b.currentQuantity > 0 && b.expiryDate) {
        const exp = new Date(b.expiryDate);
        exp.setHours(0, 0, 0, 0);
        const days = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (days <= 0) expiredCount++;
        else if (days <= 90) expiringCount++;
      }
    }

    for (const m of medicines) {
      const mBatches = batches.filter((b: any) => b.medicineId === m.id && b.status === 'active');
      const stock = mBatches.reduce((acc: number, b: any) => acc + (b.currentQuantity || 0), 0);
      if (stock <= (m.minStockLevel || 10)) {
        lowStockCount++;
      }
    }

    res.json({
      success: true,
      pharmacyName: db.settings?.name || 'Malezu Nkwavi Pharmacy',
      todaySales,
      todayProfit,
      todayExpenses,
      netProfit,
      totalTransactions: todaySalesList.length,
      totalMedicines: medicines.length,
      lowStockCount,
      expiringCount,
      expiredCount,
      lastUpdated: db.lastUpdated || new Date().toISOString()
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// List backups available on local disk
app.get('/api/db/backups', (req, res) => {
  try {
    const files = fs.readdirSync(BACKUPS_DIR)
      .filter(f => f.endsWith('.json'))
      .map(name => {
        const stat = fs.statSync(path.join(BACKUPS_DIR, name));
        return {
          fileName: name,
          sizeBytes: stat.size,
          createdAt: stat.birthtime.toISOString()
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({ success: true, backups: files });
  } catch {
    res.json({ success: true, backups: [] });
  }
});

// Start Server with Vite or Static
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Malezu Nkwavi Pharmacy Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
