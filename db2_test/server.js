require("dotenv").config({ path: "./config/.env" });

const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const db = require("./db/db");
const conversationRoutes = require("./routes/conversation");
const userRoutes = require("./routes/user");
const shopRoutes = require("./routes/shop");
const productRoutes = require("./routes/product");
const orderRoutes = require("./routes/order");
const messageRoutes = require("./routes/message");
const paymentRoutes = require("./routes/payment");
const adminRoutes = require("./routes/admin");

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "http://localhost:5174"],
    credentials: true,
    methods: ["GET", "POST"],
  },
});

// Socket.IO connection handling
const pool = require("./db/db");
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // Join conversation room
  socket.on("join-conversation", (conversationId) => {
    const roomId = String(conversationId);
    socket.join(roomId);
    console.log(`User ${socket.id} joined conversation ${roomId}`);
  });

  // Handle sending messages
  socket.on("send-message", async (data) => {
    try {
      const { conversationId, sender, text, images } = data;

      // Save message to database
      const [result] = await pool.query(
        "INSERT INTO MESSAGES (conversationId, sender, text, images, createdAt) VALUES (?, ?, ?, ?, NOW())",
        [conversationId, sender, text || null, images || null]
      );

      // Update conversation last message
      await pool.query(
        "UPDATE CONVERSATION SET lastMessage = ?, lastMessageId = ?, updatedAt = NOW() WHERE id = ?",
        [text, result.insertId, conversationId]
      );

      // Fetch the inserted message
      const [messages] = await pool.query(
        "SELECT * FROM MESSAGES WHERE id = ?",
        [result.insertId]
      );
      const newMessage = messages[0];

      // Broadcast to all users in the conversation
      io.to(String(conversationId)).emit("receive-message", newMessage);
    } catch (error) {
      console.error("Error sending message:", error);
      socket.emit("error", { message: "Failed to send message" });
    }
  });

  // Handle typing indicator
  socket.on("typing", (data) => {
    socket.to(data.conversationId).emit("user-typing", {
      conversationId: data.conversationId,
      userId: data.userId,
      isTyping: data.isTyping,
    });
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// Make io available to routes if needed
app.set("io", io);

// --- Enable CORS ---
// Allow requests specifically from your frontend origin
// credentials: true allows cookies to be sent back and forth
// --- Enable CORS ---
app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  })
);
// --- End CORS ---

// --- End CORS ---

app.use(cookieParser());
app.use(express.json()); // to parse JSON bodies

// Simple test route for current time
app.get("/", (req, res) => {
  // Use promise pool correctly
  db.query("SELECT NOW() AS currentTime")
    .then(([results, fields]) => {
      res.send(results[0]);
    })
    .catch((err) => {
      console.error("Database query error:", err);
      res.status(500).send("Error fetching time from DB");
    });
});

// Database test endpoint - Use this to verify your database setup!
app.get("/api/test-db", async (req, res) => {
  try {
    const pool = require("./db/db");

    // Test connection
    const [timeResult] = await pool.query("SELECT NOW() AS currentTime");

    // Get table counts
    const [users] = await pool.query("SELECT COUNT(*) as count FROM Users");
    const [shops] = await pool.query("SELECT COUNT(*) as count FROM Shops");
    const [products] = await pool.query(
      "SELECT COUNT(*) as count FROM Products"
    );
    const [orders] = await pool.query("SELECT COUNT(*) as count FROM ORDERS");
    const [conversations] = await pool.query(
      "SELECT COUNT(*) as count FROM CONVERSATION"
    );
    const [messages] = await pool.query(
      "SELECT COUNT(*) as count FROM MESSAGES"
    );

    // Check if all tables exist
    const [tables] = await pool.query("SHOW TABLES");
    const tableNames = tables.map((t) => Object.values(t)[0]);
    const expectedTables = [
      "Users",
      "Admins",
      "Shops",
      "Products",
      "ProductImages",
      "ProductReviews",
      "ORDERS",
      "CONVERSATION",
      "MESSAGES",
    ];
    const missingTables = expectedTables.filter((t) => !tableNames.includes(t));

    res.json({
      success: true,
      message: "✅ Database connected successfully!",
      timestamp: timeResult[0].currentTime,
      tables: {
        found: tableNames.length,
        names: tableNames,
        missing:
          missingTables.length > 0 ? missingTables : "None - All tables exist!",
      },
      recordCounts: {
        users: users[0].count,
        shops: shops[0].count,
        products: products[0].count,
        orders: orders[0].count,
        conversations: conversations[0].count,
        messages: messages[0].count,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "❌ Database connection failed",
      error: error.message,
      hint: "Check your .env file in config/.env and ensure MySQL is running",
    });
  }
});

// Serve static files from uploads directory
app.use("/uploads", express.static("uploads"));

// --- Mount Routes ---
app.use("/api/conversation", conversationRoutes);
app.use("/api/user", userRoutes);
app.use("/api/shop", shopRoutes);
app.use("/api/product", productRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/message", messageRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/admin", adminRoutes);

// --- End Mount Routes ---

// --- Global Error Handler (Add this if you don't have one) ---
// This should come AFTER your routes
app.use((err, req, res, next) => {
  console.error("Global Error Handler:", err.stack || err); // Log the full error stack
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  res.status(statusCode).json({
    success: false,
    message: message,
    // Optionally include stack in development
    // stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});
// --- End Global Error Handler ---

server.listen(3000, () => {
  console.log("Backend server running on port 3000");
  console.log("Socket.IO server initialized");
  console.log("Server started successfully.");
});
