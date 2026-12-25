PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CITIZEN' CHECK (role IN ('CITIZEN', 'ADMIN', 'STAFF')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id TEXT NOT NULL UNIQUE,
  service_name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Citizen Services',
  required_documents TEXT NOT NULL DEFAULT '[]',
  keywords TEXT NOT NULL DEFAULT '',
  average_service_time INTEGER NOT NULL CHECK (average_service_time > 0),
  popularity_level TEXT NOT NULL DEFAULT 'MEDIUM',
  average_daily_visitors INTEGER NOT NULL DEFAULT 40,
  peak_hours TEXT NOT NULL DEFAULT '10:00-13:00',
  demand_profile TEXT NOT NULL DEFAULT 'STEADY',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS counters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  counter_number TEXT NOT NULL,
  service_id TEXT NOT NULL REFERENCES services(service_id),
  staff_user_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BUSY', 'OFFLINE')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (counter_number, service_id)
);

CREATE TABLE IF NOT EXISTS queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id TEXT NOT NULL REFERENCES services(service_id),
  user_id INTEGER REFERENCES users(id),
  token_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
  position INTEGER NOT NULL,
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  called_at TEXT,
  completed_at TEXT,
  counter_id INTEGER REFERENCES counters(id),
  estimated_wait_time INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (service_id, token_number)
);

CREATE TABLE IF NOT EXISTS queue_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  queue_id INTEGER REFERENCES queue(id),
  service_id TEXT NOT NULL REFERENCES services(service_id),
  user_id INTEGER REFERENCES users(id),
  token_number TEXT NOT NULL,
  counter_id INTEGER REFERENCES counters(id),
  wait_time INTEGER NOT NULL DEFAULT 0,
  service_time INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  served_at TEXT,
  completed_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS predictions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id TEXT NOT NULL REFERENCES services(service_id),
  predicted_wait_time INTEGER NOT NULL,
  min_wait_time INTEGER NOT NULL,
  max_wait_time INTEGER NOT NULL,
  confidence REAL NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  prediction_source TEXT NOT NULL CHECK (prediction_source IN ('DEMO', 'RULE_BASED', 'ML_MODEL')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS saved_services (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_id TEXT NOT NULL REFERENCES services(service_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, service_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_queue_service_status ON queue(service_id, status);
CREATE INDEX IF NOT EXISTS idx_queue_service_user ON queue(service_id, user_id);
CREATE INDEX IF NOT EXISTS idx_queue_joined_at ON queue(joined_at);
CREATE INDEX IF NOT EXISTS idx_queue_history_service_time ON queue_history(service_id, created_at);
CREATE INDEX IF NOT EXISTS idx_predictions_service_time ON predictions(service_id, created_at);
CREATE INDEX IF NOT EXISTS idx_saved_services_user ON saved_services(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_services_category ON services(category);
