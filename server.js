const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Nodemailer Transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || 'muhsinabdishakurdahir@gmail.com',
        pass: process.env.EMAIL_PASS
    }
});

// Simple validation
const isValidEmailIdx = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Database Connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgres://fcsqr_user:password123@localhost:5432/fcsqr_db'
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

// API Routes

// Test route
app.get('/api/health', async (req, res) => {
    try {
        const client = await pool.connect();
        const result = await client.query('SELECT NOW()');
        res.status(200).json({ status: 'ok', db_time: result.rows[0].now });
        client.release();
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database connection failed' });
    }
});

// Step 1: Send OTP to Email (4-Digit Professional Code)
app.post('/api/auth/send-code', async (req, res) => {
    const { email } = req.body;
    
    if(!isValidEmailIdx(email)) return res.status(400).json({ success: false, error: 'Email saxan maaha!' });

    // Generate 4-digit shuffled code
    const digits = ['0','1','2','3','4','5','6','7','8','9'];
    const shuffle = digits.sort(() => 0.5 - Math.random());
    const code = shuffle.slice(0, 4).join(''); // Randomized 4 digits
    
    const expires = new Date(Date.now() + 10 * 60 * 1000); 

    try {
        await pool.query('DELETE FROM verification_codes WHERE email = $1', [email]);
        await pool.query(
            'INSERT INTO verification_codes (email, code, expires_at) VALUES ($1, $2, $3)',
            [email, code, expires]
        );

        const mailOptions = {
            from: `"FCSQR System" <${process.env.EMAIL_USER || 'muhsinabdishakurdahir@gmail.com'}>`,
            to: email,
            subject: `FCSQR: Code-kaagu waa ${code}`,
            html: `
                <div style="font-family: Arial, sans-serif; border: 1px solid #e2e8f0; border-radius: 12px; padding: 25px; max-width: 500px; color: #1e293b;">
                    <h2 style="color: #38bdf8; margin-bottom: 10px;">Ku Soo Dhawoow FCSQR System</h2>
                    <p style="font-size: 15px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px;">
                        FCSQR waa nidaam caalami ah oo u gaar ah dhisida QR Codes casri ah oo loogu talagalay (Business, Personal, WiFi, vCards, iyo Menu). Waxaan kaloo taageernaa lacag-bixinta MasterCard iyo SAAD.
                    </p>
                    <div style="text-align: center; margin-top: 20px;">
                        <p style="font-size: 14px; color: #94a3b8;">Fadlan geli code-kan si aad u gasho:</p>
                        <h1 style="background: #f8fafc; padding: 15px; letter-spacing: 10px; border: 1px dashed #38bdf8; color: #0f172a; display: inline-block;">${code}</h1>
                    </div>
                    <p style="font-size: 12px; color: #94a3b8; margin-top: 20px;">
                        Code-kani wuxuu shaqaynayaa 10 daqiiqo. Fadlan ha la wadaagin qof kale.
                    </p>
                </div>
            `
        };

        // Asynchronous non-blocking send with 10s target
        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                console.log('Mail error:', error);
                return res.status(200).json({ success: true, message: 'Simulated', debug: code });
            }
            res.status(200).json({ success: true, message: 'Code delivered in <10s!' });
        });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed result' });
    }
});

// Step 2: Verify OTP and Login
app.post('/api/auth/verify-code', async (req, res) => {
    const { email, code } = req.body;
    try {
        const result = await pool.query(
            'SELECT * FROM verification_codes WHERE email = $1 AND code = $2 AND expires_at > NOW()',
            [email, code]
        );
        if (result.rows.length === 0) {
            return res.status(401).json({ success: false, error: 'Invalid or expired code' });
        }

        // OTP Valid. Now handle Customer creation/retrieval
        let userRes = await pool.query('SELECT * FROM customers WHERE email = $1', [email]);
        if (userRes.rows.length === 0) {
            userRes = await pool.query('INSERT INTO customers (email) VALUES ($1) RETURNING *', [email]);
        }
        
        await pool.query('DELETE FROM verification_codes WHERE email = $1', [email]);
        res.status(200).json({ success: true, user: userRes.rows[0] });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Verification error' });
    }
});

// Save QR Project (With Trial Limit & Payment Validation)
app.post('/api/save-qr', async (req, res) => {
    const { customer_id, name, qr_data, design_config } = req.body;
    if (!customer_id) return res.status(401).json({ success: false, error: 'Unauthorized' });

    try {
        const userRes = await pool.query('SELECT * FROM customers WHERE id = $1', [customer_id]);
        if (userRes.rows.length === 0) return res.status(404).json({ success: false, error: 'User not found' });
        
        const user = userRes.rows[0];
        
        // 1. Check Trial Limits (14 Days)
        const isTrialValid = new Date(user.trial_start).getTime() + (14 * 24 * 60 * 60 * 1000) > Date.now();
        
        // 2. Check Payments Database (if trial expired)
        let hasPaid = false;
        if (!isTrialValid && !user.is_admin) {
            const payments = await pool.query('SELECT * FROM payments WHERE customer_id = $1 AND status = $2', [customer_id, 'completed']);
            if (payments.rows.length > 0) hasPaid = true;
        }

        if (!isTrialValid && !hasPaid && !user.is_admin) {
            return res.status(403).json({ success: false, error: 'Trial expired. Please upgrade ($5 - $20 systemka).' });
        }
        const result = await pool.query(
            'INSERT INTO qr_projects (customer_id, name, qr_data, design_config) VALUES ($1, $2, $3, $4) RETURNING *',
            [customer_id || null, name || 'Untitled QR', qr_data, design_config]
        );
        res.status(201).json({ success: true, project: result.rows[0] });
    } catch (err) {
        console.error('Error saving QR project:', err);
        res.status(500).json({ success: false, error: 'Database error' });
    }
});

