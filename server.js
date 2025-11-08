const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const session = require('express-session');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const http = require('http');
const multer = require('multer');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: true,
    credentials: true
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Session configuration
app.use(session({
    secret: 'know-law-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // Set to true if using HTTPS
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Database initialization
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to SQLite database.');
        initializeDatabase();
    }
});

// Initialize database tables
function initializeDatabase() {
    db.serialize(() => {
        // Users table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) {
                console.error('Error creating users table:', err.message);
            } else {
                console.log('Users table ready.');
            }
        });
    });
}

// Helper function to query database (promise-based)
function dbQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) {
                reject(err);
            } else {
                resolve(rows);
            }
        });
    });
}

function dbRun(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) {
                reject(err);
            } else {
                resolve({ lastID: this.lastID, changes: this.changes });
            }
        });
    });
}

// API Routes

// Register endpoint
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password, confirmPassword } = req.body;

        // Validation
        if (!name || !email || !password || !confirmPassword) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ success: false, message: 'Passwords do not match' });
        }

        if (password.length < 6) {
            return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        }

        // Check if user already exists
        const existingUsers = await dbQuery('SELECT * FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert user into database
        const result = await dbRun(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name, email, hashedPassword]
        );

        // Create session
        req.session.userId = result.lastID;
        req.session.userEmail = email;
        req.session.userName = name;

        res.json({
            success: true,
            message: 'Registration successful',
            user: {
                id: result.lastID,
                name: name,
                email: email
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ success: false, message: 'Server error during registration' });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        // Find user
        const users = await dbQuery('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        const user = users[0];

        // Verify password
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        // Create session
        req.session.userId = user.id;
        req.session.userEmail = user.email;
        req.session.userName = user.name;

        res.json({
            success: true,
            message: 'Login successful',
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
});

// Check session endpoint
app.get('/api/session', (req, res) => {
    if (req.session.userId) {
        res.json({
            success: true,
            user: {
                id: req.session.userId,
                email: req.session.userEmail,
                name: req.session.userName,
                isGuest: req.session.isGuest || req.session.userId === 'guest'
            }
        });
    } else {
        // Return guest access option
        res.json({
            success: false,
            message: 'Not authenticated',
            allowGuest: true
        });
    }
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'Error logging out' });
        }
        res.json({ success: true, message: 'Logged out successfully' });
    });
});

// Guest session endpoint
app.post('/api/guest', (req, res) => {
    // Create a guest session
    req.session.userId = 'guest';
    req.session.userEmail = 'guest@knowlaw.com';
    req.session.userName = 'Guest User';
    req.session.isGuest = true;

    res.json({
        success: true,
        message: 'Guest session created',
        user: {
            id: 'guest',
            name: 'Guest User',
            email: 'guest@knowlaw.com',
            isGuest: true
        }
    });
});

// Get user dashboard data
app.get('/api/dashboard', async (req, res) => {
    try {
        // Allow guest access
        if (!req.session.userId) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        // Handle guest user
        if (req.session.isGuest || req.session.userId === 'guest') {
            const totalUsers = await dbQuery('SELECT COUNT(*) as count FROM users');
            
            return res.json({
                success: true,
                user: {
                    id: 'guest',
                    name: 'Guest User',
                    email: 'guest@knowlaw.com',
                    createdAt: new Date().toISOString(),
                    isGuest: true
                },
                stats: {
                    totalUsers: totalUsers[0].count,
                    daysActive: 0
                }
            });
        }

        // Handle authenticated user
        const users = await dbQuery('SELECT * FROM users WHERE id = ?', [req.session.userId]);
        if (users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const user = users[0];

        // Get user stats
        const totalUsers = await dbQuery('SELECT COUNT(*) as count FROM users');
        
        // Calculate days since account creation
        const createdDate = new Date(user.created_at);
        const now = new Date();
        const daysActive = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));
        
        res.json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                createdAt: user.created_at
            },
            stats: {
                totalUsers: totalUsers[0].count,
                daysActive: daysActive
            }
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Serve static files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/auth.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'auth.html'));
});

app.get('/dashboard.html', (req, res) => {
    // Allow access to dashboard even without authentication (for guest users)
    // The dashboard will handle guest mode in the frontend
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

app.get('/chat.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'chat.html'));
});

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = './uploads';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: function (req, file, cb) {
        const allowedTypes = /pdf|doc|docx|txt|jpg|jpeg|png/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only PDF, DOC, DOCX, TXT, JPG, JPEG, and PNG files are allowed'));
        }
    }
});

// AI Chat endpoint
// Error handler for multer
const uploadErrorHandler = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ 
                success: false, 
                message: 'File size too large. Maximum size is 10MB.' 
            });
        }
        return res.status(400).json({ 
            success: false, 
            message: 'File upload error: ' + err.message 
        });
    }
    if (err) {
        return res.status(400).json({ 
            success: false, 
            message: err.message || 'File upload error' 
        });
    }
    next();
};

app.post('/api/chat', upload.any(), uploadErrorHandler, async (req, res) => {
    try {
        const message = req.body.message || '';
        const files = req.files || [];

        // If no message and no files, return error
        if (!message.trim() && files.length === 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Message or file is required' 
            });
        }

        // Process files if any
        let fileInfo = '';
        if (files.length > 0) {
            const fileNames = files.map(f => f.originalname).join(', ');
            fileInfo = `\n\n[User uploaded ${files.length} file(s): ${fileNames}]`;
            
            // Here you could process file contents
            // For now, we'll just acknowledge the files
            // In a real implementation, you might extract text from PDFs, images, etc.
        }

        // AI Legal Assistant Response Logic
        const userQuery = message + fileInfo;
        const aiResponse = generateAIResponse(userQuery, files);

        // Clean up uploaded files after processing
        if (files && files.length > 0) {
            files.forEach(file => {
                try {
                    if (file.path && fs.existsSync(file.path)) {
                        fs.unlinkSync(file.path);
                    }
                } catch (err) {
                    console.error('Error deleting file:', err);
                }
            });
        }

        // Simulate AI thinking time (optional - remove for faster responses)
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000));

        res.json({
            success: true,
            response: aiResponse
        });
    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Error processing chat request' 
        });
    }
});

