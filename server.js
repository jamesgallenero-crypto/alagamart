require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const app = express();
const production = process.env.NODE_ENV === 'production' || !!process.env.RAILWAY_ENVIRONMENT;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000, max: 10,
  ...(process.env.DB_SSL === 'require' ? {ssl: {rejectUnauthorized: true}} : {}) });
pool.on('error',e=>console.error('Database connection error:',e.code||e.name));
const q = (sql, params=[]) => pool.query(sql, params);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };
const route = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const required = (v, name, max=180) => {
  if(typeof v !== 'string' || !v.trim() || v.trim().length > max) fail(400, name+' is required (maximum '+max+' characters).');
  return v.trim();
};
const choice = (v, choices) => { if(!choices.includes(v)) fail(400,'Invalid selection.'); return v; };
const id = v => { const n=Number(v); if(!Number.isSafeInteger(n)||n<1||n>2147483647) fail(400,'Invalid ID.'); return n; };
const hashToken = t => crypto.createHash('sha256').update(t).digest('hex');
const sessionToken = req => /(?:^|;\s*)alaga_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
const userFields = 'u.id,u.full_name,u.email,u.role,u.phone,u.davao_district,sp.id AS seller_id';
const userJoin = 'FROM users u LEFT JOIN seller_profiles sp ON sp.user_id=u.id';
const cookieOptions = {httpOnly:true, secure:production, sameSite:'strict', path:'/'};
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'"});
  if(req.path.startsWith('/api/')) res.set('Cache-Control','no-store');
  // Same-origin browser mutations; no cross-origin API access.
  if(!['GET','HEAD','OPTIONS'].includes(req.method) && req.path.startsWith('/api/')){
    const origin=req.get('origin');
    if(req.get('sec-fetch-site')==='cross-site' || (origin && (()=>{try{return new URL(origin).host!==req.get('host')}catch{return true}})())) return res.status(403).json({error:'Cross-origin request blocked.'});
    if(req.method!=='DELETE' && !req.is('application/json')) return res.status(415).json({error:'Use application/json.'});
  }
  next();
});
app.use(express.json({limit:'2mb'}));
app.get('/api/health',route(async(req,res)=>{try{await q('SELECT 1 FROM users LIMIT 1');res.json({status:'ok',database:'connected'});}catch{res.status(503).json({status:'unavailable',database:'disconnected'});}}));
app.use('/api',route(async(req,res,next)=>{
  const token=sessionToken(req);
  if(token) req.user=(await q(`SELECT ${userFields} ${userJoin} JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND u.account_status='active'`,[hashToken(token)])).rows[0];
  next();
}));
const auth = req => {if(!req.user) fail(401,'Please sign in first.');return req.user;};
const admin = req => {const u=auth(req);if(u.role!=='admin') fail(403,'Administrator access required.');return u;};
const seller = async req => {const u=auth(req);const s=(await q('SELECT * FROM seller_profiles WHERE user_id=$1',[u.id])).rows[0];if(!s) fail(403,'Seller profile required.');return s;};
const getListing = async lid => {const l=(await q('SELECT l.*,sp.user_id,sp.verification_status,u.account_status FROM animal_listings l JOIN seller_profiles sp ON sp.id=l.seller_id JOIN users u ON u.id=sp.user_id WHERE l.id=$1',[id(lid)])).rows[0];if(!l)fail(404,'Listing not found.');return l;};
const visible = l => !l.archived && l.approval_status==='approved' && l.verification_status==='verified' && l.account_status==='active';
async function loginSession(req,res,user){
  if(sessionToken(req))await q('DELETE FROM sessions WHERE token_hash=$1',[hashToken(sessionToken(req))]);
  const token=crypto.randomBytes(32).toString('hex');
  await q('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL \'7 days\')',[hashToken(token),user.id]);
  await q('DELETE FROM sessions WHERE expires_at<=NOW()');
  res.cookie('alaga_session',token,{...cookieOptions,maxAge:604800000});
  return user;
}
// Bound in-memory login throttling per IP; sessions persist across deploys.
const attempts=new Map();
function throttle(req,res,next){
  const now=Date.now(), key=req.ip;
  if(attempts.size>5000) for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);
  let a=attempts.get(key);if(!a||a.until<now)a={n:0,until:now+600000};
  if(++a.n>15)return res.status(429).json({error:'Too many attempts. Try again in 10 minutes.'});
  if(attempts.size<10000||attempts.has(key))attempts.set(key,a);
  next();
}
function password(v){if(typeof v!=='string'||v.length<8||Buffer.byteLength(v)>72)fail(400,'Use a password of at least 8 characters and at most 72 bytes.');return v;}
function email(v){const e=required(v,'Email',160).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))fail(400,'Enter a valid email.');return e;}
app.post('/api/auth/register',throttle,route(async(req,res)=>{
  const b=req.body, e=email(b.email), pw=password(b.password);
  const u=(await q(`INSERT INTO users(full_name,email,password_hash,role,phone,davao_district) VALUES($1,$2,$3,'buyer',$4,$5) RETURNING id,full_name,email,role,phone,davao_district`,[required(b.full_name,'Name',120),e,await bcrypt.hash(pw,12),required(b.phone,'Contact number',30),required(b.davao_district,'District',80)])).rows[0];
  res.status(201).json({user:await loginSession(req,res,{...u,seller_id:null})});
}));
app.post('/api/auth/login',throttle,route(async(req,res)=>{
  const b=req.body, e=email(b.email);
  if(typeof b.password!=='string'||Buffer.byteLength(b.password)>72)fail(401,'Invalid email or password.');
  const u=(await q(`SELECT ${userFields},u.password_hash,u.account_status ${userJoin} WHERE LOWER(u.email)=$1`,[e])).rows[0];
  if(!u || !await bcrypt.compare(b.password,u.password_hash))fail(401,'Invalid email or password.');
  if(u.account_status!=='active')fail(403,'Account is suspended.');
  delete u.password_hash;delete u.account_status;
  res.json({user:await loginSession(req,res,u)});
}));
app.get('/api/auth/me',(req,res)=>res.json({user:req.user||null}));
app.post('/api/auth/logout',route(async(req,res)=>{
  if(sessionToken(req))await q('DELETE FROM sessions WHERE token_hash=$1',[hashToken(sessionToken(req))]);
  res.clearCookie('alaga_session',cookieOptions).json({ok:true});
}));
const publicFilter = "l.approval_status='approved' AND NOT l.archived AND sp.verification_status='verified' AND u.account_status='active'";
const availability = "EXISTS(SELECT 1 FROM reservations rr WHERE rr.listing_id=l.id AND rr.status IN ('pending','confirmed','completed')) AS reserved";
const listingJoin = 'FROM animal_listings l JOIN seller_profiles sp ON sp.id=l.seller_id JOIN users u ON u.id=sp.user_id';
app.get('/api/listings',route(async(req,res)=>res.json((await q(`SELECT l.*,sp.business_name,${availability} ${listingJoin} WHERE ${publicFilter} ORDER BY l.created_at DESC`)).rows)));
app.get('/api/bootstrap',route(async(req,res)=>{
  const u=req.user, isAdmin=u?.role==='admin', uid=u?.id||0;
  const [s,l,r,rp,m]=await Promise.all([
    isAdmin?q('SELECT sp.*,u.account_status FROM seller_profiles sp JOIN users u ON u.id=sp.user_id'):q(`SELECT sp.id,sp.user_id,sp.business_name,sp.davao_district,sp.verification_status,u.account_status,CASE WHEN sp.user_id=$1 THEN sp.contact_number END contact_number,CASE WHEN sp.user_id=$1 THEN sp.verification_doc_ref END verification_doc_ref FROM seller_profiles sp JOIN users u ON u.id=sp.user_id WHERE (sp.verification_status='verified' AND u.account_status='active') OR sp.user_id=$1 OR EXISTS(SELECT 1 FROM reservations r JOIN animal_listings l ON l.id=r.listing_id WHERE l.seller_id=sp.id AND r.buyer_id=$1) OR EXISTS(SELECT 1 FROM messages m JOIN animal_listings l ON l.id=m.listing_id WHERE l.seller_id=sp.id AND (m.sender_id=$1 OR m.receiver_id=$1))`,[uid]),
    isAdmin?q(`SELECT l.*,${availability} FROM animal_listings l WHERE NOT archived ORDER BY created_at DESC`):q(`SELECT l.*,${availability} ${listingJoin} WHERE (${publicFilter}) OR sp.user_id=$1 OR EXISTS(SELECT 1 FROM reservations r WHERE r.listing_id=l.id AND r.buyer_id=$1) OR EXISTS(SELECT 1 FROM messages m WHERE m.listing_id=l.id AND (m.sender_id=$1 OR m.receiver_id=$1)) ORDER BY l.created_at DESC`,[uid]),
    u?q(`SELECT r.* FROM reservations r JOIN animal_listings l ON l.id=r.listing_id JOIN seller_profiles sp ON sp.id=l.seller_id WHERE r.buyer_id=$1 OR sp.user_id=$1 ORDER BY r.created_at DESC`,[uid]):Promise.resolve({rows:[]}),
    isAdmin?q('SELECT * FROM listing_reports ORDER BY created_at DESC'):Promise.resolve({rows:[]}),
    u?q('SELECT * FROM messages WHERE sender_id=$1 OR receiver_id=$1 ORDER BY sent_at',[uid]):Promise.resolve({rows:[]})
  ]);
  res.json({user:u||null,sellers:s.rows,listings:l.rows,reservations:r.rows,reports:rp.rows,messages:m.rows});
}));
function listingData(b){
  const price=Number(b.price_php);
  if(b.price_php===''||b.price_php==null||!Number.isFinite(price)||price<0||price>99999999.99)fail(400,'Enter a valid price.');
  const cat=choice(b.category,['Dog','Cat','Chicken','Duck','Rabbit']);
  const image=b.image_url || '/images/'+cat.toLowerCase()+'.jpg';
  if(typeof image!=='string'||image.length>1660000)fail(400,'Image is too large.');
  if(!/^\/images\/(dog|cat|chicken|duck|rabbit)\.jpg$/.test(image) && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image))fail(400,'Invalid image.');
  return [required(b.title,'Title',180),cat,required(b.breed,'Breed',100),required(b.age_label,'Age',50),required(b.sex_or_count||'Available','Sex or quantity',60),price,required(b.health_details,'Health details',4000),image];
}
app.post('/api/listings',route(async(req,res)=>{
  const s=await seller(req);if(s.verification_status!=='verified')fail(403,'Your seller account must be verified first.');
  res.status(201).json((await q(`INSERT INTO animal_listings(seller_id,title,category,breed,age_label,sex_or_count,price_php,health_details,image_url,davao_location) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,[s.id,...listingData(req.body),s.davao_district])).rows[0]);
}));
app.put('/api/listings/:id',route(async(req,res)=>{
  const s=await seller(req),l=await getListing(req.params.id);
  if(l.seller_id!==s.id||l.archived||s.verification_status!=='verified')fail(403,'Cannot edit this listing.');
  if((await q("SELECT 1 FROM reservations WHERE listing_id=$1 AND status IN ('pending','confirmed','completed')",[l.id])).rowCount)fail(409,'A reserved listing cannot be edited.');
  res.json((await q(`UPDATE animal_listings SET title=$1,category=$2,breed=$3,age_label=$4,sex_or_count=$5,price_php=$6,health_details=$7,image_url=$8,approval_status='pending',approved_by=NULL WHERE id=$9 RETURNING *`,[...listingData(req.body),l.id])).rows[0]);
}));
app.delete('/api/listings/:id',route(async(req,res)=>{
  const u=auth(req),l=await getListing(req.params.id);
  if(u.role!=='admin'&&l.user_id!==u.id)fail(403,'Not your listing.');
  await q('UPDATE animal_listings SET archived=TRUE WHERE id=$1',[l.id]);res.json({deleted:true});
}));
app.patch('/api/listings/:id/status',route(async(req,res)=>{
  const u=admin(req),l=await getListing(req.params.id),status=choice(req.body.approval_status,['approved','rejected']);
  if(l.archived||status==='approved'&&(l.verification_status!=='verified'||l.account_status!=='active'))fail(409,'Verify the active seller before approving listings.');
  res.json((await q('UPDATE animal_listings SET approval_status=$1,approved_by=$2 WHERE id=$3 RETURNING *',[status,u.id,l.id])).rows[0]);
}));
app.post('/api/reservations',route(async(req,res)=>{
  const u=auth(req),b=req.body, lid=id(b.listing_id),date=required(b.pickup_date,'Pickup date',10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date<new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))fail(400,'Choose a valid current or future pickup date.');
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const l=(await client.query(`SELECT l.*,sp.user_id,sp.verification_status,u.account_status ${listingJoin} WHERE l.id=$1 FOR UPDATE OF l`,[lid])).rows[0];
    if(!l||!visible(l))fail(409,'Listing is no longer available.');
    if(l.user_id===u.id||u.role==='admin')fail(403,'Cannot reserve this animal.');
    if((await client.query("SELECT 1 FROM reservations WHERE listing_id=$1 AND status IN ('pending','confirmed','completed')",[lid])).rowCount)fail(409,'This animal already has an active or completed reservation.');
    const r=(await client.query('INSERT INTO reservations(listing_id,buyer_id,buyer_name,buyer_contact,pickup_date,notes) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[lid,u.id,u.full_name,required(b.buyer_contact||u.phone,'Contact number',30),date,String(b.notes||'').slice(0,1000)])).rows[0];
    await client.query('COMMIT');res.status(201).json(r);
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}));
async function reservationStatus(req,res,status){
  const u=auth(req),rid=id(req.params.id);
  const r=(await q('SELECT r.*,sp.user_id AS seller_user FROM reservations r JOIN animal_listings l ON l.id=r.listing_id JOIN seller_profiles sp ON sp.id=l.seller_id WHERE r.id=$1',[rid])).rows[0];
  if(!r)fail(404,'Reservation not found.');
  const buyer=r.buyer_id===u.id, owner=r.seller_user===u.id;
  if(!buyer&&!owner)fail(403,'Not your reservation.');
  const allowed=buyer&&status==='cancelled'&&['pending','confirmed'].includes(r.status) || owner&&((r.status==='pending'&&['confirmed','declined'].includes(status))||(r.status==='confirmed'&&['completed','declined'].includes(status)));
  if(!allowed)fail(409,'This status change is not allowed.');
  const result=await q('UPDATE reservations SET status=$1,updated_at=NOW() WHERE id=$2 AND status=$3 RETURNING *',[status,rid,r.status]);
  if(!result.rowCount)fail(409,'Reservation changed; refresh and try again.');
  res.json(result.rows[0]);
}
app.patch('/api/reservations/:id/status',route((req,res)=>reservationStatus(req,res,req.body.status)));
app.delete('/api/reservations/:id',route((req,res)=>reservationStatus(req,res,'cancelled')));
app.post('/api/sellers',route(async(req,res)=>{
  const u=auth(req),b=req.body;if(u.role==='admin')fail(403,'Administrators cannot apply as sellers.');
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const row=(await client.query(`INSERT INTO seller_profiles(user_id,business_name,davao_district,contact_number,verification_doc_ref) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id) DO UPDATE SET business_name=EXCLUDED.business_name,davao_district=EXCLUDED.davao_district,contact_number=EXCLUDED.contact_number,verification_doc_ref=EXCLUDED.verification_doc_ref,verification_status='pending',reviewed_by=NULL,reviewed_at=NULL RETURNING *`,[u.id,required(b.business_name,'Business name',150),required(b.davao_district,'District',80),required(b.contact_number,'Contact number',30),required(b.verification_doc_ref,'Verification reference',1000)])).rows[0];
    await client.query("UPDATE users SET role='seller' WHERE id=$1",[u.id]);await client.query('COMMIT');res.status(201).json(row);
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}));
app.patch('/api/sellers/:id/verify',route(async(req,res)=>{
  const u=admin(req);const r=await q('UPDATE seller_profiles SET verification_status=$1,reviewed_by=$2,reviewed_at=NOW() WHERE id=$3 RETURNING *',[choice(req.body.verification_status,['verified','rejected','pending']),u.id,id(req.params.id)]);if(!r.rowCount)fail(404,'Seller not found.');res.json(r.rows[0]);
}));
app.patch('/api/sellers/:id/account-status',route(async(req,res)=>{
  admin(req);const r=await q('UPDATE users u SET account_status=$1 FROM seller_profiles sp WHERE sp.id=$2 AND u.id=sp.user_id RETURNING u.id,u.account_status',[choice(req.body.account_status,['active','suspended']),id(req.params.id)]);if(!r.rowCount)fail(404,'Seller not found.');if(r.rows[0].account_status==='suspended')await q('DELETE FROM sessions WHERE user_id=$1',[r.rows[0].id]);res.json(r.rows[0]);
}));
app.post('/api/messages',route(async(req,res)=>{
  const u=auth(req), b=req.body,l=await getListing(b.listing_id);let receiver=l.user_id;
  if(u.id===l.user_id){
    receiver=id(b.receiver_id);
    if(!(await q('SELECT 1 FROM messages WHERE listing_id=$1 AND sender_id=$2 AND receiver_id=$3',[l.id,receiver,u.id])).rowCount)fail(403,'No existing inquiry from this buyer.');
  }else if(!visible(l))fail(409,'Listing unavailable.');
  res.status(201).json((await q('INSERT INTO messages(listing_id,sender_id,receiver_id,message_text) VALUES($1,$2,$3,$4) RETURNING *',[l.id,u.id,receiver,required(b.message_text,'Message',1000)])).rows[0]);
}));
app.post('/api/reports',route(async(req,res)=>{
  const u=auth(req),l=await getListing(req.body.listing_id);if(!visible(l))fail(404,'Listing unavailable.');
  res.status(201).json((await q('INSERT INTO listing_reports(listing_id,reporter_id,reason) VALUES($1,$2,$3) RETURNING *',[l.id,u.id,required(req.body.reason,'Reason',1000)])).rows[0]);
}));
app.patch('/api/reports/:id/resolve',route(async(req,res)=>{
  const u=admin(req);const r=await q("UPDATE listing_reports SET status='resolved',resolved_by=$1 WHERE id=$2 RETURNING listing_id",[u.id,id(req.params.id)]);if(!r.rowCount)fail(404,'Report not found.');if(req.body.action==='remove')await q('UPDATE animal_listings SET archived=TRUE WHERE id=$1',[r.rows[0].listing_id]);res.json({resolved:true});
}));
app.use('/api',(req,res)=>res.status(404).json({error:'API endpoint not found.'}));
app.use(express.static(path.join(__dirname,'public')));
app.use((req,res)=>res.status(404).send('Page not found.'));
app.use((e,req,res,next)=>{
  if(e.status)return res.status(e.status).json({error:e.message});
  if(e.code==='23505')return res.status(409).json({error:'This record already exists.'});
  if(['23503','23514','22001','22P02'].includes(e.code))return res.status(400).json({error:'Invalid data supplied.'});
  console.error('Request failed:',e.code||e.name,production?'':e.message);
  res.status(500).json({error:'Something went wrong. Please try again.'});
});
async function start(){
  if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required.');
  let last;
  for(let n=0;n<12;n++){try{await q('SELECT 1');last=null;break;}catch(e){last=e;await new Promise(r=>setTimeout(r,2500));}}
  if(last)throw new Error('Database is not reachable.');
  const client=await pool.connect();
  try{
    await client.query('SELECT pg_advisory_lock(839234415)');
    await client.query(fs.readFileSync(path.join(__dirname,'alagamart_railway.sql'),'utf8'));
    const e=process.env.ADMIN_EMAIL,p=process.env.ADMIN_PASSWORD;
    if(e||p){
      const address=email(e);password(p);
      const existing=(await client.query('SELECT role FROM users WHERE email=$1',[address])).rows[0];
      if(existing&&existing.role!=='admin')throw new Error('ADMIN_EMAIL belongs to a non-admin account.');
      if(!existing)await client.query("INSERT INTO users(full_name,email,password_hash,role) VALUES('AlagaMart Administrator',$1,$2,'admin')",[address,await bcrypt.hash(p,12)]);
      else if(process.env.RESET_ADMIN_PASSWORD==='true')await client.query('UPDATE users SET password_hash=$1 WHERE email=$2 AND role=\'admin\'',[await bcrypt.hash(p,12),address]);
    }
    await client.query('SELECT pg_advisory_unlock(839234415)');
  }catch(e){await client.query('ROLLBACK').catch(()=>{});await client.query('SELECT pg_advisory_unlock(839234415)').catch(()=>{});throw e;}finally{client.release();}
  const server=app.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('AlagaMart ready.'));
  const shutdown=()=>server.close(()=>pool.end().then(()=>process.exit(0)));
  process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
}
if(require.main===module)start().catch(e=>{console.error('Startup failed:',e.message);process.exit(1);});
module.exports={app,pool,start};
