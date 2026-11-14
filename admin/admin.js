const $ = id => document.getElementById(id);
let rows = [];
const call = async (p, b) => {
  const r = await fetch(p, { method: b ? 'POST' : 'GET', headers: { 'x-admin-key': $('key').value, 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Error'); return j;
};
const show = m => { $('out').textContent = m; };
function draw() {
  const q = $('q').value.trim().toLowerCase();
  [['tp', true], ['tu', false]].forEach(([id, paid]) => {
    const tb = $(id); tb.textContent = '';
    const list = rows.filter(r => !!r.paid === paid && r.email.includes(q));
    $(id + 'n').textContent = list.length;
    list.forEach(r => {
      const tr = tb.insertRow();
      [r.email, r.joined, paid ? (r.paid_on || '-') : '', r.done + '/26'].forEach(v => { tr.insertCell().textContent = v; });
      const b = document.createElement('button');
      b.textContent = paid ? 'Mark not paid' : 'Mark PAID';
      b.onclick = () => set(r.email, !paid);
      tr.insertCell().appendChild(b);
    });
  });
}
async function load() { try { rows = await call('/api/admin/users'); draw(); show('Loaded ' + rows.length + ' accounts'); } catch (e) { show(e.message); } }
async function set(email, paid) {
  try { const j = await call('/api/admin/paid', { email, paid }); show(j.email + ' is now ' + (j.paid ? 'PAID' : 'not paid')); load(); }
  catch (e) { show(e.message); }
}
$('load').onclick = load; $('q').oninput = draw;
$('mp').onclick = () => set($('em').value, true); $('mu').onclick = () => set($('em').value, false);