// AI Response Generator (Legal Assistant)
function generateAIResponse(userMessage, files = []) {
    const message = userMessage.toLowerCase().trim();
    
    // Handle file uploads
    if (files.length > 0) {
        const fileNames = files.map(f => f.originalname).join(', ');
        return `Thank you for uploading ${files.length} file(s): ${fileNames}. I've received your documents. 

While I can provide general legal information, I recommend reviewing the documents with a qualified attorney for specific legal advice. 

Could you tell me what specific legal question you have about these documents? For example:
- Do you need help understanding a contract?
- Are you looking for clarification on legal terms?
- Do you need help identifying potential legal issues?

Please describe what you'd like me to help you with regarding these files.`;
    }
    
    // Legal knowledge base - responses to common legal questions
    const responses = {
        // Tenant rights
        'tenant': 'As a tenant, you have several important rights including the right to habitable living conditions, privacy, protection from unlawful eviction, and the right to have your security deposit returned under certain conditions. Landlords must provide proper notice before entering your rental unit and cannot discriminate based on protected characteristics.',
        
        'rent': 'Your rights as a tenant regarding rent include the right to receive proper notice before rent increases, protection from retaliatory eviction if you report code violations, and the right to withhold rent in some jurisdictions if the landlord fails to make necessary repairs. Always check your local tenant laws as they vary by location.',
        
        // Filing complaints
        'complaint': 'To file a legal complaint, you typically need to: 1) Identify the appropriate court or agency, 2) Prepare a written complaint detailing the facts, 3) File the complaint with the court clerk, 4) Pay any required filing fees, and 5) Serve the complaint to the defendant. Consider consulting with an attorney for complex matters.',
        
        'sue': 'Before filing a lawsuit, consider: 1) Whether you have a valid legal claim, 2) The statute of limitations in your jurisdiction, 3) Whether mediation or negotiation could resolve the issue, 4) The costs involved, and 5) Whether you can prove your case. Small claims court may be an option for disputes under a certain dollar amount.',
        
        // Legal system basics
        'civil': 'Civil law deals with disputes between individuals or organizations, typically involving compensation for harm. Examples include contract disputes, personal injury claims, and property disputes. Criminal law involves the government prosecuting individuals for actions that harm society, such as theft or assault.',
        
        'criminal': 'Criminal law involves actions that are considered harmful to society as a whole. The government (prosecutor) brings charges against individuals, and penalties can include fines, probation, or imprisonment. Defendants have the right to an attorney, the right to remain silent, and the right to a trial by jury.',
        
        // Contracts
        'contract': 'A contract is a legally binding agreement between two or more parties. For a contract to be valid, it typically requires: 1) Offer and acceptance, 2) Consideration (something of value exchanged), 3) Legal capacity of parties, 4) Legality of purpose, and 5) Mutual assent. Written contracts are generally easier to enforce than verbal agreements.',
        
        'agreement': 'Legal agreements can be written or verbal, though written agreements are strongly recommended. Key elements include clear terms, mutual consent, and consideration. Always read contracts carefully before signing and consider having an attorney review important agreements.',
        
        // General legal advice
        'rights': 'Your legal rights depend on your specific situation and jurisdiction. Common rights include the right to due process, freedom from discrimination, privacy rights, property rights, and contractual rights. For specific questions about your rights, it\'s best to consult with a qualified attorney in your area.',
        
        'lawyer': 'You may need a lawyer if you\'re: facing criminal charges, involved in a lawsuit, dealing with complex business transactions, going through a divorce, drafting important documents, or if your legal rights have been violated. Many attorneys offer free consultations to discuss your case.',
        
        'legal': 'Legal matters can be complex and vary by jurisdiction. While I can provide general information, specific legal advice should come from a licensed attorney familiar with your local laws and circumstances. For urgent legal matters, contact a legal aid organization or attorney immediately.',
    };

    // Check for keywords and provide relevant responses
    for (const [keyword, response] of Object.entries(responses)) {
        if (message.includes(keyword)) {
            return response;
        }
    }

    // Default intelligent response
    if (message.includes('hello') || message.includes('hi') || message.includes('hey')) {
        return 'Hello! I\'m your AI Legal Assistant. I\'m here to help you understand legal concepts and answer questions about your rights. What legal question can I help you with today?';
    }

    if (message.includes('thank')) {
        return 'You\'re welcome! If you have any other legal questions, feel free to ask. Remember, for specific legal advice, it\'s always best to consult with a qualified attorney in your jurisdiction.';
    }

    if (message.includes('help')) {
        return 'I can help you with questions about: tenant rights, contracts, filing complaints, understanding the legal system, your legal rights, and general legal concepts. What would you like to know?';
    }

    // General response for unrecognized queries
    return 'I understand you\'re asking about legal matters. While I can provide general information, I\'d recommend being more specific about your question. For example, you could ask about tenant rights, contracts, filing complaints, or understanding the difference between civil and criminal law. For specific legal advice tailored to your situation, please consult with a qualified attorney in your jurisdiction.';
}

// Start server
const server = http.createServer(app);
server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error('Error closing database:', err.message);
        } else {
            console.log('Database connection closed.');
        }
        process.exit(0);
    });
});
