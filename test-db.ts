import Database from 'better-sqlite3';
const db = new Database('security_news.db');
console.log(db.prepare("SELECT * FROM sites").all());
