-- Run this against the learning_analytics_schema_mysql.sql database
-- Adds password storage and token-based auth support.

ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NOT NULL AFTER email;

CREATE TABLE auth_tokens (
    token_id    INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL,
    token       VARCHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMP NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

CREATE INDEX idx_auth_tokens_token ON auth_tokens(token);
