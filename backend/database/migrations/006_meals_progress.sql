-- Meal suggestions, weight log, meal check-ins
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
