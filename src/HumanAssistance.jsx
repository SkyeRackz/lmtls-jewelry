import { useEffect, useRef, useState } from 'react';

async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;
}
export default function HumanAssistance({ ownerToken = null, productId }) {
  const [items, setItems] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const requestKey = useRef(crypto.randomUUID());
  const headers = ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {};
  const refresh = () => request(ownerToken ? '/admin/assistance' : '/assistance', { headers }).then(setItems);
  useEffect(() => {
    let alive = true, timer;
    const controller = new AbortController();
    const load = async () => {
      try { const rows = await request(ownerToken ? '/admin/assistance' : '/assistance', { headers, signal: controller.signal }); if (alive) setItems(rows); }
      catch (e) { if (alive) setError(e.message); }
      finally { if (alive) timer = setTimeout(load, 10000); }
    };
    load(); return () => { alive = false; clearTimeout(timer); controller.abort(); };
  }, [ownerToken]);
  const update = async (id, status, reply = '') => {
    setBusy(true); setError('');
    try { await request(`/admin/assistance/${id}`, { method: 'PATCH', headers, body: JSON.stringify({ reply, status }) }); await refresh(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return <section aria-label="Human assistance queue"><p className="intro">{ownerToken ? 'Accept, reply to, or close customer requests. Customers see updates in their assistance panel.' : 'Send a request to the team. Your request is saved before notifications are attempted. Keep this panel open for staff replies.'}</p>
    {!ownerToken && <form onSubmit={async e => {
      e.preventDefault(); if (busy) return;
      const form = e.currentTarget, data = new FormData(form); setBusy(true); setError('');
      try {
        await request('/assistance', { method: 'POST', body: JSON.stringify({ message: data.get('message'), email: data.get('email'), consent: data.get('consent') === 'on', productId, requestKey: requestKey.current }) });
        await refresh(); requestKey.current = crypto.randomUUID(); form.reset();
      } catch (err) { setError(err.message); } finally { setBusy(false); }
    }}><label>How can a person help?<textarea name="message" minLength={3} maxLength={2000} required/></label><label>Email (optional)<input type="email" name="email"/></label><label className="checkbox"><input type="checkbox" name="consent" required/>I agree to save this request and any contact details for owner assistance.</label><button className="gold-button full" disabled={busy}>Request human assistance</button></form>}
    {error && <p role="alert">{error}</p>}
    <div aria-live="polite">{items.map(item => <article className="request-card" key={item.id}>
      <span className="eyebrow">{item.status}</span><p>{item.message}</p>
      <small>{new Date(item.created).toLocaleString()} · {item.id}{item.productId && ` · ${item.productId}`}</small>
      <p className="notice">Owner queue: saved. Email: {item.delivery?.email || 'not_configured'}. External alert: {item.delivery?.webhook || 'not_configured'}.</p>
      {item.status === 'accepted' && <p>A staff member accepted your request. Await their response here.</p>}
      {ownerToken && <small>{item.email || 'No email supplied'}</small>}
      {item.reply && <p><strong>Owner response:</strong> {item.reply}</p>}
      {ownerToken ? <><div className="capture-actions"><button disabled={busy || item.status !== 'waiting'} onClick={() => update(item.id, 'accepted', item.reply)}>Accept request</button><button disabled={busy || item.status === 'closed'} onClick={() => update(item.id, 'closed', item.reply)}>Close request</button></div><form onSubmit={e => { e.preventDefault(); update(item.id, 'answered', new FormData(e.currentTarget).get('reply')); }}><label>Reply<textarea name="reply" required minLength={1} maxLength={4000} defaultValue={item.reply}/></label><button disabled={busy} className="outline-button">Send reply to customer panel</button></form></> : <button className="text-button" onClick={async () => { try { await request(`/assistance/${item.id}`, { method: 'DELETE' }); await refresh(); } catch (err) { setError(err.message); } }}>Delete request and contact details</button>}
    </article>)}</div>
  </section>;
}
