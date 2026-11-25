CREATE TABLE IF NOT EXISTS desktop_signins (
  challenge CHAR(64) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX desktop_signin_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
