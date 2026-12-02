const SUPABASE_URL = 'https://keehqeendyxsanckhbtc.supabase.co/rest/v1/';
const SUPABASE_KEY = 'sb_publishable_nGIMG0Vbf50FCT15Vx0jOw_MjHEr8J4';

function mountPulse(root) {
 const tabs = root.querySelector('.pm-tabs'), drawing = root.querySelector('.pm-drawing');
 const form = root.querySelector('[data-quiz]'), el = key => form.querySelector(key);
 const types = {
  'Кухня':['Прямая кухня','Угловая кухня','Кухня с островом'],
  'Гостиная':['ТВ-зона','Библиотека','Система хранения'],
  'Спальня':['Встроенный шкаф','Гардеробная','Комплект вокруг кровати'],
  'Несколько помещений':['Кухня и гостиная','Гостиная и спальня','Индивидуальный комплект']
 };
 let step=0,room='',item='';
 const changes=new AbortController(), opts={signal:changes.signal};
 tabs.addEventListener('click', e=>{
  const b=e.target.closest('button');if(!b)return;
  const name=b.textContent;drawing.dataset.room=name;drawing.setAttribute('aria-label','Эскиз — '+name);
  root.querySelector('[data-caption]').textContent=name;
  for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab===b));
 },opts);
 function render(){
  el('[data-counter]').textContent=(step+1)+' / 3';
  el('[data-question]').textContent=['Для какого помещения?','Что хотите заказать?',room+' · '+item][step];
  el('[data-feedback]').textContent='';
  el('[data-contact]').hidden=step!==2;el('[data-back]').hidden=step===0;
  el('.pm-send').hidden=step!==2;
  const choices=step===0?Object.keys(types):step===1?[...types[room],'Нужна помощь с выбором']:[];
  el('[data-options]').replaceChildren(...choices.map(label=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=()=>{if(step===0)room=label;else item=label;step++;render();focusQuestion()};return b;
  }));
 }
 function focusQuestion(){const h=el('[data-question]');h.tabIndex=-1;h.focus({preventScroll:true})}
 el('[data-back]').addEventListener('click',()=>{if(step>0){step--;render();focusQuestion()}},opts);


 form.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = el('.pm-send');
  if (step !== 2 || submit.disabled || !form.reportValidity()) return;
  const phone = form.elements.phone.value.trim();
  const email = form.elements.email.value.trim();
  const feedback = el('[data-feedback]');
  if (!/^[+0-9(). -]{5,35}$/.test(phone) || phone.replace(/\D/g, '').length < 5) {
   feedback.textContent = 'Укажите телефон с минимум пятью цифрами.';
   form.elements.phone.focus();
   return;
  }
  submit.disabled = true;
  el('[data-back]').disabled = true;
  submit.textContent = 'Отправляем…';
  try {
   await request('/rest/v1/pulse_mebel_requests', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({room, item, phone, email})
   });
   form.reset();
   step = 0;
   render();
   focusQuestion();
   feedback.textContent = 'Заявка отправлена.';
  } catch (error) {
   feedback.textContent = error.message === 'config' ? 'Отправка заявок ещё не настроена.' : 'Не удалось отправить заявку. Попробуйте ещё раз.';
  } finally {
   submit.disabled = false;
   el('[data-back]').disabled = false;
   submit.textContent = 'Отправить заявку';
  }
 }, opts);
 render();
}

async function request(path, options = {}, token) {
 if (SUPABASE_URL === 'https://YOUR_PROJECT.supabase.co' || !SUPABASE_KEY.startsWith('sb_publishable_')) throw Error('config');
 const headers = {apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...options.headers};
 if (token) headers.Authorization = 'Bearer ' + token;
 const response = await fetch(SUPABASE_URL.replace(/\/$/, '') + path, {...options, headers});
 if (!response.ok) throw Error('request');
 const body = await response.text();
 return body ? JSON.parse(body) : null;
}

function mountAdmin(form) {
 let activeToken;
 const status = document.querySelector('[data-admin-status]');
 const container = document.querySelector('[data-requests]');
 const logout = document.querySelector('[data-admin-logout]');
 const submit = form.querySelector('button[type="submit"]');
 form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  status.textContent = 'Проверяем доступ…';
  let token;
  try {
   const session = await request('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({email: form.elements.email.value.trim(), password: form.elements.password.value})
   });
   token = session.access_token;
   if (!await request('/rest/v1/rpc/pulse_mebel_is_admin', {method: 'POST', body: '{}'}, token)) {
    status.textContent = 'У этой учётной записи нет доступа к заявкам.';
    return;
   }
   const records = await request('/rest/v1/pulse_mebel_requests?select=room,item,phone,email,created_at&order=created_at.desc&limit=100', {}, token);
   for (const record of records) {
    const article = document.createElement('article');
    const title = document.createElement('h2');
    const contact = document.createElement('p');
    const date = document.createElement('p');
    title.textContent = record.room + ' · ' + record.item;
    contact.textContent = record.phone + ' · ' + record.email;
    date.textContent = new Date(record.created_at).toLocaleString('ru-RU');
    article.append(title, contact, date);
    container.append(article);
   }
   status.textContent = records.length ? 'Показано заявок: ' + records.length : 'Заявок пока нет.';
   activeToken = token;
   form.hidden = true;
   logout.hidden = false;
  } catch (error) {
   status.textContent = error.message === 'config' ? 'Supabase ещё не настроен.' : 'Не удалось войти или загрузить заявки.';
  } finally {
   form.reset();
   submit.disabled = false;
  }
 });
 logout.addEventListener('click', async () => {
  const token = activeToken;
  activeToken = undefined;
  container.replaceChildren();
  form.hidden = false;
  logout.hidden = true;
  status.textContent = 'Вы вышли.';
  form.elements.email.focus();
  submit.disabled = true;
  try { await request('/auth/v1/logout?scope=local', {method:'POST'}, token); }
  catch { status.textContent = 'Список закрыт. Сервер не подтвердил завершение сеанса.'; }
  finally { submit.disabled = false; }
 });
}

if (document.querySelector('[data-quiz]')) mountPulse(document.body);
const adminForm = document.querySelector('[data-admin-login]');
if (adminForm) mountAdmin(adminForm);
