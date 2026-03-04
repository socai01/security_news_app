import fetch from 'node-fetch';

async function trigger() {
  try {
    const res = await fetch('http://localhost:3000/api/trigger-scrape', { method: 'POST' });
    console.log(await res.text());
  } catch (e) {
    console.error(e);
  }
}
trigger();
