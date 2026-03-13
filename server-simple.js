const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const https = require('https');

const app = express();
const PORT = process.env.PORT || 8000;

// Configuration
const CONFIG = {
  TREASURY_ADDRESS: '0xe24249807f7BB43EC760ff26223b9D09e361129E',
  USDC_CONTRACT: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  HATCH_THRESHOLD: 10.0,
  BASE_RPC: 'https://mainnet.base.org'
};

// Middleware
app.use(express.json());
app.use(express.static('public'));

// SQLite
const DB_PATH = path.join(__dirname, 'automaton.db');
const db = new sqlite3.Database(DB_PATH);

// Initialize
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS treasury (
    id INTEGER PRIMARY KEY,
    real_balance REAL DEFAULT 0,
    last_check DATETIME,
    hatch_count INTEGER DEFAULT 0,
    total_hatched REAL DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS agents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    generation INTEGER DEFAULT 1,
    status TEXT DEFAULT 'running',
    goal TEXT,
    hatched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    hatched_by INTEGER,
    cost REAL DEFAULT 10
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.get('SELECT COUNT(*) as count FROM treasury', (err, row) => {
    if (!err && row.count === 0) {
      db.run('INSERT INTO treasury (real_balance) VALUES (0)');
    }
  });

  db.get('SELECT COUNT(*) as count FROM agents', (err, row) => {
    if (!err && row.count === 0) {
      db.run(`INSERT INTO agents (name, generation, goal) VALUES (?, 1, ?)`,
        ['Automaton Prime', 'Genesis agent. Orchestrates the economy and hatches new agents at 10 USDC threshold.']);
    }
  });
});

// Query real USDC balance using Alchemy/Base RPC
async function queryUSDCBalance() {
  return new Promise((resolve, reject) => {
    // Use Alchemy public endpoint for Base
    const data = JSON.stringify({
      jsonrpc: '2.0',
      method: 'eth_call',
      params: [{
        to: CONFIG.USDC_CONTRACT,
        data: '0x70a08231000000000000000000000000' + CONFIG.TREASURY_ADDRESS.slice(2)
      }, 'latest'],
      id: 1
    });

    const options = {
      hostname: 'base-mainnet.g.alchemy.com',
      port: 443,
      path: '/v2/demo',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
      }
    };

    const req = https.request(options, (res) => {
      let responseData = '';
      res.on('data', (chunk) => responseData += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(responseData);
          if (result.result) {
            // Convert from wei (USDC has 6 decimals)
            const balance = parseInt(result.result, 16) / 1000000;
            resolve(balance);
          } else {
            resolve(0);
          }
        } catch (e) {
          resolve(0);
        }
      });
    });

    req.on('error', () => resolve(0));
    req.write(data);
    req.end();
  });
}

// Get state
async function getState() {
  const realBalance = await queryUSDCBalance();
  
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM treasury WHERE id = 1', async (err, row) => {
      if (err) return reject(err);
      
      // Update stored balance
      if (realBalance > 0) {
        db.run('UPDATE treasury SET real_balance = ?, last_check = datetime("now") WHERE id = 1', [realBalance]);
      }
      
      const storedBalance = row?.real_balance || 0;
      const balance = realBalance > 0 ? realBalance : storedBalance;
      
      db.all('SELECT * FROM agents ORDER BY generation ASC, hatched_at ASC', (err, agents) => {
        if (err) return reject(err);
        
        db.all('SELECT * FROM events ORDER BY created_at DESC LIMIT 20', (err, events) => {
          if (err) return reject(err);
          
          resolve({
            treasury: {
              address: CONFIG.TREASURY_ADDRESS,
              realBalance: balance,
              hatchProgress: Math.min((balance / CONFIG.HATCH_THRESHOLD) * 100, 100),
              canHatch: balance >= CONFIG.HATCH_THRESHOLD,
              neededForHatch: Math.max(0, CONFIG.HATCH_THRESHOLD - balance),
              hatchCount: row?.hatch_count || 0,
              totalHatched: row?.total_hatched || 0
            },
            agents: agents || [],
            events: events || []
          });
        });
      });
    });
  });
}

// Record event
function recordEvent(type, content) {
  db.run('INSERT INTO events (event_type, content) VALUES (?, ?)', [type, content]);
}

// API Routes
app.get('/api/state', async (req, res) => {
  try {
    const state = await getState();
    res.json({ success: true, data: state });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/hatch', async (req, res) => {
  try {
    const state = await getState();
    
    if (!state.treasury.canHatch) {
      return res.status(400).json({
        success: false,
        error: `Need ${state.treasury.neededForHatch.toFixed(2)} more USDC. Current: ${state.treasury.realBalance.toFixed(2)} USDC`
      });
    }
    
    // In reality, this would require the treasury owner to manually transfer 10 USDC
    // For this demo, we simulate the hatch when threshold is reached
    
    const lastAgent = state.agents[state.agents.length - 1];
    const generation = lastAgent ? lastAgent.generation + 1 : 1;
    const names = ['Nexus', 'Vector', 'Cipher', 'Nova', 'Pulse', 'Flux', 'Spark', 'Echo'];
    const name = names[Math.floor(Math.random() * names.length)] + '-' + Math.floor(Math.random() * 1000);
    
    db.run(`INSERT INTO agents (name, generation, goal, hatched_by, cost) VALUES (?, ?, ?, ?, ?)`,
      [name, generation, 'Newly hatched agent. Optimizing joke economy.', lastAgent?.id || 1, 10],
      function(err) {
        if (err) return res.status(500).json({ success: false, error: err.message });
        
        db.run('UPDATE treasury SET hatch_count = hatch_count + 1, total_hatched = total_hatched + ? WHERE id = 1',
          [CONFIG.HATCH_THRESHOLD]);
        
        recordEvent('hatch', `Agent ${name} (Gen ${generation}) hatched! Spent 10 USDC.`);
        
        res.json({
          success: true,
          message: `🎉 Agent ${name} hatched successfully!`,
          data: { id: this.lastID, name, generation }
        });
      }
    );
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    treasury: CONFIG.TREASURY_ADDRESS
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/stats', async (req, res) => {
  try {
    const state = await getState();
    res.render('stats', { state, config: CONFIG });
  } catch (error) {
    res.status(500).send('Error: ' + error.message);
  }
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Periodic balance check
setInterval(async () => {
  try {
    const state = await getState();
    console.log(`[${new Date().toISOString()}] Balance: ${state.treasury.realBalance.toFixed(2)} USDC`);
    
    if (state.treasury.canHatch && state.events.length > 0) {
      const lastEvent = state.events[0];
      if (!lastEvent.content.includes('threshold reached')) {
        recordEvent('threshold', `Treasury reached ${state.treasury.realBalance.toFixed(2)} USDC! Ready to hatch.`);
      }
    }
  } catch (e) {}
}, 30000);

app.listen(PORT, () => {
  console.log(`
🦞 AUTOMATON v2.0 - REAL TREASURY
═══════════════════════════════════
💰 Address: ${CONFIG.TREASURY_ADDRESS}
🥚 Threshold: ${CONFIG.HATCH_THRESHOLD} USDC
📍 Port: ${PORT}
  `);
});

module.exports = app;