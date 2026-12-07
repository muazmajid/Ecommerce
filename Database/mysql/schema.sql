-- MySQL 8.0+ schema for TRACE.PK
-- Run once:  mysql -u root -p < Database/mysql/schema.sql
-- (Table names are case-sensitive on Linux, so keep the exact casing below.)

CREATE DATABASE IF NOT EXISTS OnlineClothingBrand
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE OnlineClothingBrand;

CREATE TABLE IF NOT EXISTS Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20),
    address VARCHAR(255),
    registration_date DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Admins (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    last_login DATETIME
);

CREATE TABLE IF NOT EXISTS Categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    image_url VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS Products (
    product_id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    description VARCHAR(500),
    price DECIMAL(10,2) NOT NULL CHECK (price > 0),
    stock_quantity INT NOT NULL CHECK (stock_quantity >= 0),
    size VARCHAR(100),
    color VARCHAR(100),
    image_url VARCHAR(255),
    date_added DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT FK_Products_Categories FOREIGN KEY (category_id)
        REFERENCES Categories(category_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount >= 0),
    payment_method VARCHAR(50) DEFAULT 'Cash on Delivery',
    delivery_address VARCHAR(255) NOT NULL,
    order_status VARCHAR(20) DEFAULT 'Pending'
        CHECK (order_status IN ('Pending','Processing','Shipped','Delivered','Cancelled')),
    CONSTRAINT FK_Orders_Users FOREIGN KEY (user_id)
        REFERENCES Users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Order_Items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10,2) NOT NULL CHECK (unit_price > 0),
    CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (order_id)
        REFERENCES Orders(order_id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_Products FOREIGN KEY (product_id)
        REFERENCES Products(product_id)
);

CREATE TABLE IF NOT EXISTS Shopping_Cart (
    cart_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    date_added DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT FK_Cart_Users FOREIGN KEY (user_id)
        REFERENCES Users(user_id) ON DELETE CASCADE,
    CONSTRAINT FK_Cart_Products FOREIGN KEY (product_id)
        REFERENCES Products(product_id)
);

-- Key/value settings (announcement bar etc.)
CREATE TABLE IF NOT EXISTS Settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value VARCHAR(500) NOT NULL
);

INSERT IGNORE INTO Settings (setting_key, setting_value) VALUES
  ('announcement_text',
   'FREE SHIPPING ON ORDERS OVER RS.10,000 ★ TRACE™ ★ NEW DROP LIVE NOW ★ LIMITED STOCK ★ EASY RETURNS ★ COD AVAILABLE ★ ');
