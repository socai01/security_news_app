import * as cheerio from 'cheerio';
const html = '<div class="topt"><a href="https://www.security-next.com/181562">「Langflow」にプロンプトインジェクションによるRCE脆弱性</a></div>';
const $ = cheerio.load(html);

// Test selector
const selector = 'div.topt';
const linkSelector = 'a';

const elements = $(selector);
console.log(`Found ${elements.length} elements`);

elements.each((_, el) => {
  const link = $(el).find(linkSelector).attr('href') || $(el).attr('href');
  console.log(`Extracted link: ${link}`);
});
