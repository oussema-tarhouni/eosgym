-- Workouts: exercises, programs, per-user active plan
CREATE TABLE IF NOT EXISTS exercises (
    id VARCHAR(60) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    grp VARCHAR(30) NOT NULL,
    part VARCHAR(50) NOT NULL,
    equipment VARCHAR(60) DEFAULT NULL,
    level VARCHAR(20) NOT NULL DEFAULT 'Beginner',
    how_to TEXT DEFAULT NULL,
    image_url MEDIUMTEXT DEFAULT NULL,
    video_url TEXT DEFAULT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    INDEX idx_exercises_grp (grp)
);

CREATE TABLE IF NOT EXISTS programs (
    id VARCHAR(60) PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    level VARCHAR(20) NOT NULL,
    weeks INT NOT NULL,
    icon VARCHAR(40) DEFAULT 'activity',
    tag VARCHAR(40) DEFAULT NULL,
    description TEXT DEFAULT NULL,
    days LONGTEXT NOT NULL, -- JSON: [{wd,title,focus,slots:[[exerciseId,sets,reps]]}]
    is_active TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS user_plans (
    user_id INT PRIMARY KEY,
    program_id VARCHAR(60) NOT NULL,
    start_date VARCHAR(10) NOT NULL,
    reminder LONGTEXT NOT NULL,
    checkins LONGTEXT NOT NULL,
    ticks LONGTEXT NOT NULL,
    notified LONGTEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
