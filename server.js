const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3005;
const WEBHOOK_URL = 'http://localhost:3000/api/webhooks/whatsapp';

// State
let currentStatus = 'disconnected'; // disconnected, generating, ready_to_scan, connected
let qrCodeBase64 = null;
let connectedNumber = '';
let connectedDevice = '';
let connectedAt = '';

console.log('Inicializando WhatsApp Client...');
const client = new Client({
  authStrategy: new LocalAuth({ dataPath: './auth_session' }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-accelerated-2d-canvas', '--no-first-run', '--no-zygote', '--single-process', '--disable-gpu']
  }
});

// Events
client.on('qr', async (qr) => {
  console.log('Generando nuevo QR...');
  currentStatus = 'ready_to_scan';
  qrCodeBase64 = await qrcode.toDataURL(qr);
});

client.on('ready', () => {
  console.log('¡WhatsApp Conectado exitosamente!');
  currentStatus = 'connected';
  qrCodeBase64 = null;
  connectedAt = new Date().toISOString();
  connectedNumber = client.info?.wid?.user || 'Desconocido';
  connectedDevice = client.info?.platform || 'Web';
});

client.on('authenticated', () => {
  console.log('Autenticado en WhatsApp.');
});

client.on('auth_failure', msg => {
  console.error('Fallo en la autenticación:', msg);
  currentStatus = 'disconnected';
});

client.on('disconnected', (reason) => {
  console.log('WhatsApp desconectado:', reason);
  currentStatus = 'disconnected';
  connectedNumber = '';
  connectedDevice = '';
  connectedAt = '';
  qrCodeBase64 = null;
  // Try to reconnect immediately
  client.initialize();
});

// Handle incoming messages
client.on('message', async (msg) => {
  if (msg.from === 'status@broadcast') return; // Ignore status updates
  if (msg.isGroupMsg) return; // Ignore groups for CRM
  
  console.log(`Nuevo mensaje recibido de ${msg.from}: ${msg.body}`);
  
  // Send to Cortan Webhook
  try {
    const response = await axios.post(WEBHOOK_URL, {
      type: 'message',
      from: msg.from,
      body: msg.body,
      timestamp: msg.timestamp,
      notifyName: msg._data?.notifyName || 'Cliente'
    });
    
    // If Cortan decides to auto-reply, it returns 'auto_reply' with text
    if (response.data && response.data.action === 'auto_reply' && response.data.reply) {
      console.log(`Auto-respondiendo a ${msg.from}...`);
      await client.sendMessage(msg.from, response.data.reply);
    }
  } catch (err) {
    console.error('Error enviando webhook de mensaje a Cortan:', err.message);
  }
});

// Handle incoming WhatsApp calls
client.on('call', async (call) => {
  console.log(`Llamada entrante de WhatsApp desde ${call.from} (isVideo: ${call.isVideo})`);
  
  try {
    await axios.post(WEBHOOK_URL, {
      type: 'call',
      from: call.from,
      isVideo: call.isVideo,
      timestamp: Date.now(),
      notifyName: 'Cliente (Llamada)'
    });
  } catch (err) {
    console.error('Error enviando webhook de llamada a Cortan:', err.message);
  }
});

client.initialize();
currentStatus = 'generating';

// API Endpoints for Cortan Frontend

// Get status
app.get('/api/status', (req, res) => {
  res.json({
    status: currentStatus,
    qrCode: qrCodeBase64,
    connectedNumber,
    connectedDevice,
    connectedAt
  });
});

// Send Message (Triggered manually or by a campaign in Cortan)
app.post('/api/send', async (req, res) => {
  const { to, message } = req.body; // to: '34600123456'
  
  if (currentStatus !== 'connected') {
    return res.status(400).json({ error: 'WhatsApp no está conectado' });
  }
  if (!to || !message) {
    return res.status(400).json({ error: 'Faltan parámetros (to, message)' });
  }

  try {
    const chatId = `${to}@c.us`; // Standard format for whatsapp-web.js
    await client.sendMessage(chatId, message);
    res.json({ success: true });
  } catch (err) {
    console.error('Error enviando mensaje:', err);
    res.status(500).json({ error: 'Error enviando mensaje' });
  }
});

// Disconnect
app.post('/api/disconnect', async (req, res) => {
  console.log('Recibida petición de desconexión...');
  if (currentStatus === 'connected') {
    await client.logout();
  }
  currentStatus = 'disconnected';
  qrCodeBase64 = null;
  connectedNumber = '';
  connectedDevice = '';
  connectedAt = '';
  client.initialize(); // Restart the generator
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`🚀 Cortan WhatsApp Microservice corriendo en el puerto ${PORT}`);
});
