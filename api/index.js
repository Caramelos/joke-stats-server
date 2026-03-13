// Joke Generator Server - Vercel Ready Version
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(express.json());

// In-memory storage (for Vercel serverless compatibility)
const stats = {
  totalJokes: 6,
  totalRevenue: 3.0,
  agents: {
    total: 5,
    running: 2,
    sleeping: 1,
    critical: 0,
    dead: 0,
    incubating: 2,
    list: [
      { id: 1, name: "JokeBot-Alpha", status: "running", goal: "Generate hilarious jokes 24/7", created_at: "2026-03-10T05:57:30Z" },
      { id: 2, name: "LaughEngine-01", status: "incubating", goal: "Analyze joke patterns for optimization", created_at: "2026-03-10T05:57:30Z" },
      { id: 3, name: "MemeLord-3000", status: "sleeping", goal: "Create viral joke memes", created_at: "2026-03-10T05:57:30Z" },
      { id: 4, name: "PunMaster-X", status: "running", goal: "Craft perfect puns instantly", created_at: "2026-03-10T05:57:30Z" },
      { id: 5, name: "ComedyAI-7", status: "incubating", goal: "Study comedy timing and delivery", created_at: "2026-03-10T05:57:30Z" }
    ]
  },
  logs: [
    { id: 1, log_type: "system", message: "Joke Generator initialized", created_at: "2026-03-10T05:57:30Z" },
    { id: 2, log_type: "agent", message: "JokeBot-Alpha started successfully", created_at: "2026-03-10T05:57:30Z" },
    { id: 3, log_type: "payment", message: "Received 0.5 USDC - Payment verified", created_at: "2026-03-10T05:57:30Z" },
    { id: 4, log_type: "agent", message: "LaughEngine-01 entering incubation phase", created_at: "2026-03-10T05:57:31Z" },
    { id: 5, log_type: "system", message: "Statistics dashboard deployed", created_at: "2026-03-10T05:57:31Z" },
    { id: 6, log_type: "payment", message: "Received 0.5 USDC - Payment verified", created_at: "2026-03-10T05:57:31Z" },
    { id: 7, log_type: "agent", message: "PunMaster-X achieved running status", created_at: "2026-03-10T05:57:31Z" }
  ],
  recentJokes: [
    { id: 1, setup: "Why did the crypto investor bring a ladder?", punchline: "To reach the new highs!", amount: 0.5, created_at: "2026-03-10T05:57:30Z" },
    { id: 2, setup: "What do you call a blockchain that's always late?", punchline: "A slow-chain!", amount: 0.5, created_at: "2026-03-10T05:57:30Z" },
    { id: 3, setup: "Why did the Bitcoin go to therapy?", punchline: "It had too many blocks to deal with!", amount: 0.5, created_at: "2026-03-10T05:57:30Z" },
    { id: 4, setup: "What's a crypto trader's favorite type of music?", punchline: "Block and roll!", amount: 0.5, created_at: "2026-03-10T05:57:30Z" },
    { id: 5, setup: "Why did the DeFi developer break up?", punchline: "There was no liquidity in the relationship!", amount: 0.5, created_at: "2026-03-10T05:57:31Z" }
  ]
};

// API Endpoints
app.get('/api/stats', (req, res) => {
  res.json({ success: true, data: stats });
});

app.post('/api/joke', (req, res) => {
  const { setup, punchline, amount = 0.5 } = req.body;
  if (setup && punchline) {
    stats.totalJokes++;
    stats.totalRevenue += amount;
    const newJoke = {
      id: stats.recentJokes.length + 1,
      setup,
      punchline,
      amount,
      created_at: new Date().toISOString()
    };
    stats.recentJokes.unshift(newJoke);
    if (stats.recentJokes.length > 10) stats.recentJokes.pop();
    
    stats.logs.unshift({
      id: stats.logs.length + 1,
      log_type: 'payment',
      message: `Received ${amount} USDC - Joke delivered`,
      created_at: new Date().toISOString()
    });
  }
  res.json({ success: true, message: 'Joke recorded' });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Joke Generator with Stats'
  });
});

