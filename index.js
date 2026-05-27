const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "http://localhost:5173", methods: ["GET", "POST"] }
});

// Use an object map to associate user names with their socket ID
let userSocketsMap = {}; 

const broadcastUsersList = () => {
  const userList = Object.keys(userSocketsMap).map((name) => ({
    name: name,
    online: userSocketsMap[name] !== null
  }));
  io.emit("update-users", userList);
};

io.on("connection", (socket) => {
  console.log("Connected:", socket.id);

  socket.on("join", (name) => {
    socket.data.name = name;
    // Map user name to the current active socket ID
    userSocketsMap[name] = socket.id;

    io.emit("system", `${name} came online`);
    broadcastUsersList();
  });

  socket.on("send-message", (payload) => {
    const senderName = socket.data.name;
    const recipientName = payload.to;
    
    // Find recipient's socket ID
    const targetSocketId = userSocketsMap[recipientName];

    if (targetSocketId) {
      // Send the message ONLY to the specific target user
      io.to(targetSocketId).emit("receive-message", {
        name: senderName,
        message: payload.message,
        to: recipientName
      });
    }
  });

  socket.on("disconnect", () => {
    const disconnectedUser = socket.data.name;
    if (disconnectedUser) {
      io.emit("system", `${disconnectedUser} went offline`);
      
      // Mark them offline by clearing their socket ID mapping
      userSocketsMap[disconnectedUser] = null;
      broadcastUsersList();
    }
  });
});

server.listen(3000, () => console.log("Backend running on port 3000"));