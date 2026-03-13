const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const Web3 = require('web3');

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(express.json());
app.use(express.static('public'));

// SQLite Database Setup
const DB_PATH = path.join(__dirname, 'automaton.db');
const db = new sqlite3.Database(DB_PATH);

// Blockchain Configuration
const CONFIG = {
  TREASURY_ADDRESS: '0xe24249807f7BB43EC760ff26223b9D09e361129E',
  USDC_CONTRACT: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  HATCH_THRESHOLD: 10.0,
  BASE_RPC: 'https://mainnet.base.org',
  CHAIN_ID: 8453
};

// USDC ABI
const USDC_ABI = [
  {
    "constant": true,
    "inputs": [{"name": "_owner", "type": "address"}],
    "name": "balanceOf",
    "outputs": [{"name": "balance", "type": "uint256"}],
    "type": "function"
  },
  {
    "constant": true,
    "inputs": [],
    "name": "decimals",
    "outputs": [{"name": "", "type": "uint8"}],
    "type": "function"
  }
];

// Initialize Web3
const web3 = new Web3(CONFIG.BASE_RPC);
const usdcContract = new web3.eth.Contract(USDC_ABI, CONFIG.USDC_CONTRACT);

// Initialize database tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS treasury (
    id INTEGER PRIMARY KEY,
    last_known_balance REAL DEFAULT 0,
    total_hatched_amount REAL DEFAULT 0,
    hatch_count INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS agents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    generation INTEGER DEFAULT 1,
    status TEXT DEFAULT 'incubating',
    goal TEXT,
    thoughts TEXT,
    hatched_at DATETIME,
    hatched_by INTEGER,
    cost REAL DEFAULT 10.0,
    FOREIGN KEY (hatched_by) REFERENCES agents(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT,
    amount REAL,
    description TEXT,
    tx_hash TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT,
    content TEXT,
    data TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Initialize
  db.get('SELECT COUNT(*) as count FROM treasury', (err, row) => {
    if (!err && row.count === 0) {
      db.run('INSERT INTO treasury (last_known_balance) VALUES (0)');
    }
  });

  db.get('SELECT COUNT(*) as count FROM agents', (err, row) => {
    if (!err && row.count === 0) {
      db.run(`INSERT INTO agents (name, generation, status, goal, hatched_at) 
              VALUES (?, 1, 'running', ?, datetime('now'))`,
        ['Automaton Prime', 'Genesis agent. Orchestrate the Joke Economy and hatch new agents when treasury reaches threshold.']);
    }
  });
});

// Query real USDC balance from blockchain
async function getRealTreasuryBalance() {
  try {
    const balance = await usdcContract.methods.balanceOf(CONFIG.TREASURY_ADDRESS).call();
    const decimals = await usdcContract.methods.decimals().call();
    return parseFloat(balance) / Math.pow(10, decimals);
  } catch (err) {
    console.error('Error fetching balance:', err);
    return null;
  }
}

// Get treasury state
async function getTreasuryState() {
  const realBalance = await getRealTreasuryBalance();
  
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM treasury WHERE id = 1', async (err, row) => {
      if (err) return reject(err);
      
      const state = {
        realBalance: realBalance || 0,
        lastKnownBalance: row?.last_known_balance || 0,
        totalHatched: row?.total_hatched_amount || 0,
        hatchCount: row?.hatch_count || 0,
        hatchProgress: realBalance ? Math.min((realBalance / CONFIG.HATCH_THRESHOLD) * 100, 100) : 0,
        canHatch: realBalance && realBalance >= CONFIG.HATCH_THRESHOLD,
        neededForHatch: realBalance ? Math.max(0, CONFIG.HATCH_THRESHOLD - realBalance) : CONFIG.HATCH_THRESHOLD,
        treasuryAddress: CONFIG.TREASURY_ADDRESS
      };
      
      resolve(state);
    });
  });
}

// Get all agents
function getAgents() {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM agents ORDER BY generation ASC, hatched_at ASC', (err, rows) => {
      if (err) reject(err);
      else {
        rows.forEach(agent => {
          try {
            agent.thoughts = JSON.parse(agent.thoughts || '[]');
          } catch {
            agent.thoughts = [];
          }
        });
        resolve(rows);
      }
    });
  });
}

