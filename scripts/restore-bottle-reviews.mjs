import mysql from 'mysql2/promise';
import fs from 'fs';
const env = Object.fromEntries(fs.readFileSync('.env.local','utf8').split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^["']|["']$/g,'')]}));
const T = env.DB_TABLE_PRODUCT_REVIEWS || 'product_reviews';
const c = await mysql.createConnection({host:env.DB_HOST,port:+env.DB_PORT||3306,user:env.DB_USER,password:env.DB_PASSWORD,database:env.DB_NAME,ssl:env.DB_SSL==='true'?{}:undefined});
const reviews = [
 ['Aarav Sharma',5,'Really nice personalised bottle','Ordered this bottle with my name printed on it. The personalisation looks neat and the bottle looks exactly like what I wanted.'],
 ['Priya Verma',5,'Perfect birthday gift',"Bought this for my younger brother's birthday. The name printing makes it feel more personal. Nice gifting option."],
 ['Rahul Gupta',4,'Good quality and finishing','The bottle looks good and the print is quite clear. Overall happy with the purchase.'],
 ['Sneha Singh',5,'Loved the custom name','I really liked how the name turned out. It makes an ordinary water bottle feel special.'],
 ['Ankit Kumar',5,'Great for office use','Ordered one for everyday office use. The design looks clean and the personalised touch is nice.'],
];
for (const [n,r,t,d] of reviews) {
  const [[dup]] = await c.query(`SELECT COUNT(*) k FROM \`${T}\` WHERE product_id=1683 AND user_name=? AND title=?`,[n,t]);
  if (dup.k) { console.log('exists', n); continue; }
  await c.query(`INSERT INTO \`${T}\` (user_rating_id,product_id,user_name,rating,title,description,most_helpful,status,created_at) VALUES (0,1683,?,?,?,?,0,'ok',NOW())`,[n,r,t,d]);
  console.log('added', n);
}
await c.end();
