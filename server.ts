import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import cors from "cors";
import cron from "node-cron";
import * as cheerio from "cheerio";
import nodemailer from "nodemailer";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import Parser from "rss-parser";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

import fs from 'fs';

app.use((req, res, next) => {
  const log = `[${new Date().toISOString()}] ${req.method} ${req.url}\n`;
  console.log(log);
  fs.appendFileSync('requests.log', log);
  next();
});

// Initialize Database
const db = new Database("security_news.db");
const rssParser = new Parser();

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    selector TEXT NOT NULL,
    link_selector TEXT NOT NULL,
    type TEXT DEFAULT 'html',
    last_checked DATETIME
  );

  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER,
    title TEXT NOT NULL,
    url TEXT NOT NULL UNIQUE,
    content TEXT,
    category TEXT,
    published_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (site_id) REFERENCES sites(id)
  );

  CREATE TABLE IF NOT EXISTS summaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    summary_text TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

// Insert default settings if not exists
const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
insertSetting.run("scrape_interval", "0 * * * *"); // Default: every hour
insertSetting.run("email_enabled", "false");
insertSetting.run("email_to", "");
insertSetting.run("email_from", "");
insertSetting.run("smtp_host", "");
insertSetting.run("smtp_port", "587");
insertSetting.run("smtp_user", "");
insertSetting.run("smtp_pass", "");

// Add type column if it doesn't exist (for backward compatibility)
try {
  db.prepare("ALTER TABLE sites ADD COLUMN type TEXT DEFAULT 'html'").run();
} catch (e) {
  // Column likely already exists
}

// Initialize GenAI
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

import fs from 'fs';

function logScrape(msg: string) {
  const log = `[${new Date().toISOString()}] ${msg}\n`;
  console.log(log.trim());
  fs.appendFileSync('scrape.log', log);
}

// Scraping Logic
async function scrapeSites() {
  logScrape("Starting scraping process...");
  const sites = db.prepare("SELECT * FROM sites").all() as any[];
  let newArticlesCount = 0;

  for (const site of sites) {
    try {
      logScrape(`Scraping ${site.name} (${site.url}) [Type: ${site.type || 'html'}]...`);
      
      const links: string[] = [];
      
      if (site.type === 'rss') {
        try {
          const feed = await rssParser.parseURL(site.url);
          logScrape(`Found ${feed.items.length} items in RSS feed ${site.name}`);
          feed.items.forEach(item => {
            if (item.link) {
              links.push(item.link);
            }
          });
        } catch (e) {
          logScrape(`Failed to parse RSS feed ${site.url}: ${e}`);
          continue;
        }
      } else {
        const response = await fetch(site.url);
        if (!response.ok) {
          logScrape(`Failed to fetch ${site.url}: ${response.status} ${response.statusText}`);
          continue;
        }
        const html = await response.text();
        const $ = cheerio.load(html);

        const elements = $(site.selector);
        logScrape(`Found ${elements.length} elements matching selector '${site.selector}' on ${site.name}`);
        
        elements.each((_, el) => {
          const link = $(el).find(site.link_selector).attr("href") || $(el).attr("href");
          if (link) {
            // Resolve relative URLs
            try {
              const absoluteLink = new URL(link, site.url).href;
              links.push(absoluteLink);
            } catch (e) {
              logScrape(`Error parsing URL: ${link} relative to ${site.url} - ${e}`);
            }
          } else {
            logScrape(`No link found in element matching '${site.selector}' with link_selector '${site.link_selector}'`);
          }
        });
      }

      logScrape(`Extracted ${links.length} links from ${site.name}`);

      for (const link of links) {
        // Check if article already exists
        const existing = db.prepare("SELECT id FROM articles WHERE url = ?").get(link);
        if (!existing) {
          logScrape(`Fetching new article: ${link}`);
          // Fetch article content
          try {
            const articleResponse = await fetch(link);
            const articleHtml = await articleResponse.text();
            const $article = cheerio.load(articleHtml);
            
            // Basic extraction (can be improved based on site)
            const title = $article("title").text() || "No Title";
            // Extract main text (simplified)
            $article("script, style, nav, footer, header").remove();
            const content = $article("body").text().replace(/\s+/g, " ").trim().substring(0, 5000); // Limit content length

            // Categorize using Gemini
            let category = "Uncategorized";
            try {
              const catResponse = await ai.models.generateContent({
                model: "gemini-3-flash-preview",
                contents: `Categorize the following security news article into ONE of these categories: Malware, Vulnerability, Data Breach, Compliance, Cyber Attack, Other. Return ONLY the category name.\n\nTitle: ${title}\n\nContent: ${content.substring(0, 1000)}`,
              });
              category = catResponse.text?.trim() || "Uncategorized";
            } catch (e) {
              logScrape(`Error categorizing: ${e}`);
            }

            // Insert into DB
            db.prepare("INSERT INTO articles (site_id, title, url, content, category) VALUES (?, ?, ?, ?, ?)").run(
              site.id, title, link, content, category
            );
            newArticlesCount++;
            logScrape(`Added new article: ${title} (${category})`);
          } catch (e) {
             logScrape(`Error fetching article ${link}: ${e}`);
          }
        }
      }
      
      db.prepare("UPDATE sites SET last_checked = CURRENT_TIMESTAMP WHERE id = ?").run(site.id);
    } catch (error) {
      logScrape(`Error scraping ${site.name}: ${error}`);
    }
  }

  if (newArticlesCount > 0) {
    await generateSummaries();
  }
}

