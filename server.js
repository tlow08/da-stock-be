const express = require("express");
const cors = require("cors");
const stockController = require("./stock.controller");
const newsController = require("./news.controller");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors({
  origin: [
    "http://localhost:5173",         // cho dev local
    "https://da-stock-fe.vercel.app" // cho FE trên Vercel
  ],
  methods: ["GET", "POST"]
}));

// Route mặc định
app.get("/", (req, res) => res.send("Hello ExpressJS!"));

// Stock APIs
app.get("/api/trades/:symbol", stockController.getStockTrades);
app.get("/api/stocks", stockController.getStocksData);
app.get("/api/history/:symbol", stockController.getStockHistory);
app.get("/api/top-gainers", stockController.getTopGainers);
app.get("/api/top-losers", stockController.getTopLosers);
app.get("/api/search", stockController.searchStock);

// News APIs
app.get("/api/news/:ticker", newsController.getNewsByTicker);
app.post("/api/news/detail", newsController.getNewsDetail);
app.get("/api/news-today", newsController.getTodayStockNews); 

// Start server
// app.listen(PORT, () => {
//   console.log(`Server đang chạy tại http://localhost:${PORT}`);
// });
module.exports = app;
