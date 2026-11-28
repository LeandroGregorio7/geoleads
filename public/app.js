const STORAGE_KEY = 'geosmart-prospecting-desk-v2';
const STATUSES = ['Novo prospect', 'Email pronto', 'Contato enviado', 'Respondeu', 'Reunião marcada', 'Sem interesse', 'Não contatar'];
const DEFAULT_OFFER = 'terceirização de geoprocessamento, classificação de uso e cobertura do solo, validação estatística, QGIS e GeoAI para consultorias ambientais e engenharia.';
const DEFAULT_KEYWORDS = ['geoprocessamento', 'licenciamento ambiental', 'QGIS', 'consultoria ambiental', 'engenharia ambiental', 'regularização fundiária', 'GeoAI'];
const SUBJECT = 'Parceria técnica em geoprocessamento ambiental — GeoSmart';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const escapeHtml = (v = '') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = (value = '') => { try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
const normalize = (v = '') => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
const today = () => new Date().toISOString().slice(0, 10);
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', {day:'2-digit', month:'short'}) : 'Sem data';
const state = { base: [], extra: [], saved: {}, query: '', status: '', channel: 'email', activeId: null, results: [], settings: {name:'Leandro Gregório', phone:''} };

async function init() {
  const response = await fetch('/data/prospects.json', {cache: 'no-store'});
  state.base = await response.json();
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  state.extra = stored.extra || [];
  state.saved = stored.saved || {};
  state.settings = {...state.settings, ...(stored.settings || {})};
  state.base = state.base.map(lead => ({...lead, ...(state.saved[lead.id] || {})}));
  bindEvents();
  seedSearch();
  renderAll();
}
function persist() {
  const changes = Object.fromEntries(allLeads().map(l => [l.id, {status:l.status, followup:l.followup || '', notes:l.notes || '', lastChannel:l.lastChannel || '', customMessage:l.customMessage || '', updatedAt:l.updatedAt || ''}]));
  localStorage.setItem(STORAGE_KEY, JSON.stringify({saved:changes, extra:state.extra, settings:state.settings}));
}
function allLeads() { return [...state.base, ...state.extra]; }
function savedLeads() { return allLeads().filter(l => state.saved[l.id] || l.isSaved || state.extra.some(x => x.id === l.id)); }
function leadById(id) { return allLeads().find(l => l.id === id); }
function seedSearch() { $('#offer-input').value = DEFAULT_OFFER; $('#keywords-input').value = DEFAULT_KEYWORDS.join(', '); $('#location-input').value = 'Brasil'; runSearch(); }
function tokenize(text) { return [...new Set(normalize(text).split(/[^a-z0-9]+/).filter(t => t.length > 2))]; }
function scoreLead(lead, offer, keywords, location, sector) {
  const text = normalize([lead.company, lead.region, lead.category, lead.decisionMaker, lead.notes].join(' '));
  const terms = [...new Set([...tokenize(offer), ...keywords.flatMap(tokenize)])];
  const matched = terms.filter(term => text.includes(term));
  let score = Math.min(74, Math.round((matched.length / Math.max(terms.length, 4)) * 100));
  if (location && normalize(lead.region).includes(normalize(location))) score += 16;
  if (sector && normalize(lead.category).includes(normalize(sector))) score += 14;
  if (lead.email) score += 4;
  return {score: Math.min(99, score), matched: [...new Set(matched)].slice(0, 5)};
}
function runSearch() {
  const offer = $('#offer-input').value.trim();
  const keywords = $('#keywords-input').value.split(',').map(s => s.trim()).filter(Boolean);
  const location = $('#location-input').value.trim();
  const sector = $('#sector-input').value;
  state.results = allLeads().map(lead => ({lead, ...scoreLead(lead, offer, keywords, location, sector)})).sort((a,b) => b.score - a.score || a.lead.company.localeCompare(b.lead.company, 'pt-BR'));
  renderResults();
}
function suggestKeywords() {
  const text = normalize($('#offer-input').value);
  const suggestions = [...DEFAULT_KEYWORDS, ...(text.includes('clima') ? ['mudanças climáticas', 'LST', 'monitoramento territorial'] : []), ...(text.includes('minera') ? ['mineração', 'áreas contaminadas', 'monitoramento ambiental'] : []), ...(text.includes('agr') ? ['agricultura', 'uso do solo', 'sensoriamento remoto'] : [])];
  $('#keywords-input').value = [...new Set(suggestions)].join(', ');
  $('#suggestion-note').textContent = 'Sugestões aplicadas — revise antes de pesquisar.';
  showToast('Palavras-chave sugeridas a partir da sua oferta.');
}
function matchClass(score) { return score >= 70 ? 'strong' : score >= 40 ? 'medium' : 'low'; }
function renderResults() {
  const results = state.results;
  $('#result-count').textContent = results.length;
  $('#result-context').textContent = `${$('#location-input').value || 'Todas as regiões'} · ordenado por aderência`;
  $('#result-list').innerHTML = results.length ? results.slice(0, 30).map(({lead, score, matched}) => resultCard(lead, score, matched)).join('') : emptyState('Nenhum registro encontrado', 'Tente ampliar região ou revisar as palavras-chave.');
}
function resultCard(lead, score, matched) {
  const saved = savedLeads().some(l => l.id === lead.id);
  return `<article class="result-card"><div class="score-badge ${matchClass(score)}"><strong>${score}</strong><small>match</small></div><div class="result-main"><div class="result-title"><h3>${escapeHtml(lead.company)}</h3><span class="pill">${escapeHtml(lead.category || 'Setor não informado')}</span></div><p>${escapeHtml(lead.region || 'Região não informada')} · ${escapeHtml(lead.decisionMaker || 'Decisor não identificado')}</p><div class="match-reasons">${matched.length ? matched.map(t => `<span>✓ ${escapeHtml(t)}</span>`).join('') : '<span>△ Poucos sinais na base</span>'}</div></div><div class="result-actions"><button class="button button-ghost" data-open-id="${escapeHtml(lead.id)}">Ver ficha</button>${saved ? '<span class="saved-label">✓ Na carteira</span>' : `<button class="button button-primary" data-save-id="${escapeHtml(lead.id)}">Salvar</button>`}</div></article>`;
}
function renderAll() { renderStats(); renderHome(); renderPortfolio(); renderFollowups(); updateNav(); }
function renderStats() { const leads = savedLeads(); $('#stat-total').textContent = leads.length; $('#stat-match').textContent = state.results.filter(r => leads.some(l => l.id === r.lead.id) && r.score >= 70).length; $('#stat-followups').textContent = leads.filter(l => l.followup).length; $('#stat-whatsapp').textContent = leads.filter(l => l.whatsappNumber).length; }
function renderHome() { const leads = savedLeads().map(l => ({lead:l, ...scoreLead(l, DEFAULT_OFFER, DEFAULT_KEYWORDS, '', '')})).sort((a,b) => b.score - a.score).slice(0, 4); $('#home-list').innerHTML = leads.length ? leads.map(({lead,score}) => `<button class="mini-row" data-open-id="${escapeHtml(lead.id)}"><span class="mini-company"><b>${escapeHtml(lead.company)}</b><small>${escapeHtml(lead.region || 'Região não informada')}</small></span><span class="mini-match ${matchClass(score)}">${score}%</span><span class="mini-status">${escapeHtml(lead.status || 'Novo prospect')}</span><span>→</span></button>`).join('') : emptyState('Sua carteira ainda está vazia', 'Use Descobrir empresas para selecionar os primeiros prospects.'); }
function renderPortfolio() { const q = normalize(state.query); const rows = savedLeads().filter(l => (!q || normalize([l.company,l.category,l.region,l.email].join(' ')).includes(q)) && (!state.status || l.status === state.status)).map(l => ({lead:l, ...scoreLead(l, DEFAULT_OFFER, DEFAULT_KEYWORDS, '', '')})).sort((a,b) => b.score - a.score); $('#portfolio-body').innerHTML = rows.length ? rows.map(({lead,score}) => `<tr><td><b>${escapeHtml(lead.company)}</b><small>${escapeHtml(lead.category || 'Setor não informado')}</small></td><td><span class="mini-match ${matchClass(score)}">${score}%</span></td><td>${lead.whatsappNumber ? '<span class="channel whatsapp">WhatsApp</span>' : ''}${lead.email ? '<span class="channel email">Email</span>' : ''}</td><td><select class="inline-status" data-status-id="${escapeHtml(lead.id)}">${STATUSES.map(s => `<option ${s === lead.status ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}</select></td><td><button class="followup-button" data-edit-id="${escapeHtml(lead.id)}">${lead.followup ? dateLabel(lead.followup) : '+ definir data'}</button></td><td><button class="row-open" data-open-id="${escapeHtml(lead.id)}">Abrir ↗</button></td></tr>`).join('') : `<tr><td colspan="6">${emptyState('Nenhum prospect na carteira', 'Salve empresas nos resultados ou adicione uma ficha manual.')}</td></tr>`; }
function renderFollowups() { const leads = savedLeads().filter(l => l.followup).sort((a,b) => a.followup.localeCompare(b.followup)); const now = today(); const todayLeads = leads.filter(l => l.followup <= now); const later = leads.filter(l => l.followup > now); const noDate = savedLeads().filter(l => !l.followup); $('#today-list').innerHTML = todayLeads.length ? todayLeads.map(followCard).join('') : emptyState('Nada para hoje', 'Defina uma data na ficha de cada prospect.'); $('#later-list').innerHTML = later.length ? later.map(followCard).join('') : emptyState('Sem próximos retornos', 'Sua cadência futura aparecerá aqui.'); $('#nodate-list').innerHTML = noDate.length ? noDate.slice(0,8).map(followCard).join('') : emptyState('Carteira organizada', 'Todos os prospects têm uma data.'); $('#today-count').textContent = todayLeads.length; $('#later-count').textContent = later.length; $('#nodate-count').textContent = noDate.length; }
function followCard(lead) { return `<button class="follow-card" data-open-id="${escapeHtml(lead.id)}"><span class="follow-date">${lead.followup ? dateLabel(lead.followup) : '—'}</span><span><b>${escapeHtml(lead.company)}</b><small>${escapeHtml(lead.status || 'Novo prospect')} · ${escapeHtml(lead.lastChannel || 'Escolher canal')}</small></span><span>→</span></button>`; }
function updateNav() { $('#nav-count').textContent = savedLeads().length; }
function emptyState(title, sub) { return `<div class="empty-state"><b>${title}</b><span>${sub}</span></div>`; }
function saveLead(id) { const lead = leadById(id); if (!lead) return; lead.isSaved = true; if (!lead.status) lead.status = 'Novo prospect'; state.saved[id] = {status:lead.status}; persist(); renderAll(); renderResults(); showToast(`${lead.company} entrou na carteira.`); }
function openProspect(id) { const lead = leadById(id); if (!lead) return; state.activeId = id; $('#edit-id').value = lead.id; $('#dialog-title').textContent = lead.company; $('#form-company').value = lead.company || ''; $('#form-category').value = lead.category || ''; $('#form-region').value = lead.region || ''; $('#form-decision').value = lead.decisionMaker || ''; $('#form-email').value = lead.email || ''; $('#form-whatsapp').value = lead.whatsappNumber || ''; $('#form-website').value = lead.website || ''; $('#form-status').value = lead.status || 'Novo prospect'; $('#form-followup').value = lead.followup || ''; $('#form-notes').value = lead.notes || ''; $('#prospect-dialog').showModal(); }
function openNew() { state.activeId = null; $('#edit-id').value = ''; $('#dialog-title').textContent = 'Novo prospect'; $('#prospect-form').reset(); $('#form-status').value = 'Novo prospect'; $('#prospect-dialog').showModal(); }
function saveForm(e) { e.preventDefault(); const id = $('#edit-id').value || `manual-${Date.now()}`; const existing = leadById(id); const lead = {...(existing || {}), id, company:$('#form-company').value.trim(), category:$('#form-category').value.trim(), region:$('#form-region').value.trim(), decisionMaker:$('#form-decision').value.trim(), email:$('#form-email').value.trim(), whatsappNumber:$('#form-whatsapp').value.trim(), phone:$('#form-whatsapp').value.trim(), website:safeUrl($('#form-website').value.trim()), status:$('#form-status').value, followup:$('#form-followup').value, notes:$('#form-notes').value.trim(), isSaved:true, updatedAt:new Date().toISOString()}; if (!existing) state.extra.push(lead); else Object.assign(existing, lead); state.saved[id] = {status:lead.status, followup:lead.followup, notes:lead.notes, lastChannel:lead.lastChannel}; persist(); $('#prospect-dialog').close(); renderAll(); showToast('Ficha salva na carteira.'); }
function openMessage(id, channel) { const lead = leadById(id); if (!lead) return; state.activeId = id; state.channel = channel; $('#message-title').textContent = channel === 'email' ? `Email para ${lead.company}` : `WhatsApp para ${lead.company}`; $('#message-text').value = lead.customMessage || messageFor(lead); $$('.message-tabs button').forEach(b => b.classList.toggle('active', b.dataset.channel === channel)); $('#message-dialog').showModal(); }
function messageFor(lead) { return `Olá, ${lead.company}, tudo bem?\n\nSou ${state.settings.name || 'Leandro Gregório'}, geógrafo e desenvolvedor de soluções em GeoAI na GeoSmart. Apoio consultorias e empresas de engenharia em demandas de geoprocessamento, classificação de uso do solo e validação de dados, sem ampliar a equipe fixa.\n\nGostaria de conhecer o portfólio da ${lead.company} e apresentar como podemos atuar em parceria técnica. Podemos conversar em uma data conveniente?\n\nUm abraço,\n${state.settings.name || 'Leandro Gregório'}\nGeoSmart — https://geosmart.online` }
function openDraft() { const lead = leadById(state.activeId); const text = $('#message-text').value; lead.customMessage = text; lead.lastChannel = state.channel === 'email' ? 'Email' : 'WhatsApp'; lead.status = lead.status === 'Novo prospect' ? 'Email pronto' : lead.status; persist(); if (state.channel === 'email' && lead.email) window.location.href = `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(text)}`; else if (state.channel === 'whatsapp' && lead.whatsappNumber) window.open(`https://wa.me/${lead.whatsappNumber.replace(/\D/g,'')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); else showToast('Este prospect ainda não tem o canal preenchido.'); $('#message-dialog').close(); renderAll(); }
function exportCsv() { const rows = [['Empresa','Setor','Região','Email','WhatsApp','Status','Follow-up','Notas'], ...savedLeads().map(l => [l.company,l.category,l.region,l.email,l.whatsappNumber,l.status,l.followup,l.notes])]; const csv = '\ufeff' + rows.map(row => row.map(v => `"${String(v || '').replace(/"/g,'""')}"`).join(';')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'})); a.download = 'geosmart-carteira.csv'; a.click(); showToast('Carteira exportada.'); }
function bindEvents() { $$('.nav-link').forEach(link => link.addEventListener('click', () => navigate(link.dataset.view))); $$('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go))); $('#search-form').addEventListener('submit', e => { e.preventDefault(); runSearch(); }); $('#suggest-button').addEventListener('click', suggestKeywords); ['offer-input','keywords-input','location-input','sector-input'].forEach(id => $( '#'+id).addEventListener('input', runSearch)); $('#new-prospect').addEventListener('click', openNew); $('#portfolio-search').addEventListener('input', e => {state.query=e.target.value; renderPortfolio();}); $('#portfolio-status').addEventListener('change', e => {state.status=e.target.value; renderPortfolio();}); $('#export-button').addEventListener('click', exportCsv); $('#prospect-form').addEventListener('submit', saveForm); $('#dialog-email').addEventListener('click', () => { $('#prospect-dialog').close(); openMessage(state.activeId, 'email'); }); $('#dialog-whatsapp').addEventListener('click', () => { $('#prospect-dialog').close(); openMessage(state.activeId, 'whatsapp'); }); $('#open-message').addEventListener('click', openDraft); $('#settings-button').addEventListener('click', openSettings); $('#mobile-settings').addEventListener('click', openSettings); $('#settings-form').addEventListener('submit', saveSettings); document.addEventListener('click', e => { const close = e.target.closest('[data-close]'); if (close) $('#'+close.dataset.close).close(); const save = e.target.closest('[data-save-id]'); if (save) saveLead(save.dataset.saveId); const open = e.target.closest('[data-open-id]'); if (open) openProspect(open.dataset.openId); const edit = e.target.closest('[data-edit-id]'); if (edit) openProspect(edit.dataset.editId); const channel = e.target.closest('[data-channel]'); if (channel && state.activeId) openMessage(state.activeId, channel.dataset.channel); const status = e.target.closest('[data-status-id]'); if (status) { const lead=leadById(status.dataset.statusId); lead.status=status.value; persist(); renderAll(); showToast('Status atualizado.'); } const wa = e.target.closest('[data-wa-id]'); if (wa) openMessage(wa.dataset.waId, 'whatsapp'); const email = e.target.closest('[data-email-id]'); if (email) openMessage(email.dataset.emailId, 'email'); }); $('.notice-close').addEventListener('click', e => e.currentTarget.closest('.notice').remove()); }
function navigate(view) { $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`)); $$('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.view === view)); window.location.hash = view; }
function openSettings() { $('#settings-name').value=state.settings.name || ''; $('#settings-phone').value=state.settings.phone || ''; $('#settings-dialog').showModal(); }
function saveSettings(e) { e.preventDefault(); state.settings.name=$('#settings-name').value.trim(); state.settings.phone=$('#settings-phone').value.trim(); persist(); $('#settings-dialog').close(); showToast('Preferências salvas neste navegador.'); }
init().catch(error => { document.body.innerHTML = `<main class="fatal"><h1>Não foi possível carregar o painel</h1><p>${escapeHtml(error.message)}</p></main>`; });