// Summarization Logic
async function generateSummaries() {
  console.log("Generating summaries...");
  // Get articles from the last 24 hours that haven't been summarized (simplified: just summarize recent ones)
  const recentArticles = db.prepare("SELECT * FROM articles WHERE created_at >= datetime('now', '-1 day')").all() as any[];
  
  if (recentArticles.length === 0) return;

  // Group by category
  const grouped: Record<string, any[]> = {};
  for (const article of recentArticles) {
    if (!grouped[article.category]) grouped[article.category] = [];
    grouped[article.category].push(article);
  }

  let summaryEmailContent = "Security News Summary\\n\\n";

  for (const [category, articles] of Object.entries(grouped)) {
    try {
      const prompt = `Summarize the following security news articles in the category "${category}". Provide a concise, bulleted summary of the key events and threats.\n\n` + 
        articles.map(a => `- ${a.title}: ${a.content.substring(0, 500)}`).join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      const summaryText = response.text || "No summary generated.";
      
      // Store summary
      db.prepare("INSERT INTO summaries (category, summary_text) VALUES (?, ?)").run(category, summaryText);
      
      summaryEmailContent += `## ${category}\n${summaryText}\n\n`;
    } catch (e) {
      console.error(`Error summarizing category ${category}:`, e);
    }
  }

  await sendEmailNotification(summaryEmailContent);
}

// Email Notification Logic
async function sendEmailNotification(content: string) {
  const getSetting = (key: string) => (db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as any)?.value;
  
  const enabled = getSetting("email_enabled") === "true";
  if (!enabled) return;

  const to = getSetting("email_to");
  const from = getSetting("email_from");
  const host = getSetting("smtp_host");
  const port = parseInt(getSetting("smtp_port") || "587");
  const user = getSetting("smtp_user");
  const pass = getSetting("smtp_pass");

  if (!to || !host || !user || !pass) {
    console.log("Email settings incomplete, skipping notification.");
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: from || user,
      to,
      subject: "Security News Update",
      text: content,
    });
    console.log("Email notification sent.");
  } catch (error) {
    console.error("Error sending email:", error);
  }
}

// Cron Job Management
let currentCronJob: any = null;

function setupCronJob() {
  if (currentCronJob) {
    currentCronJob.stop();
  }
  const interval = (db.prepare("SELECT value FROM settings WHERE key = 'scrape_interval'").get() as any)?.value || "0 * * * *";
  
  if (cron.validate(interval)) {
    currentCronJob = cron.schedule(interval, () => {
      scrapeSites();
    });
    console.log(`Cron job scheduled with interval: ${interval}`);
  } else {
    console.error(`Invalid cron interval: ${interval}`);
  }
}

// Initial setup
setupCronJob();

// --- API Routes ---

// Sites
app.get("/api/sites", (req, res) => {
  const sites = db.prepare("SELECT * FROM sites").all();
  res.json(sites);
});

app.post("/api/sites", (req, res) => {
  const { name, url, selector, link_selector, type } = req.body;
  const siteType = type || 'html';
  const result = db.prepare("INSERT INTO sites (name, url, selector, link_selector, type) VALUES (?, ?, ?, ?, ?)").run(name, url, selector, link_selector, siteType);
  res.json({ id: result.lastInsertRowid });
});

app.put("/api/sites/:id", (req, res) => {
  const { name, url, selector, link_selector, type } = req.body;
  const siteType = type || 'html';
  db.prepare("UPDATE sites SET name = ?, url = ?, selector = ?, link_selector = ?, type = ? WHERE id = ?").run(name, url, selector, link_selector, siteType, req.params.id);
  res.json({ success: true });
});

app.delete("/api/sites/:id", (req, res) => {
  db.prepare("DELETE FROM sites WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

// Articles
app.get("/api/articles", (req, res) => {
  const articles = db.prepare("SELECT * FROM articles ORDER BY created_at DESC LIMIT 100").all();
  res.json(articles);
});

// Summaries
app.get("/api/summaries", (req, res) => {
  // Get latest summary per category
  const summaries = db.prepare(`
    SELECT s1.* FROM summaries s1
    INNER JOIN (
      SELECT category, MAX(created_at) as max_created_at
      FROM summaries
      GROUP BY category
    ) s2 ON s1.category = s2.category AND s1.created_at = s2.max_created_at
  `).all();
  res.json(summaries);
});

// Settings
app.get("/api/settings", (req, res) => {
  const settings = db.prepare("SELECT * FROM settings").all();
  const settingsObj = settings.reduce((acc: any, row: any) => {
    acc[row.key] = row.value;
    return acc;
  }, {});
  res.json(settingsObj);
});

app.post("/api/settings", (req, res) => {
  const settings = req.body;
  const stmt = db.prepare("UPDATE settings SET value = ? WHERE key = ?");
  const insertStmt = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
  
  db.transaction(() => {
    for (const [key, value] of Object.entries(settings)) {
      insertStmt.run(key, String(value));
      stmt.run(String(value), key);
    }
  })();
  
  // Restart cron if interval changed
  if (settings.scrape_interval) {
    setupCronJob();
  }
  
  res.json({ success: true });
});

// Manual Trigger
app.post("/api/trigger-scrape", async (req, res) => {
  // Run async, don't block response
  scrapeSites().catch(console.error);
  res.json({ message: "Scraping started" });
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
