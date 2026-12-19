import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { createStore } from '../server/store.js';

test('free email accounts, cross-device sign-in, subscriptions and paid-tier enforcement', async () => {
  process.env.ADMIN_TOKEN='test-account-owner-secret-123456';
  const store=createStore(':memory:'),server=createApp(store).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  const call=async(path,body,cookie,owner=false,method)=>{
    const response=await fetch(base+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...(owner?{Authorization:`Bearer ${process.env.ADMIN_TOKEN}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  try {
    const credentials={email:'Member@Example.com',password:'a-long-test-password'};
    assert.equal((await call('/member/signup',{...credentials,subscribed:false})).status,400);
    assert.equal((await call('/member/signup',{...credentials,subscribed:true,tier:'platinum'})).status,400);
    const signed=await call('/member/signup',{...credentials,subscribed:true});
    assert.equal(signed.status,201);assert.ok(signed.cookie.startsWith('lmtls_member='));
    const state=(await call('/member',null,signed.cookie)).data;
    assert.equal(state.member.tier,'basic');assert.equal(state.account.subscribed,true);
    assert.equal(state.account.email,'member@example.com');assert.equal(state.account.password,undefined);
    assert.equal((await call('/member/signup',{...credentials,subscribed:true})).status,409);
    assert.equal((await call('/member/login',{...credentials,password:'wrong-test-password'})).status,401);
    const second=await call('/member/login',{...credentials,email:'member@example.com'});
    assert.equal(second.status,200);assert.equal((await call('/member',null,second.cookie)).data.member.id,state.member.id);
    const paid={name:'Gold',price:'CAD 10 / month',benefits:['Gold member specials'],active:true,paymentUrl:'https://example.com/pay'};
    assert.equal((await call('/admin/membership-tiers/gold',paid,null,true,'PUT')).status,200);
    assert.equal((await call('/admin/membership-tiers/platinum',{...paid,paymentUrl:'javascript:alert(1)'},null,true,'PUT')).status,400);
    const expires=new Date(Date.now()+86400000).toISOString();
    await call('/admin/members/offers',{title:'Gold-only special',terms:'Only for active Gold and Platinum members.',game:'member',threshold:0,active:true,expires,minimumTier:'gold'},null,true);
    assert.equal((await call('/member',null,signed.cookie)).data.offers.length,0);
    const payment={tier:'gold',expires,paymentReference:'verified-test-receipt',paymentVerified:true};
    const endpoint=`/admin/member-accounts/${state.member.id}/paid-access`;
    assert.equal((await call(endpoint,payment,signed.cookie)).status,401);
    assert.equal((await call(endpoint,{...payment,paymentVerified:false},null,true)).status,400);
    assert.equal((await call(endpoint,payment,null,true)).status,200);
    assert.equal((await call(endpoint,payment,null,true)).status,409);
    let member=(await call('/member',null,signed.cookie)).data;
    assert.equal(member.member.tier,'gold');assert.equal(member.offers.length,1);assert.equal(member.rewards.length,1);
    const reward=member.rewards[0].id;
    assert.equal((await call('/member/subscription',{subscribed:false},signed.cookie,false,'PATCH')).status,200);
    assert.equal((await call('/member',null,signed.cookie)).data.member.tier,'gold');
    store.db.prepare('UPDATE member_accounts SET paid_until=? WHERE id=?').run('2000-01-01T00:00:00.000Z',state.member.id);
    member=(await call('/member',null,signed.cookie)).data;
    assert.equal(member.member,null);assert.equal(member.account.tier,'basic');
    assert.equal((await call('/member/games',{type:'chess'},signed.cookie)).status,403);
    assert.equal((await call('/member/subscription',{subscribed:true},signed.cookie,false,'PATCH')).status,200);
    member=(await call('/member',null,signed.cookie)).data;
    assert.equal(member.member.tier,'basic');assert.equal(member.offers.length,0);
    assert.equal((await call(`/admin/members/rewards/${reward}/redeem`,{},null,true)).status,409);
    assert.equal((await call('/member/logout',{},second.cookie)).status,200);
    assert.equal((await call('/member',null,second.cookie)).data.account,null);
    assert.equal((await call('/member',null,signed.cookie)).data.account.id,state.member.id);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS count FROM member_email_consents').get().count,3);
  } finally {await new Promise(r=>server.close(r));store.db.close();delete process.env.ADMIN_TOKEN;}
});