// Get recent events
function getRecentEvents(limit = 20) {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM events ORDER BY created_at DESC LIMIT ?', [limit], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

// Record event
function recordEvent(eventType, content, data = null) {
  return new Promise((resolve, reject) => {
    db.run('INSERT INTO events (event_type, content, data) VALUES (?, ?, ?)',
      [eventType, content, data ? JSON.stringify(data) : null],
      function(err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });
}

// Simulate hatch (in real world, this would be a manual process or require private key)
async function simulateHatch() {
  const state = await getTreasuryState();
  
  if (!state.canHatch) {
    throw new Error('Insufficient funds for hatching');
  }
  
  return new Promise(async (resolve, reject) => {
    db.get('SELECT * FROM agents ORDER BY id DESC LIMIT 1', async (err, lastAgent) => {
      if (err) return reject(err);
      
      const generation = lastAgent ? lastAgent.generation + 1 : 1;
      const names = ['Nexus', 'Vector', 'Cipher', 'Nova', 'Pulse', 'Flux', 'Spark', 'Echo', 'Orbit', 'Zenith'];
      const goals = [
        'Optimize joke delivery algorithms for maximum engagement',
        'Research viral meme patterns and cultural trends',
        'Develop new payment channel strategies',
        'Analyze user behavior for personalized humor',
        'Build cross-platform integration systems',
        'Create educational content about Web3 automation',
        'Design gamification mechanics for user retention',
        'Monitor competitor agents and market trends'
      ];
      
      const name = names[Math.floor(Math.random() * names.length)] + '-' + Math.floor(Math.random() * 10000);
      const goal = goals[Math.floor(Math.random() * goals.length)];
      
      db.run(`INSERT INTO agents (name, generation, status, goal, hatched_at, hatched_by, cost) 
              VALUES (?, ?, 'running', ?, datetime('now'), ?, ?)`,
        [name, generation, goal, lastAgent?.id || 1, CONFIG.HATCH_THRESHOLD],
        async function(err) {
          if (err) return reject(err);
          
          // Update treasury (simulated)
          db.run(`UPDATE treasury SET 
                  total_hatched_amount = total_hatched_amount + ?, 
                  hatch_count = hatch_count + 1,
                  updated_at = datetime('now')
                  WHERE id = 1`, [CONFIG.HATCH_THRESHOLD]);
          
          // Record event
          await recordEvent('hatch', `New agent ${name} (Gen ${generation}) hatched!`, { agentId: this.lastID, name, generation, cost: CONFIG.HATCH_THRESHOLD });
          
          resolve({ id: this.lastID, name, generation });
        }
      );
    });
  });
}

// API Routes
app.get('/api/state', async (req, res) => {
  try {
    const [treasury, agents, events] = await Promise.all([
      getTreasuryState(),
      getAgents(),
      getRecentEvents(20)
    ]);
    
    res.json({
      success: true,
      data: {
        treasury,
        agents,
        events,
        config: CONFIG
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/refresh', async (req, res) => {
  try {
    const balance = await getRealTreasuryBalance();
    
    if (balance !== null) {
      db.run('UPDATE treasury SET last_known_balance = ?, updated_at = datetime("now") WHERE id = 1', [balance]);
      
      // Check if can hatch
      const state = await getTreasuryState();
      if (state.canHatch) {
        // Auto-hatch logic could go here, but for safety we'll just notify
        await recordEvent('threshold', `Treasury reached ${balance.toFixed(2)} USDC! Ready to hatch new agent.`, { balance });
      }
    }
    
    res.json({ success: true, balance });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/hatch', async (req, res) => {
  try {
    const state = await getTreasuryState();
    
    if (!state.canHatch) {
      return res.status(400).json({ 
        success: false, 
        error: `Need ${state.neededForHatch.toFixed(2)} more USDC to hatch. Current: ${state.realBalance.toFixed(2)} USDC` 
      });
    }
    
    const newAgent = await simulateHatch();
    
    res.json({
      success: true,
      message: `Agent ${newAgent.name} hatched successfully!`,
      data: newAgent
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Automaton Joke Economy',
    treasuryAddress: CONFIG.TREASURY_ADDRESS
  });
});

// Main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Stats page
app.get('/stats', async (req, res) => {
  try {
    const [treasury, agents, events] = await Promise.all([
      getTreasuryState(),
      getAgents(),
      getRecentEvents(30)
    ]);
    
    res.render('stats', { treasury, agents, events, config: CONFIG });
  } catch (error) {
    res.status(500).send('Error: ' + error.message);
  }
});

// Set up EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Periodic balance check
setInterval(async () => {
  try {
    const balance = await getRealTreasuryBalance();
    if (balance !== null) {
      console.log(`[${new Date().toISOString()}] Treasury balance: ${balance.toFixed(2)} USDC`);
      
      db.run('UPDATE treasury SET last_known_balance = ?, updated_at = datetime("now") WHERE id = 1', [balance]);
      
      const state = await getTreasuryState();
      if (state.canHatch && state.hatchCount === 0) {
        // First hatch threshold reached
        await recordEvent('milestone', 'First hatch threshold reached! Treasury at ' + balance.toFixed(2) + ' USDC', { balance });
      }
    }
  } catch (err) {
    console.error('Balance check failed:', err);
  }
}, 30000); // Check every 30 seconds

// Start server
app.listen(PORT, () => {
  console.log(`
🦞 AUTOMATON JOKE ECONOMY v2.0
═══════════════════════════════════

💰 Real Treasury: ${CONFIG.TREASURY_ADDRESS}
🔗 Connected to: Base Mainnet
🥚 Hatch Threshold: ${CONFIG.HATCH_THRESHOLD} USDC

📍 Port: ${PORT}
🌐 Local: http://localhost:${PORT}
📊 Dashboard: http://localhost:${PORT}/stats

The Automaton is watching real funds...
  `);
});

module.exports = app;