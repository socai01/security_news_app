import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

async function test() {
  try {
    const res = await fetch('https://www.security-next.com/');
    const text = await res.text();
    const $ = cheerio.load(text);
    
    console.log($('div.content a').length);
    $('div.content a').slice(0, 5).each((i, el) => {
      console.log($(el).attr('href'));
    });
  } catch (e) {
    console.error(e);
  }
}
test();