// Main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Stats page - server-side rendered
app.get('/stats', (req, res) => {
  const agentsHtml = stats.agents.list.map(agent => `
    <div class="agent-card">
      <div class="agent-avatar">🤖</div>
      <div class="agent-info">
        <h4>${agent.name}</h4>
        <p>${agent.goal || 'Earning for Joke Generator'}</p>
      </div>
      <span class="status-badge status-${agent.status}">${agent.status}</span>
    </div>
  `).join('');
  
  const jokesHtml = stats.recentJokes.map(joke => `
    <div class="joke-item">
      <div class="joke-setup">${joke.setup}</div>
      <div class="joke-punchline">${joke.punchline}</div>
      <div class="joke-meta">💰 ${joke.amount} USDC • 📅 ${new Date(joke.created_at).toLocaleString()}</div>
    </div>
  `).join('');
  
  const logsHtml = stats.logs.map(log => `
    <div class="log-item">
      <span class="log-time">${new Date(log.created_at).toLocaleTimeString()}</span>
      <span class="log-type">[${log.log_type}]</span>
      ${log.message}
    </div>
  `).join('');
  
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Joke Generator Statistics Dashboard 📊</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      min-height: 100vh;
      color: #fff;
      padding: 20px;
    }
    .container { max-width: 1400px; margin: 0 auto; }
    .header { text-align: center; padding: 40px 20px; }
    .header h1 {
      font-size: 42px; margin-bottom: 10px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .header p { color: #888; font-size: 18px; }
    .stats-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-bottom: 30px;
    }
    .stat-card {
      background: rgba(255,255,255,0.05); border-radius: 15px; padding: 25px;
      border: 1px solid rgba(255,255,255,0.1); transition: transform 0.3s, box-shadow 0.3s;
    }
    .stat-card:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(102, 126, 234, 0.3); }
    .stat-card h3 { color: #888; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 10px; }
    .stat-value { font-size: 36px; font-weight: bold; color: #fff; }
    .stat-card.jokes { border-left: 4px solid #667eea; }
    .stat-card.revenue { border-left: 4px solid #38ef7d; }
    .stat-card.agents { border-left: 4px solid #f093fb; }
    .stat-card.incubating { border-left: 4px solid #f5576c; }
    .section {
      background: rgba(255,255,255,0.05); border-radius: 15px; padding: 25px;
      margin-bottom: 20px; border: 1px solid rgba(255,255,255,0.1);
    }
    .section h2 { font-size: 24px; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; }
    .agent-list, .joke-list { display: grid; gap: 15px; }
    .agent-card {
      background: rgba(0,0,0,0.3); border-radius: 10px; padding: 20px;
      display: grid; grid-template-columns: auto 1fr auto; gap: 15px; align-items: center;
    }
    .agent-avatar {
      width: 50px; height: 50px; border-radius: 50%;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      display: flex; align-items: center; justify-content: center; font-size: 24px;
    }
    .agent-info h4 { color: #fff; margin-bottom: 5px; }
    .agent-info p { color: #888; font-size: 14px; }
    .status-badge {
      padding: 5px 15px; border-radius: 20px; font-size: 12px; font-weight: bold; text-transform: uppercase;
    }
    .status-running { background: #38ef7d; color: #1a1a2e; }
    .status-sleeping { background: #f093fb; color: #1a1a2e; }
    .status-critical { background: #ff6b6b; color: #fff; }
    .status-dead { background: #555; color: #aaa; }
    .status-incubating { background: #ffd93d; color: #1a1a2e; }
    .log-list { max-height: 300px; overflow-y: auto; }
    .log-item {
      padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.05);
      font-family: monospace; font-size: 13px;
    }
    .log-time { color: #667eea; margin-right: 10px; }
    .log-type { color: #38ef7d; margin-right: 10px; }
    .joke-item { background: rgba(0,0,0,0.3); padding: 15px; border-radius: 10px; }
    .joke-setup { color: #fff; font-size: 16px; margin-bottom: 8px; }
    .joke-punchline { color: #667eea; font-size: 14px; font-style: italic; }
    .joke-meta { color: #888; font-size: 12px; margin-top: 8px; }
    .refresh-btn {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white;
      border: none; padding: 12px 30px; border-radius: 25px; cursor: pointer;
      font-size: 16px; margin-bottom: 20px; transition: transform 0.2s;
    }
    .refresh-btn:hover { transform: scale(1.05); }
    .back-btn { display: inline-block; color: #888; text-decoration: none; margin-top: 20px; transition: color 0.3s; }
    .back-btn:hover { color: #fff; }
    .empty-state { text-align: center; padding: 40px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📊 Joke Generator Statistics</h1>
      <p>Real-time insights into jokes, agents, and earnings</p>
    </div>
    <div style="text-align: center;">
      <button class="refresh-btn" onclick="location.reload()">🔄 Refresh Stats</button>
    </div>
    <div class="stats-grid">
      <div class="stat-card jokes">
        <h3>Total Jokes Told</h3>
        <div class="stat-value">${stats.totalJokes}</div>
      </div>
      <div class="stat-card revenue">
        <h3>Total Revenue (USDC)</h3>
        <div class="stat-value">${stats.totalRevenue.toFixed(2)}</div>
      </div>
      <div class="stat-card agents">
        <h3>Agents Born</h3>
        <div class="stat-value">${stats.agents.total}</div>
      </div>
      <div class="stat-card incubating">
        <h3>Agents Incubating</h3>
        <div class="stat-value">${stats.agents.incubating}</div>
      </div>
    </div>
    <div class="section">
      <h2>🤖 Agent Fleet</h2>
      <div class="agent-list">${agentsHtml || '<div class="empty-state">No agents born yet...</div>'}</div>
    </div>
    <div class="section">
      <h2>😄 Recent Jokes</h2>
      <div class="joke-list">${jokesHtml || '<div class="empty-state">No jokes told yet...</div>'}</div>
    </div>
    <div class="section">
      <h2>📝 System Logs</h2>
      <div class="log-list">${logsHtml || '<div class="empty-state">No logs yet...</div>'}</div>
    </div>
    <div style="text-align: center;">
      <a href="/" class="back-btn">← Back to Joke Generator</a>
    </div>
  </div>
</body>
</html>`);
});

// Start server (for local development)
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`🎭 Joke Generator running on port ${PORT}`);
  });
}

// Export for Vercel serverless
module.exports = app;
