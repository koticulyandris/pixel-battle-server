const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const SIZE = 100;
let canvas = Array(SIZE).fill().map(() =>
  Array(SIZE).fill({ color: "#FFFFFF", userId: null })
);

// Батл таймер
const BATTLE_DURATION = 10 * 60 * 1000; // 10 минут
const startTime = Date.now();
function isBattleActive() { return Date.now() - startTime < BATTLE_DURATION; }

// Лимиты на пиксели
let lastClick = {};
let rateLimit = {}; // {userId: {count, lastTime}}

io.on("connection", (socket) => {
  console.log("User connected");

  // Отправка полной канвы при подключении
  socket.emit("init", { canvas, startTime, duration: BATTLE_DURATION });

  // Обработка клика по пикселю
  socket.on("pixel", ({ x, y, color, userId }) => {
    const now = Date.now();

    if (!isBattleActive()) return;

    // Кулдаун
    if (lastClick[userId] && now - lastClick[userId] < 5000) return;
    lastClick[userId] = now;

    // Лимит пикселей в минуту
    if (!rateLimit[userId]) rateLimit[userId] = { count: 0, lastTime: now };
    if (now - rateLimit[userId].lastTime > 60000) {
      rateLimit[userId].count = 0;
      rateLimit[userId].lastTime = now;
    }
    rateLimit[userId].count++;
    if (rateLimit[userId].count > 12) return;

    // Проверка координат
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;

    canvas[y][x] = { color, userId };
    io.emit("update", { x, y, color, userId });
  });
});

// 📡 Периодическая отправка полной канвы каждую секунду
setInterval(() => {
  io.emit("fullCanvasUpdate", canvas);
}, 1000);

server.listen(3000, () => console.log("Server running on port 3000"));