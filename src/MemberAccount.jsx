import { useEffect, useState } from 'react';

export function MembershipAccount({ status, api, refresh, onMembership }) {
  const [mode,setMode]=useState('signup'),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const run=async fn=>{if(busy)return;setBusy(true);setError('');try{await fn();await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}};
  return <section className="membership-account">
    {error&&<p role="alert">{error}</p>}
    {status.account ? <><h3>Your membership</h3><p>{status.account.email} · {status.account.tier}</p>{status.account.tier!=='basic'&&<p>Paid access until {new Date(status.account.paidUntil).toLocaleDateString()}</p>}
      <p>Email subscription: {status.account.subscribed?'Subscribed':'Unsubscribed'}</p>
      <button className="text-button" disabled={busy} onClick={()=>run(()=>api('/member/subscription',{subscribed:!status.account.subscribed},null,'PATCH'))}>{status.account.subscribed?'Unsubscribe from emails':'Subscribe and unlock free membership'}</button>
      <p className="notice">Basic membership is free with an email subscription. You can unsubscribe at any time; free lounge benefits pause. Paid access remains available until its expiry.</p>
      <button className="outline-button" disabled={busy} onClick={()=>run(async()=>{await api('/member/logout',{});onMembership(false);})}>Sign out</button>
    </> : !status.member && <><span className="eyebrow">BASIC MEMBERSHIP / FREE</span><h3>Your invitation starts here.</h3><p>Create an email account and subscribe to LMTLS emails for free lounge access, games and basic member specials.</p>
      <div className="phone-actions"><button aria-pressed={mode==='signup'} className="outline-button" onClick={()=>setMode('signup')}>Create account</button><button aria-pressed={mode==='login'} className="outline-button" onClick={()=>setMode('login')}>Sign in</button></div>
      <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>api('/member/'+mode,{email:f.get('email'),password:f.get('password'),...(mode==='signup'?{subscribed:f.get('subscribed')==='on'}:{})}));}}>
        <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required/></label><label>Password<input name="password" type="password" minLength={12} maxLength={128} autoComplete={mode==='signup'?'new-password':'current-password'} required/></label>
        {mode==='signup'&&<label className="checkbox"><input type="checkbox" name="subscribed" required/>I subscribe to LMTLS news, offers and member emails. I can unsubscribe at any time.</label>}
        <button className="gold-button full" disabled={busy}>{mode==='signup'?'Join free':'Sign in to membership'}</button>
      </form></>}
    <h3>Membership levels</h3>{status.tiers?.map(t=><article className="phone-offer" key={t.id}><span className="eyebrow">{t.id===status.member?.tier?'YOUR LEVEL':t.id}</span><h3>{t.name}</h3><strong>{t.price}</strong><ul>{t.benefits.map(b=><li key={b}>{b}</li>)}</ul>{t.id!=='basic'&&status.account&&t.id!==status.member?.tier&&(t.paymentUrl?<a href={t.paymentUrl} target="_blank" rel="noopener noreferrer" className="outline-button">View paid membership</a>:<p>Ask the team about upgrading.</p>)}</article>)}
    {!status.tiers?.some(t=>t.id!=='basic')&&<p className="notice">Paid membership levels will appear here once their prices and benefits are published.</p>}
    {status.tiers?.some(t=>t.id!=='basic')&&<p className="notice">Use your account email when paying. Staff confirm payment and activate the paid term; opening a payment page does not grant access.</p>}
  </section>;
}

export function MembershipAdmin({ token, api }) {
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const refresh=()=>api('/admin/member-accounts',null,token).then(setData);
  useEffect(()=>{refresh().catch(e=>setError(e.message));},[token]);
  const run=async fn=>{if(busy)return;setBusy(true);setError('');try{await fn();await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}};
  return <section className="member-admin"><h3>Free accounts & paid levels</h3>{error&&<p role="alert">{error}</p>}
    <p>Basic is free with email subscription. Publish paid levels with your approved pricing and benefits. Higher levels also qualify for lower-level specials.</p>
    {data?.tiers.map(t=><form key={JSON.stringify(t)} className="phone-offer" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>api('/admin/membership-tiers/'+t.id,{name:f.get('name'),price:f.get('price'),benefits:f.get('benefits').split('\n').map(v=>v.trim()).filter(Boolean),active:f.get('active')==='on',paymentUrl:f.get('paymentUrl')},token,'PUT'));}}>
      <h4>{t.id}</h4><label>Level name<input name="name" defaultValue={t.name} required minLength={2} maxLength={60}/></label><label>Price, currency and billing interval<input name="price" defaultValue={t.price} placeholder="Set your price and monthly or annual term" readOnly={t.id==='basic'} maxLength={100}/></label><label>Benefits (one per line)<textarea name="benefits" defaultValue={t.benefits.join('\n')}/></label><label>Hosted payment link<input name="paymentUrl" type="url" defaultValue={t.paymentUrl} readOnly={t.id==='basic'}/></label><label className="checkbox"><input name="active" type="checkbox" defaultChecked={t.active} disabled={t.id==='basic'}/>Published</label><button className="outline-button" disabled={busy}>Save {t.id} level</button>
    </form>)}
    <h4>Member accounts & email subscribers</h4><p className="notice">Subscription choices are saved here. Mailing-platform delivery, email verification and password-reset email are not connected yet.</p>
    {data?.accounts.map(a=><article key={a.id} className="phone-offer"><strong>{a.email}</strong><p>{a.tier} · {a.subscribed?'Subscribed':'Unsubscribed'}{a.paidUntil?` · Paid term ends ${new Date(a.paidUntil).toLocaleDateString()}`:''}</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>api(`/admin/member-accounts/${a.id}/paid-access`,{tier:f.get('tier'),expires:new Date(f.get('expires')).toISOString(),paymentReference:f.get('reference'),paymentVerified:f.get('verified')==='on'},token));}}>
      <label>Paid level<select name="tier"><option value="gold">Gold level</option><option value="platinum">Platinum level</option></select></label><label>Access expires<input type="datetime-local" name="expires" required/></label><label>Verified payment reference<input name="reference" minLength={3} maxLength={200} required/></label><label className="checkbox"><input name="verified" type="checkbox" required/>I verified this payment with the payment provider.</label><button className="outline-button" disabled={busy}>Activate paid term</button>
    </form>{a.tier!=='basic'&&<button className="text-button" disabled={busy} onClick={()=>run(()=>api(`/admin/member-accounts/${a.id}/paid-access`,null,token,'DELETE'))}>End paid access</button>}</article>)}
  </section>;
}
