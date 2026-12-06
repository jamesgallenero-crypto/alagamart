// Uses an explicitly provided disposable PostgreSQL database; never your production URL.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const db=process.env.TEST_DATABASE_URL;
test('AlagaMart end-to-end API and role isolation',{skip:!db,timeout:60000},async()=>{
  const port=Number(process.env.TEST_PORT||38123),base='http://127.0.0.1:'+port;
  const nonce=Date.now(), adminEmail='admin'+nonce+'@example.test',password='Test-only-password-2026!';
  const child=spawn(process.execPath,['server.js'],{env:{...process.env,DATABASE_URL:db,PORT:String(port),NODE_ENV:'development',RAILWAY_ENVIRONMENT:'',ADMIN_EMAIL:adminEmail,ADMIN_PASSWORD:password},stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
  async function req(path,method='GET',body,cookie){
    const r=await fetch(base+path,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
  }
  async function expect(path,method,body,cookie,status){
    const r=await req(path,method,body,cookie);assert.equal(r.status,status,JSON.stringify(r.data));return r;
  }
  try{
    for(let i=0;i<100;i++){try{if((await req('/api/health')).status===200)break;}catch{}await new Promise(r=>setTimeout(r,300));}
    assert.equal((await req('/api/health')).status,200,logs);
    const guest=await req('/api/bootstrap');assert.equal(guest.status,200,JSON.stringify(guest.data)+' '+logs);assert.deepEqual(guest.data.reservations,[]);assert.deepEqual(guest.data.messages,[]);assert.equal(guest.data.user,null);
    await expect('/api/listings','POST',{},null,401);
    const reg=async(name)=>expect('/api/auth/register','POST',{full_name:name,email:name+nonce+'@example.test',password,phone:'09171234567',davao_district:'Matina'},null,201);
    const seller=await reg('seller'),buyer=await reg('buyer'),other=await reg('other');
    const admin=await expect('/api/auth/login','POST',{email:adminEmail,password},null,200);
    assert.equal((await req('/api/auth/me','GET',undefined,buyer.cookie)).data.user.id,buyer.data.user.id);
    const profile=await expect('/api/sellers','POST',{user_id:other.data.user.id,business_name:'Local farm',davao_district:'Matina',contact_number:'09171234567',verification_doc_ref:'PRIVATE-TEST-REF'},seller.cookie,201);
    assert.equal(profile.data.user_id,seller.data.user.id);
    const listing={title:'Test domestic animal',category:'Rabbit',breed:'Domestic',age_label:'6 months',price_php:100,health_details:'Sample test care record',seller_id:999};
    await expect('/api/listings','POST',listing,seller.cookie,403);
    await expect('/api/sellers/'+profile.data.id+'/verify','PATCH',{verification_status:'verified'},buyer.cookie,403);
    await expect('/api/sellers/'+profile.data.id+'/verify','PATCH',{verification_status:'verified'},admin.cookie,200);
    const l=await expect('/api/listings','POST',listing,seller.cookie,201);
    assert.equal(l.data.seller_id,profile.data.id);
    await expect('/api/listings/'+l.data.id+'/status','PATCH',{approval_status:'approved'},seller.cookie,403);
    await expect('/api/listings/'+l.data.id+'/status','PATCH',{approval_status:'approved'},admin.cookie,200);
    const publicData=(await req('/api/bootstrap')).data;assert.equal(publicData.sellers.find(s=>s.id===profile.data.id).verification_doc_ref,null);
    await expect('/api/listings/'+l.data.id,'DELETE',undefined,other.cookie,403);
    const date=new Date(Date.now()+86400000*3).toISOString().slice(0,10),reservation={listing_id:l.data.id,buyer_id:other.data.user.id,buyer_name:'Spoof',buyer_contact:'09171234567',pickup_date:date};
    const results=await Promise.all([req('/api/reservations','POST',reservation,buyer.cookie),req('/api/reservations','POST',reservation,buyer.cookie)]);
    assert.deepEqual(results.map(x=>x.status).sort(),[201,409]);const r=results.find(x=>x.status===201);
    assert.equal(r.data.buyer_id,buyer.data.user.id);assert.equal(r.data.buyer_name,'buyer');
    const privateData=(await req('/api/bootstrap','GET',undefined,other.cookie)).data;assert.equal(privateData.reservations.length,0);
    await expect('/api/reservations/'+r.data.id+'/status','PATCH',{status:'confirmed'},other.cookie,403);
    await expect('/api/reservations/'+r.data.id+'/status','PATCH',{status:'completed'},seller.cookie,409);
    await expect('/api/reservations/'+r.data.id+'/status','PATCH',{status:'confirmed'},seller.cookie,200);
    const msg=await expect('/api/messages','POST',{listing_id:l.data.id,sender_id:other.data.user.id,receiver_id:other.data.user.id,message_text:'Hello'},buyer.cookie,201);assert.equal(msg.data.receiver_id,seller.data.user.id);
    await expect('/api/messages','POST',{listing_id:l.data.id,receiver_id:buyer.data.user.id,message_text:'Hi there'},seller.cookie,201);
    assert.equal((await req('/api/bootstrap','GET',undefined,other.cookie)).data.messages.length,0);
    const report=await expect('/api/reports','POST',{listing_id:l.data.id,reason:'Test report'},buyer.cookie,201);
    await expect('/api/reports/'+report.data.id+'/resolve','PATCH',{action:'dismiss'},admin.cookie,200);
    await expect('/api/reservations/'+r.data.id+'/status','PATCH',{status:'completed'},seller.cookie,200);
    await expect('/api/listings/'+l.data.id,'DELETE',undefined,seller.cookie,200);
    assert.equal((await req('/api/bootstrap','GET',undefined,buyer.cookie)).data.reservations.find(x=>x.id===r.data.id).status,'completed');
    await expect('/api/auth/logout','POST',{},buyer.cookie,200);
    assert.equal((await req('/api/auth/me','GET',undefined,buyer.cookie)).data.user,null);
    const cross=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://evil.example'},body:'{}'});assert.equal(cross.status,403);
  }finally{child.kill('SIGTERM');}
});
