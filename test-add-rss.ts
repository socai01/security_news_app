import fetch from 'node-fetch';

async function trigger() {
  try {
    const res = await fetch('http://localhost:3000/api/sites', { 
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'JPCERT/CC',
        url: 'https://www.jpcert.or.jp/rss/jpcert.rdf',
        selector: '',
        link_selector: '',
        type: 'rss'
      })
    });
    console.log(await res.text());
  } catch (e) {
    console.error(e);
  }
}
trigger();
