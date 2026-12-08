CREATE DATABASE IF NOT EXISTS eos;
USE eos;

-- ============ AUTH ============

CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(20) DEFAULT NULL UNIQUE,
    gender ENUM('male','female') NULL,        -- onboarding answers (mobile) / signup form (web)
    age TINYINT UNSIGNED NULL,
    height_cm SMALLINT UNSIGNED NULL,
    weight_kg DECIMAL(5,1) NULL,
    goals VARCHAR(255) NULL,                 -- comma-separated, e.g. 'Build Muscle, Lose Weight'
    experience VARCHAR(40) NULL,
    days_per_week TINYINT UNSIGNED NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar MEDIUMTEXT DEFAULT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    level VARCHAR(20) NOT NULL DEFAULT 'Initiation', -- 'Initiation' | 'Debutant' | 'Intermediaire' | 'Avancee' | 'Expert' — set only by admin
    email_verified_at DATETIME DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending_category', -- pending_category | pending_approval | approved | rejected
    preferred_category VARCHAR(50) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Email-based tokens: email verification, password reset
CREATE TABLE IF NOT EXISTS tokens (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    type VARCHAR(20) NOT NULL, -- 'email_verify' | 'password_reset'
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tokens_user_type (user_id, type),
    INDEX idx_tokens_hash (token_hash),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used_at DATETIME DEFAULT NULL,
    revoked_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_refresh_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS revoked_access_tokens (
    id INT PRIMARY KEY AUTO_INCREMENT,
    jti VARCHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_revoked_exp (expires_at)
);

-- ============ MEMBERSHIP ============

CREATE TABLE IF NOT EXISTS membership_plans (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL, -- 'Gold', 'Silver', ...
    price DECIMAL(10,2) NOT NULL,
    classes_per_month INT DEFAULT NULL, -- NULL = unlimited
    duration_months INT NOT NULL DEFAULT 1,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    category VARCHAR(20) DEFAULT NULL, -- 'Strength' | 'Pilates'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS memberships (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    plan_id INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    auto_renew TINYINT(1) NOT NULL DEFAULT 1,
    classes_used_this_month INT NOT NULL DEFAULT 0,
    started_at DATE NULL,
    renews_at DATE DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_memberships_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES membership_plans(id)
);

-- ============ CLASSES & TRAINERS ============

CREATE TABLE IF NOT EXISTS class_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL UNIQUE,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO class_categories (name, sort_order) VALUES
    ('Pilates', 1),
    ('Dance Orientale', 2),
    ('Zumba', 3),
    ('Dance Tunisienne', 4),
    ('Body Attack', 5),
    ('Body Combat', 6),
    ('Body Balance', 7),
    ('Step', 8),
    ('Lia', 9),
    ('Yoga', 10),
    ('Cardio Mix', 11),
    ('CAF', 12),
    ('Abdo', 13),
    ('Circuit Training', 14),
    ('Zumba Kids', 15),
    ('Cross Fit Kids', 16),
    ('EMOM', 17);

CREATE TABLE IF NOT EXISTS trainers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    specialty VARCHAR(255) DEFAULT NULL, -- 'Pilates & Core', 'Strength & Conditioning'
    avatar MEDIUMTEXT DEFAULT NULL,
    bio TEXT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS classes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    trainer_id INT NOT NULL,
    name VARCHAR(255) NOT NULL, -- 'Reformer Pilates', 'Strength Circuit'
    category VARCHAR(50) DEFAULT NULL, -- 'Pilates' | 'Strength' | ...
    location VARCHAR(100) DEFAULT NULL, -- 'Studio B', 'Weight Room'
    level VARCHAR(20) DEFAULT NULL, -- 'Initiation' | 'Debutant' | 'Intermediaire' | 'Avancee' | 'Expert' (mainly used for Pilates)
    starts_at DATETIME NOT NULL,
    ends_at DATETIME NOT NULL,
    capacity INT NOT NULL DEFAULT 20,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_classes_trainer (trainer_id),
    INDEX idx_classes_start (starts_at),
    INDEX idx_classes_category (category),
    FOREIGN KEY (trainer_id) REFERENCES trainers(id)
);

CREATE TABLE IF NOT EXISTS bookings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    class_id INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'booked', -- 'booked' | 'cancelled' | 'attended' | 'no_show'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_booking (user_id, class_id),
    INDEX idx_bookings_class (class_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- ============ PROGRESS ============

CREATE TABLE IF NOT EXISTS workouts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    class_id INT DEFAULT NULL, -- NULL if logged manually, not tied to a booked class
    type VARCHAR(100) DEFAULT NULL,
    duration_minutes INT DEFAULT NULL,
    calories_burned INT DEFAULT NULL,
    performed_at DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_workouts_user_date (user_id, performed_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL
);

-- ============ DIET ============

CREATE TABLE IF NOT EXISTS diet_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    meal_type VARCHAR(20) NOT NULL, -- 'breakfast' | 'lunch' | 'dinner' | 'snack'
    description VARCHAR(255) DEFAULT NULL,
    calories INT DEFAULT NULL,
    logged_at DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_diet_user_date (user_id, logged_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============ STORE ============

CREATE TABLE IF NOT EXISTS products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) DEFAULT NULL,
    description TEXT DEFAULT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    image_url MEDIUMTEXT DEFAULT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_products_category (category)
);

CREATE TABLE IF NOT EXISTS orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | paid | fulfilled | cancelled
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_orders_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    INDEX idx_order_items_order (order_id),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- ============ NOTIFICATIONS ============

CREATE TABLE IF NOT EXISTS notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notifications_user (user_id, is_read),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS posters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(120) NOT NULL,
  location VARCHAR(150),
  text TEXT NOT NULL,
  image_url MEDIUMTEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
 
CREATE TABLE IF NOT EXISTS announcements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  image_url VARCHAR(500),
  link VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
-- ============ WORKOUTS (see migrations/003 + 004 seed) ============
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

-- ============ USER DIET (migrations/005) ============
CREATE TABLE IF NOT EXISTS user_diet (
    user_id INT PRIMARY KEY,
    goal VARCHAR(10) NOT NULL DEFAULT 'maintain', -- cut | maintain | bulk
    activity DECIMAL(4,3) NOT NULL DEFAULT 1.550,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============ MEALS + PROGRESS (migrations/006: tables + food seed) ============
CREATE TABLE IF NOT EXISTS foods (
    id VARCHAR(60) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(30) DEFAULT NULL,
    kcal DECIMAL(6,1) NOT NULL,      -- per 100 g
    protein DECIMAL(5,1) NOT NULL,
    carbs DECIMAL(5,1) NOT NULL,
    fat DECIMAL(5,1) NOT NULL,
    unit_name VARCHAR(20) DEFAULT NULL, -- e.g. egg, slice, scoop
    unit_g DECIMAL(6,1) DEFAULT NULL,   -- grams per unit
    is_active TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS weight_logs (
    user_id INT NOT NULL,
    day DATE NOT NULL,
    weight_kg DECIMAL(5,1) NOT NULL,
    PRIMARY KEY (user_id, day),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS meal_checks (
    user_id INT NOT NULL,
    day DATE NOT NULL,
    meal VARCHAR(20) NOT NULL, -- breakfast | lunch | snack | dinner
    kcal INT NOT NULL,
    protein INT NOT NULL,
    carbs INT NOT NULL,
    fat INT NOT NULL,
    PRIMARY KEY (user_id, day, meal),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('oats','Oats (dry)','Carbs',389,16.9,66.3,6.9,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('banana','Banana','Fruit',89,1.1,22.8,0.3,'banana',120) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('apple','Apple','Fruit',52,0.3,14,0.2,'apple',180) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('milk-skim','Skimmed milk','Dairy',34,3.4,5,0.1,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('whey','Whey protein powder','Protein',400,80,8,6,'scoop',30) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('egg','Whole egg','Protein',143,12.6,0.7,9.5,'egg',50) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('bread','Whole-wheat bread','Carbs',247,13,41,3.4,'slice',30) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('peanut-butter','Peanut butter','Fat',588,25,20,50,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('almonds','Almonds','Fat',579,21,22,50,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('greek-yogurt','Greek yogurt 0%','Dairy',59,10,3.6,0.4,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('cottage-cheese','Cottage cheese','Dairy',98,11,3.4,4.3,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('honey','Honey','Carbs',304,0.3,82,0,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('chicken','Chicken breast (cooked)','Protein',165,31,0,3.6,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('beef','Lean beef (cooked)','Protein',217,26,0,12,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('salmon','Salmon (cooked)','Protein',206,22,0,12,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('tuna','Tuna in water (canned)','Protein',116,26,0,0.8,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('rice','White rice (cooked)','Carbs',130,2.7,28,0.3,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('pasta','Pasta (cooked)','Carbs',158,5.8,31,0.9,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('potato','Potato (boiled)','Carbs',87,1.9,20,0.1,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('sweet-potato','Sweet potato (baked)','Carbs',90,2,21,0.1,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('quinoa','Quinoa (cooked)','Carbs',120,4.4,21,1.9,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('lentils','Lentils (cooked)','Carbs',116,9,20,0.4,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('olive-oil','Olive oil','Fat',884,0,0,100,'tbsp',14) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('avocado','Avocado','Fat',160,2,9,15,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('broccoli','Broccoli (steamed)','Veg',34,2.8,7,0.4,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO foods (id,name,category,kcal,protein,carbs,fat,unit_name,unit_g) VALUES ('salad','Mixed salad / vegetables','Veg',20,1.5,3.5,0.2,NULL,NULL) ON DUPLICATE KEY UPDATE name=VALUES(name);
