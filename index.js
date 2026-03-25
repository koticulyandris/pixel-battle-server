const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// настройки
const SIZE = 100;
const BATTLE_DURATION = 10 * 60 * 1000;

let canvas = Array.from({ length: SIZE }, () =>
  Array.from({ length: SIZE }, () => ({
    color: "#FFFFFF",
    userId: null
  }))
);

const startTime = Date.now();
function isBattleActive() {
  return Date.now() - startTime < BATTLE_DURATION;
}

let lastClick = {};
let rateLimit = {};

io.on("connection", (socket) => {
  console.log("User connected");

  socket.emit("init", { canvas, startTime, duration: BATTLE_DURATION });

  socket.on("pixel", ({ x, y, color, userId }) => {
    const now = Date.now();

    if (!userId) return;
    if (!isBattleActive()) return;

    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;

    if (lastClick[userId] && now - lastClick[userId] < 5000) return;
    lastClick[userId] = now;

    if (!rateLimit[userId]) {
      rateLimit[userId] = { count: 0, lastTime: now };
    }

    if (now - rateLimit[userId].lastTime > 60000) {
      rateLimit[userId].count = 0;
      rateLimit[userId].lastTime = now;
    }

    rateLimit[userId].count++;
    if (rateLimit[userId].count > 12) return;

    canvas[y][x] = { color, userId };
    io.emit("update", { x, y, color, userId });
  });
});

// обновление каждую секунду
setInterval(() => {
  io.emit("fullCanvasUpdate", canvas);
}, 1000);

// 🔥 ВАЖНО ДЛЯ RENDER
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("Server running on port", PORT);
});