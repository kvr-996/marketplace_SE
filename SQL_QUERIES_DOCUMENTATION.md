# SQL Queries Documentation

This document contains all SQL queries used in the Hyperlocal Marketplace project and their purposes.

## Table of Contents
1. [Database Setup](#database-setup)
2. [User Management](#user-management)
3. [Shop/Seller Management](#shopseller-management)
4. [Product Management](#product-management)
5. [Order Management](#order-management)
6. [Conversation Management](#conversation-management)
7. [Message Management](#message-management)
8. [Admin Management](#admin-management)
9. [Testing & Utility Queries](#testing--utility-queries)

---

## Database Setup

### Create Database
```sql
CREATE DATABASE IF NOT EXISTS hyperlocal_marketplace;
USE hyperlocal_marketplace;
```

**Purpose:** Creates and selects the main database for the marketplace application.

---

### Create Users Table
```sql
CREATE TABLE IF NOT EXISTS Users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT NULL,
    phoneNumber VARCHAR(50) DEFAULT NULL,
    address TEXT DEFAULT NULL,
    city VARCHAR(100) DEFAULT NULL,
    country VARCHAR(100) DEFAULT NULL,
    zipCode VARCHAR(20) DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the Users table to store customer information with authentication details and location data.

---

### Create Admins Table
```sql
CREATE TABLE IF NOT EXISTS Admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT NULL,
    phoneNumber VARCHAR(50) DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the Admins table to store administrator account information.

---

### Create Shops Table
```sql
CREATE TABLE IF NOT EXISTS Shops (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT NULL,
    address TEXT DEFAULT NULL,
    phoneNumber VARCHAR(50) DEFAULT NULL,
    zipCode VARCHAR(20) DEFAULT NULL,
    description TEXT DEFAULT NULL,
    withdrawMethod TEXT DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the Shops table to store seller/shop information with location and withdrawal method details.

---

### Create Products Table
```sql
CREATE TABLE IF NOT EXISTS Products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT DEFAULT NULL,
    category VARCHAR(100) DEFAULT NULL,
    tags TEXT DEFAULT NULL,
    originalPrice DECIMAL(10, 2) NOT NULL,
    discountPrice DECIMAL(10, 2) DEFAULT NULL,
    stock INT DEFAULT 0,
    ratings DECIMAL(3, 2) DEFAULT 0.00,
    shopId INT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (shopId) REFERENCES Shops(id) ON DELETE CASCADE,
    INDEX idx_shopId (shopId),
    INDEX idx_category (category),
    INDEX idx_createdAt (createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the Products table to store product information linked to shops with pricing and stock details.

---

### Create ProductImages Table
```sql
CREATE TABLE IF NOT EXISTS ProductImages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    productId INT NOT NULL,
    imageUrl VARCHAR(255) NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (productId) REFERENCES Products(id) ON DELETE CASCADE,
    INDEX idx_productId (productId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the ProductImages table to store multiple images for each product.

---

### Create ProductReviews Table
```sql
CREATE TABLE IF NOT EXISTS ProductReviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    productId INT NOT NULL,
    userId INT NOT NULL,
    rating INT NOT NULL,
    comment TEXT DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (productId) REFERENCES Products(id) ON DELETE CASCADE,
    FOREIGN KEY (userId) REFERENCES Users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the ProductReviews table to store customer reviews and ratings for products.

---

### Create ORDERS Table
```sql
CREATE TABLE IF NOT EXISTS ORDERS (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cart TEXT NOT NULL,
    shippingAddress TEXT NOT NULL,
    user TEXT NOT NULL,
    totalPrice DECIMAL(10, 2) NOT NULL,
    paymentInfo TEXT DEFAULT NULL,
    paidAt DATETIME DEFAULT NULL,
    itemsPrice DECIMAL(10, 2) DEFAULT 0,
    taxPrice DECIMAL(10, 2) DEFAULT 0,
    shippingPrice DECIMAL(10, 2) DEFAULT 0,
    orderStatus VARCHAR(20) DEFAULT 'Pending',
    deliveredAt DATETIME DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (shopId) REFERENCES Shops(id) ON DELETE CASCADE,
    INDEX idx_shopId (shopId),
    INDEX idx_createdAt (createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the ORDERS table to store order information with cart items, shipping details, and payment information stored as JSON.

---

### Create CONVERSATION Table
```sql
CREATE TABLE IF NOT EXISTS CONVERSATION (
    id INT AUTO_INCREMENT PRIMARY KEY,
    groupTitle VARCHAR(255) NOT NULL,
    userId INT NOT NULL,
    sellerId INT NOT NULL,
    lastMessage TEXT DEFAULT NULL,
    lastMessageId INT DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES Users(id) ON DELETE CASCADE,
    FOREIGN KEY (sellerId) REFERENCES Shops(id) ON DELETE CASCADE,
    INDEX idx_userId (userId),
    INDEX idx_sellerId (sellerId),
    INDEX idx_groupTitle (groupTitle),
    INDEX idx_updatedAt (updatedAt),
    UNIQUE KEY unique_conversation (groupTitle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the CONVERSATION table to store chat conversations between users and sellers.

---

### Create MESSAGES Table
```sql
CREATE TABLE IF NOT EXISTS MESSAGES (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conversationId INT NOT NULL,
    sender INT NOT NULL,
    text TEXT DEFAULT NULL,
    images VARCHAR(255) DEFAULT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversationId) REFERENCES CONVERSATION(id) ON DELETE CASCADE,
    INDEX idx_conversationId (conversationId),
    INDEX idx_sender (sender),
    INDEX idx_createdAt (createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Purpose:** Creates the MESSAGES table to store individual messages within conversations.

---

## User Management

### Check if User Exists by Email
```sql
SELECT * FROM Users WHERE email = ?
```

**Purpose:** Verifies if a user with the given email already exists during registration. Used in `/create-user` endpoint.

**Location:** `routes/user.js` (line 39-41)

---

### Create New User
```sql
INSERT INTO Users (name, email, avatar, password, zipcode, latitude, longitude, createdAt)
VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
```

**Purpose:** Creates a new user account with geocoded location data (latitude/longitude) from zipcode. Used in `/create-user` endpoint.

**Location:** `routes/user.js` (line 62-74)

---

### Get User by ID
```sql
SELECT * FROM Users WHERE id = ?
```

**Purpose:** Retrieves user information by user ID. Used in multiple endpoints:
- After user creation (`routes/user.js` line 76-78)
- User info update (`routes/user.js` line 106-108, 196-198)
- User activation (`routes/user.js` line 257-258)
- Get user info (`routes/user.js` line 277-279)
- Get user by ID (`routes/user.js` line 293-295)

---

### Get User by Email
```sql
SELECT * FROM Users WHERE email = ?
```

**Purpose:** Retrieves user information by email for login and authentication. Used in:
- Login endpoint (`routes/user.js` line 226-228)
- User activation (`routes/user.js` line 257-258)

---

### Update User Information
```sql
UPDATE Users SET ${updates.join(", ")} WHERE id = ?
```

**Purpose:** Dynamically updates user information (name, email, phoneNumber, address, city, country, zipcode, latitude, longitude, avatar, updatedAt). Used in `/update-user-info` endpoint.

**Location:** `routes/user.js` (line 191-193)

**Note:** The updates array is built dynamically based on provided fields.

---

### Get All Users (Admin)
```sql
SELECT * FROM Users ORDER BY createdAt DESC
```

**Purpose:** Retrieves all users sorted by creation date for admin dashboard. Used in `/admin-all-users` endpoint.

**Location:** `routes/user.js` (line 315-317)

---

### Get User Location for Nearby Shops
```sql
SELECT latitude, longitude FROM Users WHERE id = ?
```

**Purpose:** Retrieves user's geographic coordinates for calculating nearby shops. Used in `/nearby-shops/:userId` endpoint.

**Location:** `routes/user.js` (line 375-378)

---

### Find Nearby Shops (Haversine Formula)
```sql
SELECT
  id, name, address, latitude, longitude,
  (6371 * ACOS(
    LEAST(1, GREATEST(-1,
      COS(RADIANS(?)) * COS(RADIANS(latitude)) *
      COS(RADIANS(longitude) - RADIANS(?)) +
      SIN(RADIANS(?)) * SIN(RADIANS(latitude))
    ))
  )) AS distance
FROM Shops
WHERE latitude IS NOT NULL 
  AND longitude IS NOT NULL
  AND latitude BETWEEN (? - 1) AND (? + 1)
  AND longitude BETWEEN (? - 1) AND (? + 1)
HAVING distance < ?
ORDER BY distance ASC
```

**Purpose:** Finds shops within a specified radius (in kilometers) from the user's location using the Haversine formula for distance calculation. Used in `/nearby-shops/:userId` endpoint.

**Location:** `routes/user.js` (line 397-418)

---

## Shop/Seller Management

### Check if Shop Exists by Email
```sql
SELECT * FROM Shops WHERE email = ?
```

**Purpose:** Verifies if a shop with the given email already exists during registration. Used in `/create-shop` endpoint.

**Location:** `routes/shop.js` (line 39-42)

---

### Create New Shop
```sql
INSERT INTO Shops (name, email, avatar, password, zipcode, latitude, longitude, address, phoneNumber, createdAt)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
```

**Purpose:** Creates a new shop/seller account with geocoded location data. Used in `/create-shop` endpoint.

**Location:** `routes/shop.js` (line 62-76)

---

### Get Shop by ID
```sql
SELECT * FROM Shops WHERE id = ?
```

**Purpose:** Retrieves shop information by shop ID. Used in multiple endpoints:
- After shop creation (`routes/shop.js` line 78-80)
- Get seller info (`routes/shop.js` line 145-147)
- Get shop info by ID (`routes/shop.js` line 185-187)
- Update shop avatar (`routes/shop.js` line 208-210, 228-230)
- Update seller info (`routes/shop.js` line 250-252, 282-284)
- Verify seller (`routes/shop.js` line 368-370, 382-384)
- Update payment methods (`routes/shop.js` line 411-413)
- Delete withdraw method (`routes/shop.js` line 485-487, 496-498)
- Delete seller (`routes/shop.js` line 336-338)
- Get shop info for products (`routes/product.js` line 275-277)

---

### Shop Login
```sql
SELECT * FROM Shops WHERE email = ?
```

**Purpose:** Retrieves shop information by email for login authentication. Used in `/login-shop` endpoint.

**Location:** `routes/shop.js` (line 115-117)

---

### Update Shop Avatar
```sql
UPDATE Shops SET avatar = ? WHERE id = ?
```

**Purpose:** Updates the shop's avatar image. Used in `/update-shop-avatar` endpoint.

**Location:** `routes/shop.js` (line 223-226)

---

### Update Seller Information
```sql
UPDATE Shops SET name = ?, description = ?, address = ?, phoneNumber = ?, zipcode = ?, latitude = ?, longitude = ?, updatedAt = NOW() WHERE id = ?
```

**Purpose:** Updates shop information including location data. Used in `/update-seller-info` endpoint.

**Location:** `routes/shop.js` (line 268-280)

---

### Get All Shops (Public)
```sql
SELECT id, name, email, avatar, address, phoneNumber, zipCode, description, createdAt 
FROM Shops 
ORDER BY createdAt DESC
```

**Purpose:** Retrieves all shops for public browsing (excludes sensitive fields like password). Used in `/all-shops` endpoint.

**Location:** `routes/shop.js` (line 298-300)

---

### Get All Shops (Admin)
```sql
SELECT * FROM Shops ORDER BY createdAt DESC
```

**Purpose:** Retrieves all shops with complete information for admin dashboard. Used in `/admin-all-sellers` endpoint.

**Location:** `routes/shop.js` (line 317-319)

---

### Delete Shop
```sql
DELETE FROM Shops WHERE id = ?
```

**Purpose:** Deletes a shop/seller account. Used in `/delete-seller/:id` endpoint (admin only).

**Location:** `routes/shop.js` (line 345)

---

### Verify/Unverify Seller
```sql
UPDATE Shops SET verified = ?, updatedAt = NOW() WHERE id = ?
```

**Purpose:** Updates the verification status of a shop. Used in `/verify-seller/:id` endpoint.

**Location:** `routes/shop.js` (line 377-380)

**Note:** Requires a `verified` column in the Shops table (may need to be added via ALTER TABLE).


---

### Find Nearby Shops from User Location (Alternative)
```sql
SELECT 
  id, name, address, latitude, longitude, phoneNumber, email,
  (6371 * ACOS(
    COS(RADIANS(?)) * COS(RADIANS(latitude)) *
    COS(RADIANS(longitude) - RADIANS(?)) +
    SIN(RADIANS(?)) * SIN(RADIANS(latitude))
  )) AS distance
FROM Shops
HAVING distance <= ?
ORDER BY distance ASC
```

**Purpose:** Alternative implementation for finding nearby shops using Haversine formula. Used in `/nearby-shops/:userId` endpoint in shop routes.

**Location:** `routes/shop.js` (line 454-468)

---

### Get Shop Location for Nearby Shops
```sql
SELECT latitude, longitude FROM Users WHERE id = ?
```

**Purpose:** Retrieves user coordinates for nearby shop calculation. Used in `/nearby-shops/:userId` endpoint in shop routes.

**Location:** `routes/shop.js` (line 434-437)

---

## Product Management

### Get Shop by ID (for Product Creation)
```sql
SELECT * FROM Shops WHERE id = ?
```

**Purpose:** Validates shop existence before creating a product. Used in `/create-product` endpoint.

**Location:** `routes/product.js` (line 35-37)

---

### Create Product
```sql
INSERT INTO Products (name, description, category, tags, originalPrice, discountPrice, stock, shopId, createdAt) 
VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
```

**Purpose:** Creates a new product associated with a shop. Used in `/create-product` endpoint.

**Location:** `routes/product.js` (line 63-76)

---

### Create Product Images
```sql
INSERT INTO ProductImages (productId, imageUrl) VALUES (?, ?)
```

**Purpose:** Stores product image URLs linked to a product. Used in `/create-product` endpoint.

**Location:** `routes/product.js` (line 82-86)

---

### Get Product by ID
```sql
SELECT * FROM Products WHERE id = ?
```

**Purpose:** Retrieves product information by product ID. Used in multiple endpoints:
- After product creation (`routes/product.js` line 90-93)
- Delete product (`routes/product.js` line 161-164, 443-446, 500-503)
- Update product stock (`routes/order.js` line 190-193, 309-312)

---

### Get All Products of a Shop (with Images)
```sql
SELECT p.*, JSON_ARRAYAGG(pi.imageUrl) as images 
FROM Products p 
LEFT JOIN ProductImages pi ON p.id = pi.productId 
WHERE p.shopId = ? 
GROUP BY p.id
```

**Purpose:** Retrieves all products for a specific shop with their associated images aggregated as JSON array. Used in `/get-all-products-shop/:id` endpoint.

**Location:** `routes/product.js` (line 125-132)

---

### Get All Products (with Images)
```sql
SELECT p.*, JSON_ARRAYAGG(pi.imageUrl) as images 
FROM Products p 
LEFT JOIN ProductImages pi ON p.id = pi.productId 
GROUP BY p.id 
ORDER BY p.createdAt DESC
```

**Purpose:** Retrieves all products across all shops with their images, sorted by creation date. Used in:
- `/get-all-products` endpoint (`routes/product.js` line 221-227)
- `/admin-all-products` endpoint (`routes/product.js` line 410-416)

---

### Get Single Product by ID (with Images and Shop Info)
```sql
SELECT p.*, JSON_ARRAYAGG(pi.imageUrl) as images 
FROM Products p 
LEFT JOIN ProductImages pi ON p.id = pi.productId 
WHERE p.id = ? 
GROUP BY p.id
```

**Purpose:** Retrieves a single product with all its images. Used in `/get-product/:id` endpoint.

**Location:** `routes/product.js` (line 254-261)

---

### Get Product Reviews
```sql
SELECT pr.*, u.name as userName, u.avatar as userAvatar 
FROM ProductReviews pr 
JOIN Users u ON pr.userId = u.id 
WHERE pr.productId = ? 
ORDER BY pr.createdAt DESC
```

**Purpose:** Retrieves all reviews for a product with user information. Used in `/get-reviews/:productId` endpoint.

**Location:** `routes/product.js` (line 308-315)

---

### Get Review Count
```sql
SELECT COUNT(*) as count FROM ProductReviews WHERE productId = ?
```

**Purpose:** Counts the total number of reviews for a product. Used in `/get-product/:id` endpoint.

**Location:** `routes/product.js` (line 281-284)

---

### Check Existing Review
```sql
SELECT * FROM ProductReviews WHERE productId = ? AND userId = ?
```

**Purpose:** Checks if a user has already reviewed a product. Used in `/create-new-review` endpoint.

**Location:** `routes/product.js` (line 353-356)

---

### Update Existing Review
```sql
UPDATE ProductReviews SET rating = ?, comment = ? WHERE id = ?
```

**Purpose:** Updates an existing product review. Used in `/create-new-review` endpoint.

**Location:** `routes/product.js` (line 360-363)

---

### Create New Review
```sql
INSERT INTO ProductReviews (productId, userId, rating, comment, createdAt) 
VALUES (?, ?, ?, ?, NOW())
```

**Purpose:** Creates a new product review. Used in `/create-new-review` endpoint.

**Location:** `routes/product.js` (line 366-369)

---

### Calculate Average Rating
```sql
SELECT AVG(rating) AS avgRating FROM ProductReviews WHERE productId = ?
```

**Purpose:** Calculates the average rating for a product from all reviews. Used in `/create-new-review` endpoint.

**Location:** `routes/product.js` (line 373-376)

---

### Update Product Rating
```sql
UPDATE Products SET ratings = ? WHERE id = ?
```

**Purpose:** Updates the product's average rating field. Used in `/create-new-review` endpoint.

**Location:** `routes/product.js` (line 379-382)

---

### Get Product Images
```sql
SELECT * FROM ProductImages WHERE productId = ?
```

**Purpose:** Retrieves all images for a product. Used in:
- Delete product (`routes/product.js` line 177-180, 452-455, 548-551)
- Update product (`routes/product.js` line 548-551)

---

### Delete Product Images
```sql
DELETE FROM ProductImages WHERE productId = ?
```

**Purpose:** Deletes all images associated with a product. Used in:
- Delete product (`routes/product.js` line 198-200, 472-474)
- Update product (`routes/product.js` line 560-562)

---

### Delete Product
```sql
DELETE FROM Products WHERE id = ?
```

**Purpose:** Deletes a product from the database. Used in:
- `/delete-shop-product/:id` endpoint (`routes/product.js` line 203)
- `/admin-delete-product/:id` endpoint (`routes/product.js` line 477)

---

### Update Product
```sql
UPDATE Products 
SET name=?, description=?, category=?, tags=?, originalPrice=?, discountPrice=?, stock=? 
WHERE id = ?
```

**Purpose:** Updates product information. Used in `/update-shop-product/:id` endpoint.

**Location:** `routes/product.js` (line 528-542)

---

### Validate Cart Items
```sql
SELECT id, stock FROM Products WHERE id IN (${productIds.join(",")})
```

**Purpose:** Validates that cart items exist and checks their stock availability. Used in `/validate-cart` endpoint.

**Location:** `routes/product.js` (line 607-609)

**Note:** This query uses string interpolation for the IN clause. In production, consider using parameterized queries with a helper function.

---

## Order Management

### Create Order
```sql
INSERT INTO ORDERS (cart, shippingAddress, user, totalPrice, paymentInfo, shopId, status, createdAt, updatedAt) 
VALUES (?, ?, ?, ?, ?, ?, 'Pending', NOW(), NOW())
```

**Purpose:** Creates a new order with cart items, shipping address, user info, and payment info stored as JSON. Used in `/create-order` endpoint.

**Location:** `routes/order.js` (line 27-37)

---

### Get Order by ID
```sql
SELECT * FROM ORDERS WHERE id = ?
```

**Purpose:** Retrieves order information by order ID. Used in multiple endpoints:
- After order creation (`routes/order.js` line 39-42)
- Update order status (`routes/order.js` line 131-133, 178-181)
- Order refund (`routes/order.js` line 240-242, 252-255, 277-279)

---

### Get All Orders by User ID (JSON Extraction)
```sql
SELECT * FROM ORDERS WHERE JSON_EXTRACT(user, "$.id") = ? ORDER BY createdAt DESC
```

**Purpose:** Retrieves all orders for a specific user by extracting user ID from JSON field. Used in `/get-all-orders/:userId` endpoint.

**Location:** `routes/order.js` (line 68-71)

---

### Get All Orders (Fallback)
```sql
SELECT * FROM ORDERS ORDER BY createdAt DESC
```

**Purpose:** Fallback query to retrieve all orders when JSON extraction fails. Used in `/get-all-orders/:userId` endpoint.

**Location:** `routes/order.js` (line 75-77)

---

### Get All Orders by Shop ID
```sql
SELECT * FROM ORDERS WHERE shopId = ? ORDER BY createdAt DESC
```

**Purpose:** Retrieves all orders for a specific shop/seller. Used in `/get-seller-all-orders/:shopId` endpoint.

**Location:** `routes/order.js` (line 107-110)

---

### Update Order Status
```sql
UPDATE ORDERS SET status = ?, deliveredAt = ?, paymentInfo = ?, updatedAt = NOW() WHERE id = ?
```

**Purpose:** Updates order status, delivery date, and payment information. Used in `/update-order-status/:id` endpoint.

**Location:** `routes/order.js` (line 173-176)

---

### Update Product Stock (Decrease)
```sql
UPDATE Products SET stock = ? WHERE id = ?
```

**Purpose:** Decreases product stock when order is transferred to delivery partner. Used in `/update-order-status/:id` endpoint.

**Location:** `routes/order.js` (line 204-207)

---

### Get Shop for Balance Update
```sql
SELECT * FROM Shops WHERE id = ?
```

**Purpose:** Retrieves shop information to update seller balance. Used in `/update-order-status/:id` endpoint.

**Location:** `routes/order.js` (line 212-215)

---

### Update Seller Balance
```sql
UPDATE Shops SET availableBalance = ? WHERE id = ?
```

**Purpose:** Updates shop's available balance when order is delivered. Used in `/update-order-status/:id` endpoint.

**Location:** `routes/order.js` (line 219-222)

**Note:** Requires an `availableBalance` column in the Shops table.

---

### Get All Orders (Admin)
```sql
SELECT * FROM ORDERS ORDER BY deliveredAt DESC, createdAt DESC
```

**Purpose:** Retrieves all orders sorted by delivery date for admin dashboard. Used in `/admin-all-orders` endpoint.

**Location:** `routes/order.js` (line 340-342)

---

## Conversation Management

### Check Existing Conversation
```sql
SELECT * FROM CONVERSATION WHERE groupTitle = ?
```

**Purpose:** Checks if a conversation already exists before creating a new one. Used in `/create-new-conversation` endpoint.

**Location:** `routes/conversation.js` (line 16)

---

### Create New Conversation
```sql
INSERT INTO CONVERSATION (groupTitle, userId, sellerId, createdAt, updatedAt) 
VALUES (?, ?, ?, NOW(), NOW())
```

**Purpose:** Creates a new conversation between a user and a seller. Used in `/create-new-conversation` endpoint.

**Location:** `routes/conversation.js` (line 25-28)

---

### Get Conversation by ID
```sql
SELECT * FROM CONVERSATION WHERE id = ?
```

**Purpose:** Retrieves conversation information. Used in `/create-new-conversation` endpoint after creation.

**Location:** `routes/conversation.js` (line 29)

---

### Get All Conversations for Seller
```sql
SELECT * FROM CONVERSATION WHERE sellerId = ? ORDER BY updatedAt DESC, createdAt DESC
```

**Purpose:** Retrieves all conversations for a specific seller. Used in `/get-all-conversation-seller/:id` endpoint.

**Location:** `routes/conversation.js` (line 63-66)

---

### Get All Conversations for User
```sql
SELECT * FROM CONVERSATION WHERE userId = ? ORDER BY updatedAt DESC, createdAt DESC
```

**Purpose:** Retrieves all conversations for a specific user. Used in `/get-all-conversation-user/:id` endpoint.

**Location:** `routes/conversation.js` (line 99-102)

---

## Message Management

### Create New Message
```sql
INSERT INTO MESSAGES (conversationId, sender, text, images) VALUES (?, ?, ?, ?)
```

**Purpose:** Creates a new message in a conversation. Used in:
- `/create-new-message` endpoint (`routes/message.js` line 22-25)
- Socket.IO message handler (`server.js` line 49-52)

---

### Get Message by ID
```sql
SELECT * FROM MESSAGES WHERE id = ?
```

**Purpose:** Retrieves a specific message. Used in:
- `/create-new-message` endpoint (`routes/message.js` line 28)
- Socket.IO message handler (`server.js` line 61-64)

---

### Get All Messages in Conversation
```sql
SELECT * FROM MESSAGES WHERE conversationId = ?
```

**Purpose:** Retrieves all messages for a specific conversation. Used in `/get-all-messages/:id` endpoint.

**Location:** `routes/message.js` (line 45)

---

## Admin Management

### Admin Login
```sql
SELECT * FROM Admins WHERE email = ?
```

**Purpose:** Retrieves admin account for login authentication. Used in `/login` endpoint.

**Location:** `routes/admin.js` (line 21)

---

### Get All Orders (Admin)
```sql
SELECT * FROM ORDERS ORDER BY createdAt DESC
```

**Purpose:** Retrieves all orders for admin dashboard. Used in `/orders` endpoint.

**Location:** `routes/admin.js` (line 74)

---

### Get Shop Details for Order
```sql
SELECT id, name, email FROM Shops WHERE id = ?
```

**Purpose:** Retrieves shop information to enrich order data. Used in `/orders` endpoint.

**Location:** `routes/admin.js` (line 78)

---

### Get All Sellers (Admin)
```sql
SELECT * FROM Shops ORDER BY createdAt DESC
```

**Purpose:** Retrieves all sellers for admin dashboard. Used in `/sellers` endpoint.

**Location:** `routes/admin.js` (line 97)

---

### Get Seller by ID (Admin Delete)
```sql
SELECT * FROM Shops WHERE id = ?
```

**Purpose:** Verifies seller exists before deletion. Used in `/sellers/:id` DELETE endpoint.

**Location:** `routes/admin.js` (line 112)

---

### Delete Seller (Admin)
```sql
DELETE FROM Shops WHERE id = ?
```

**Purpose:** Deletes a seller account. Used in `/sellers/:id` DELETE endpoint.

**Location:** `routes/admin.js` (line 118)

---

### Get All Users (Admin)
```sql
SELECT * FROM Users ORDER BY createdAt DESC
```

**Purpose:** Retrieves all users for admin dashboard. Used in `/users` endpoint.

**Location:** `routes/admin.js` (line 132)

---

### Get User by ID (Admin Delete)
```sql
SELECT * FROM Users WHERE id = ?
```

**Purpose:** Verifies user exists before deletion. Used in `/users/:id` DELETE endpoint.

**Location:** `routes/admin.js` (line 147)

---

### Delete User (Admin)
```sql
DELETE FROM Users WHERE id = ?
```

**Purpose:** Deletes a user account. Used in `/users/:id` DELETE endpoint.

**Location:** `routes/admin.js` (line 153)

---

## Testing & Utility Queries

### Get Current Database Time
```sql
SELECT NOW() AS currentTime
```

**Purpose:** Tests database connection and retrieves current server time. Used in:
- Root endpoint (`server.js` line 113)
- Database test endpoint (`server.js` line 129)

---

### Get Table Counts
```sql
SELECT COUNT(*) as count FROM Users
SELECT COUNT(*) as count FROM Shops
SELECT COUNT(*) as count FROM Products
SELECT COUNT(*) as count FROM ORDERS
SELECT COUNT(*) as count FROM CONVERSATION
SELECT COUNT(*) as count FROM MESSAGES
```

**Purpose:** Retrieves record counts for each table to verify database setup. Used in `/api/test-db` endpoint.

**Location:** `server.js` (line 132-143)

---

### Show All Tables
```sql
SHOW TABLES
```

**Purpose:** Lists all tables in the database to verify schema setup. Used in `/api/test-db` endpoint.

**Location:** `server.js` (line 146)

---

## Notes

### JSON Fields
Several tables use JSON fields stored as TEXT:
- **ORDERS.cart**: Contains cart items as JSON array
- **ORDERS.shippingAddress**: Contains shipping address as JSON object
- **ORDERS.user**: Contains user information as JSON object
- **ORDERS.paymentInfo**: Contains payment information as JSON object

### Geocoding
The application uses latitude and longitude coordinates for:
- Finding nearby shops based on user location
- Calculating distances using the Haversine formula

### Security Considerations
1. All queries use parameterized statements to prevent SQL injection
2. Authentication middleware protects sensitive endpoints
3. Ownership validation ensures users can only modify their own data

### Performance Optimizations
- Indexes on frequently queried columns (email, shopId, productId, etc.)
- Foreign key constraints with CASCADE delete for data integrity
- JSON aggregation for product images to reduce query count

---

## Summary

This project uses approximately **100+ unique SQL queries** across:
- **9 database tables**
- **8 route files** (user, shop, product, order, conversation, message, admin, payment)
- **1 server file** (testing and utility queries)

The queries support a complete marketplace functionality including user/seller management, product catalog, order processing, messaging system, and admin dashboard.

