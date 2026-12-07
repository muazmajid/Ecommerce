-- OPTIONAL: MySQL port of Database/triggers.sql (course/demo material).
-- Run:  mysql -u root -p OnlineClothingBrand < Database/mysql/triggers.sql
--
-- NOTE: the backend already deducts stock itself when an order is placed
-- (backend/src/routes/orderRoutes.js), so the "deduct stock" trigger from the
-- original SQL Server file is intentionally NOT ported — it would double-deduct.
-- The negative-stock safety check is kept (the CHECK constraint on
-- Products.stock_quantity already enforces it too).

USE OnlineClothingBrand;

CREATE TABLE IF NOT EXISTS Order_Status_Log (
    log_id     INT AUTO_INCREMENT PRIMARY KEY,
    order_id   INT          NOT NULL,
    old_status VARCHAR(20)  NOT NULL,
    new_status VARCHAR(20)  NOT NULL,
    changed_at DATETIME     DEFAULT CURRENT_TIMESTAMP,
    changed_by VARCHAR(100) DEFAULT NULL
);

DROP TRIGGER IF EXISTS trg_LogOrderStatusChange;

DELIMITER //
CREATE TRIGGER trg_LogOrderStatusChange
AFTER UPDATE ON Orders
FOR EACH ROW
BEGIN
    IF OLD.order_status <> NEW.order_status THEN
        INSERT INTO Order_Status_Log (order_id, old_status, new_status, changed_by)
        VALUES (OLD.order_id, OLD.order_status, NEW.order_status, CURRENT_USER());
    END IF;
END//
DELIMITER ;
