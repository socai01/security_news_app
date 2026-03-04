import Database from 'better-sqlite3';
import * as cheerio from 'cheerio';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const db = new Database('security_news.db');
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function scrapeSites() {
  console.log("Starting scraping process...");
  const sites = db.prepare("SELECT * FROM sites").all() as any[];
  let newArticlesCount = 0;

  for (const site of sites) {
    try {
      console.log(`Scraping ${site.name} (${site.url})...`);
      const response = await fetch(site.url);
      if (!response.ok) {
        console.error(`Failed to fetch ${site.url}: ${response.status} ${response.statusText}`);
        continue;
      }
      const html = await response.text();
      const $ = cheerio.load(html);

      const links: string[] = [];
      const elements = $(site.selector);
      console.log(`Found ${elements.length} elements matching selector '${site.selector}' on ${site.name}`);
      
      elements.each((_, el) => {
        const link = $(el).find(site.link_selector).attr("href") || $(el).attr("href");
        if (link) {
          // Resolve relative URLs
          try {
            const absoluteLink = new URL(link, site.url).href;
            links.push(absoluteLink);
          } catch (e) {
            console.error(`Error parsing URL: ${link} relative to ${site.url}`, e);
          }
        } else {
          console.log(`No link found in element matching '${site.selector}' with link_selector '${site.link_selector}'`);
        }
      });

      console.log(`Extracted ${links.length} links from ${site.name}:`, links);

      for (const link of links) {
        // Check if article already exists
        const existing = db.prepare("SELECT id FROM articles WHERE url = ?").get(link);
        if (!existing) {
          console.log(`Fetching new article: ${link}`);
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
              console.error("Error categorizing:", e);
            }

            // Insert into DB
            db.prepare("INSERT INTO articles (site_id, title, url, content, category) VALUES (?, ?, ?, ?, ?)").run(
              site.id, title, link, content, category
            );
            newArticlesCount++;
            console.log(`Added new article: ${title} (${category})`);
          } catch (e) {
             console.error(`Error fetching article ${link}:`, e);
          }
        } else {
          console.log(`Article already exists: ${link}`);
        }
      }
      
      db.prepare("UPDATE sites SET last_checked = CURRENT_TIMESTAMP WHERE id = ?").run(site.id);
    } catch (error) {
      console.error(`Error scraping ${site.name}:`, error);
    }
  }

  console.log(`Scraping finished. Added ${newArticlesCount} new articles.`);
}

scrapeSites();
