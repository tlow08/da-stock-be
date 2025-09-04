const axios = require("axios");
const cheerio = require("cheerio");
const Parser = require("rss-parser");

const parser = new Parser();

// --- Helper: resolve Google News link ---
async function resolveGoogleNewsUrl(googleNewsUrl) {
  try {
    const response = await axios.get(googleNewsUrl, {
      maxRedirects: 5,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    return response.request.res.responseUrl || googleNewsUrl;
  } catch (error) {
    console.error("Error resolving URL:", error.message);
    return googleNewsUrl;
  }
}

function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// --- Controller: Lấy tin tức theo mã chứng khoán ---
async function getNewsByTicker(req, res) {
  const ticker = req.params.ticker.toUpperCase();
  try {
    const query = `${ticker} chứng khoán`;
    const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=vi&gl=VN&ceid=VN:vi`;

    const feed = await parser.parseURL(feedUrl);

    let articles = feed.items.map((item) => ({
      title: item.title,
      link: item.link,
      publishedAt: item.pubDate,
      source:
        item.creator || (item.source && item.source.title) || "Google News",
    }));

    // Sort theo ngày mới nhất
    articles.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

    res.json({ success: true, ticker, articles });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Không thể lấy tin tức từ Google News.",
      error: error.message,
    });
  }
}

// --- Controller: Lấy chi tiết bài viết ---
async function getNewsDetail(req, res) {
  const { url } = req.body;

  if (!url || !isValidUrl(url)) {
    return res.status(400).json({
      success: false,
      message: "URL không hợp lệ. Vui lòng cung cấp URL hợp lệ.",
    });
  }

  try {
    // 1. Resolve link thật (nếu là Google News)
    const resolvedUrl = await resolveGoogleNewsUrl(url);

    // 2. Lấy HTML
    const { data: html } = await axios.get(resolvedUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });

    // 3. Parse HTML với cheerio
    const $ = cheerio.load(html);

    // --- Metadata ---
    const title =
      $("meta[property='og:title']").attr("content") ||
      $("title").text().trim();

    const description =
      $("meta[name='description']").attr("content") ||
      $("meta[property='og:description']").attr("content") ||
      "";

    const image =
      $("meta[property='og:image']").attr("content") ||
      $("meta[name='twitter:image']").attr("content") ||
      $("img").first().attr("src") ||
      "";

    const author =
      $("meta[name='author']").attr("content") ||
      $("meta[property='article:author']").attr("content") ||
      "";

    const publishedAt =
      $("meta[property='article:published_time']").attr("content") ||
      $("meta[name='pubdate']").attr("content") ||
      $("time").attr("datetime") ||
      "";

    const keywords =
      $("meta[name='keywords']").attr("content")?.split(",") || [];

    const source =
      $("meta[property='og:site_name']").attr("content") ||
      new URL(resolvedUrl).hostname;

    // --- Content (text trong <p>) ---
    const content = $("p")
      .map((i, el) => $(el).text().trim())
      .get()
      .filter((t) => t.length > 50)
      .join("\n\n");

    // 4. Trả JSON về
    res.json({
      success: true,
      articleUrl: resolvedUrl,
      data: {
        title,
        description,
        content,
        image,
        author,
        publishedAt,
        keywords,
        source,
      },
    });
  } catch (error) {
    console.error("Crawler error:", error.message);
    res.status(500).json({
      success: false,
      message: "Không thể crawl nội dung bài viết.",
      error: error.message,
    });
  }
}

// --- Lấy tin tức chứng khoán Việt Nam trong ngày ---
async function getTodayStockNews(req, res) {
  try {
    // Tìm tin chứng khoán Việt Nam
    const query = "thị trường chứng khoán Việt Nam";
    const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=vi&gl=VN&ceid=VN:vi`;

    const feed = await parser.parseURL(feedUrl);

    // Lấy ngày hôm nay (theo GMT+7)
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

    // Lọc tin có pubDate = hôm nay
    let articles = feed.items
      .map((item) => ({
        title: item.title,
        link: item.link,
        publishedAt: item.pubDate,
        source:
          item.creator || (item.source && item.source.title) || "Google News",
      }))
      .filter((article) => {
        if (!article.publishedAt) return false;
        const pubDate = new Date(article.publishedAt);
        const pubDay = pubDate.toISOString().split("T")[0];
        return pubDay === today;
      });

    // Sort mới nhất trước
    articles.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

    res.json({
      success: true,
      date: today,
      total: articles.length,
      articles,
    });
  } catch (error) {
    console.error("Error fetching today news:", error.message);
    res.status(500).json({
      success: false,
      message: "Không thể lấy tin tức chứng khoán hôm nay.",
      error: error.message,
    });
  }
}
// --- Xuất module ---
module.exports = {
  getNewsByTicker,
  getNewsDetail,
  getTodayStockNews,
};