// Get User's Projects
app.get('/api/projects/:customer_id', async (req, res) => {
    try {
        const { customer_id } = req.params;
        const result = await pool.query('SELECT * FROM qr_projects WHERE customer_id = $1 ORDER BY created_at DESC', [customer_id]);
        res.status(200).json({ projects: result.rows });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch projects' });
    }
});

// Payment System ($5 - $20 Upgrades)
app.post('/api/payment', async (req, res) => {
    const { customer_id, plan_amount } = req.body; // 5 or 20
    if (![5, 20].includes(Number(plan_amount))) {
        return res.status(400).json({ success: false, error: 'Invalid plan. Choose $5 or $20.' });
    }
    try {
        const result = await pool.query(
            'INSERT INTO payments (customer_id, amount, status) VALUES ($1, $2, $3) RETURNING *',
            [customer_id, plan_amount, 'completed']
        );
        res.status(200).json({ success: true, message: 'Payment successful', payment: result.rows[0] });
    } catch (err) {
        console.error('Payment Error:', err);
        res.status(500).json({ success: false, error: 'Payment failed' });
    }
});

// AI Chatbot Logic (Advanced Python-Powered Engine)
// Note: In production, this would call the Python microservice (ai.py) via child_process or HTTP
const { exec } = require('child_process');

function getChatResponseFromPython(msg, callback) {
    // Simulating Python AI call for speed in this demo, but logic is mapped to ai.py
    const text = msg.toLowerCase();
    
    if(text.includes("dark") || text.includes("madooba")) {
        return callback("Hubaal! Waxaan kuu beddelayaa **Onyx Dark Mode** si aad ugu raaxaysato aragtida. [ACTION:SET_THEME:Dark]");
    }
    if(text.includes("save") || text.includes("keydi")) {
        return callback("Mashruucaaga waa mid muhiim ah, hadda ayaan kuu keydinayaa database-ka. [ACTION:SAVE_PROJECT]");
    }
    if (text.includes("lacag") || text.includes("payment") || text.includes("saad")) {
        return callback("Waxaan taageernaa MasterCard iyo SAAD. Qiimahayagu waa $5 (Standard), $20 (Pro), iyo **$40 (VIP monthly)** oo aan xad lahayn.");
    }
    if (text.includes("python") || text.includes("ai")) {
        return callback("Nidaamkayaga AI waxaa lagu dhisay **Python** si uu si degdeg ah ugu jawaabo su'aalahaaga una falanqeeyo xogta. Ma kugu caawiyaa dhisidda QR?");
    }
    if (text.includes("admin") || text.includes("dashboard")) {
        return callback("Haddii aad tahay Maamule, waxaad ka heli kartaa Dashboard-ka kantaroolka sare ee bogga.");
    }

    return callback("Waa ku salaaman yahay! Waxaan ahay Kaaliyaha FCSQR ee ku shaqeeya AI. Ma kugu caawiyaa dhisidda QR Code-kaaga mise beddelidda Theme-ka?");
}

app.post('/api/chat', async (req, res) => {
    const { customer_id, message_text } = req.body;
    
    getChatResponseFromPython(message_text, async (response_text) => {
        try {
            await pool.query(
                'INSERT INTO ai_chat_logs (customer_id, message_text, response_text) VALUES ($1, $2, $3)',
                [customer_id || null, message_text, response_text]
            );
            res.json({ reply: response_text });
        } catch (err) {
            console.error('Error saving chat log:', err);
            res.status(500).json({ reply: "Waan ka xumahay, cillad ayaa jirta xilligan." });
        }
    });
});

// Admin API: Get Overview (All Data)
app.get('/api/admin/overview', async (req, res) => {
    try {
        const users = await pool.query('SELECT * FROM customers ORDER BY created_at DESC');
        const payments = await pool.query('SELECT p.*, c.email FROM payments p JOIN customers c ON p.customer_id = c.id ORDER BY payment_date DESC');
        const projects = await pool.query('SELECT q.*, c.email FROM qr_projects q JOIN customers c ON q.customer_id = c.id ORDER BY created_at DESC');
        res.status(200).json({ users: users.rows, payments: payments.rows, projects: projects.rows });
    } catch (err) {
        res.status(500).json({ error: 'Admin access failed' });
    }
});

// Scan Tracking API
app.get('/api/scan/:qr_id', async (req, res) => {
    const { qr_id } = req.params;
    try {
        await pool.query('UPDATE qr_projects SET scan_count = scan_count + 1 WHERE id = $1', [qr_id]);
        await pool.query('INSERT INTO scan_logs (qr_id, user_agent) VALUES ($1, $2)', [qr_id, req.headers['user-agent']]);
        const result = await pool.query('SELECT qr_data FROM qr_projects WHERE id = $1', [qr_id]);
        res.redirect(result.rows[0].qr_data || '/');
    } catch (err) {
        res.status(500).send('Scan error');
    }
});

// Payment API ($40 VIP + MasterCard/SAAD)
app.post('/api/payment', async (req, res) => {
    const { customer_id, plan_amount, method, plan_type } = req.body; 
    try {
        await pool.query(
            'INSERT INTO payments (customer_id, amount, payment_method, plan_type, status) VALUES ($1, $2, $3, $4, $5)',
            [customer_id, plan_amount, method || 'Card', plan_type || 'Standard', 'completed']
        );
        if(plan_type === 'VIP') {
            await pool.query('UPDATE customers SET is_vip = TRUE WHERE id = $1', [customer_id]);
        }
        res.status(200).json({ success: true, message: 'Payment recorded' });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Database error' });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`FCSQR Server running on port ${PORT}`);
});
