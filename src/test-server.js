const express = require('express');
const { sequelize } = require('./config/database');
const logger = require('./utils/logger');

const app = express();

// Test endpoint for checking Supabase integration
app.get('/test/supabase', async (req, res) => {
  try {
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_KEY
    );

    // Test Supabase connection
    const { data, error } = await supabase
      .from('test')
      .select('*')
      .limit(1);

    res.json({
      supabase_configured: !!(process.env.SUPABASE_URL && process.env.SUPABASE_KEY),
      supabase_url: process.env.SUPABASE_URL ? 'configured' : 'missing',
      supabase_key: process.env.SUPABASE_KEY ? 'configured' : 'missing',
      connection_test: error ? 'failed' : 'success',
      error: error?.message
    });
  } catch (err) {
    res.json({
      supabase_configured: false,
      error: err.message
    });
  }
});

// Test database connection
app.get('/test/database', async (req, res) => {
  try {
    await sequelize.authenticate();
    const { User, Instrument } = require('./models');
    
    const userCount = await User.count();
    const instrumentCount = await Instrument.count();
    
    res.json({
      database_connected: true,
      database_name: process.env.DB_NAME || 'music_class',
      database_host: process.env.DB_HOST || 'localhost',
      user_count: userCount,
      instrument_count: instrumentCount
    });
  } catch (error) {
    res.json({
      database_connected: false,
      error: error.message
    });
  }
});

// Test all endpoints
app.get('/test/endpoints', async (req, res) => {
  const tests = [];
  
  // Test health endpoint
  try {
    const response = await fetch(`http://localhost:${process.env.PORT || 3000}/health`);
    tests.push({ endpoint: '/health', status: response.status, working: response.ok });
  } catch (err) {
    tests.push({ endpoint: '/health', status: 'error', working: false, error: err.message });
  }
  
  // Test API docs
  try {
    const response = await fetch(`http://localhost:${process.env.PORT || 3000}/api-docs`);
    tests.push({ endpoint: '/api-docs', status: response.status, working: response.ok });
  } catch (err) {
    tests.push({ endpoint: '/api-docs', status: 'error', working: false, error: err.message });
  }
  
  // Test instruments endpoint (no auth required)
  try {
    const response = await fetch(`http://localhost:${process.env.PORT || 3000}/api/v1/instruments`);
    tests.push({ endpoint: '/api/v1/instruments', status: response.status, working: response.ok });
  } catch (err) {
    tests.push({ endpoint: '/api/v1/instruments', status: 'error', working: false, error: err.message });
  }

  res.json({
    timestamp: new Date().toISOString(),
    tests,
    total_tests: tests.length,
    working: tests.filter(t => t.working).length
  });
});

// Test auth endpoints
app.post('/test/auth/register', async (req, res) => {
  try {
    const response = await fetch(`http://localhost:${process.env.PORT || 3000}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'password123',
        full_name: 'Test User',
        instrument: 'Guitar'
      })
    });
    
    const data = await response.json();
    res.json({
      endpoint: 'POST /api/v1/auth/register',
      status: response.status,
      working: response.status === 201,
      data: data
    });
  } catch (err) {
    res.json({
      endpoint: 'POST /api/v1/auth/register',
      status: 'error',
      working: false,
      error: err.message
    });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

const PORT = process.env.PORT || 3000;

async function startTestServer() {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established');
    
    app.listen(PORT, () => {
      logger.info(`🧪 Test server running on port ${PORT}`);
      logger.info(`📊 Test endpoints available:`);
      logger.info(`   http://localhost:${PORT}/test/database`);
      logger.info(`   http://localhost:${PORT}/test/supabase`);
      logger.info(`   http://localhost:${PORT}/test/endpoints`);
      logger.info(`   http://localhost:${PORT}/test/auth/register`);
    });
  } catch (error) {
    logger.error('Failed to start test server:', error);
    process.exit(1);
  }
}

startTestServer();