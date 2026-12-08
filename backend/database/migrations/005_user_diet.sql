-- Per-user diet settings (goal + activity). Body data comes from the registration fields on users.
CREATE TABLE IF NOT EXISTS user_diet (
    user_id INT PRIMARY KEY,
    goal VARCHAR(10) NOT NULL DEFAULT 'maintain', -- cut | maintain | bulk
    activity DECIMAL(4,3) NOT NULL DEFAULT 1.550,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
