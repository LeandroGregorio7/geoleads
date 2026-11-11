const STORAGE_KEY = 'geosmart-prospects-v1';
const SUBJECT = 'Parceria técnica em geoprocessamento ambiental — GeoAI/QGIS';
const STATUSES = ['Email enviado', 'Respondeu', 'Reunião marcada', 'Sem interesse', 'Não contatar', 'Novo prospect'];
const DEFAULT_MESSAGE = (company) => `Olá, ${company}, tudo bem?\n\nSou o Dr. Leandro Gregório, geógrafo e doutor em Geografia pela UnB, desenvolvedor de soluções geoespaciais na GeoSmart. Em projetos de licenciamento e estudos ambientais, a classificação de uso e cobertura do solo e a validação estatística podem consumir bastante tempo da equipe técnica.\n\nDesenvolvi ferramentas próprias para QGIS (Smart OBIA + BARU Validator) que automatizam etapas de classificação e geram métricas e relatórios de validação auditáveis a partir de amostras de referência. Também desenvolvi o Smart15, que roda no GeoLibre e é registrado no INPI, e o LST Super Resolution, uma solução web que utiliza IA em aplicações ambientais e climáticas.\n\nAtuo em parceria técnica (subcontratação) com consultorias para apoiar demandas de geoprocessamento sem ampliar a equipe fixa. Gostaria de apresentar melhor os serviços da GeoSmart e conhecer o portfólio da ${company}. Você teria disponibilidade para uma conversa em uma data conveniente?\n\nUm abraço,\nLeandro Gregório\nGeoSmart — https://geosmart.online\nLinkedIn — https://www.linkedin.com/in/leandrogregoriogeo/`;

const state = { leads: [], extra: [], query: '', region: '', status: '', confidence: '', category: '', onlyWhatsapp: false, activeId: null, toastTimer: null };
const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = (value = '') => {
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; }
  catch { return ''; }
};
const slugify = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

async function init() {
  try {
    const response = await fetch('/data/prospects.json', {cache: 'no-store'});
    if (!response.ok) throw new Error('Não foi possível carregar os contatos.');
    const base = await response.json();
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const savedById = stored.byId || {};
    state.leads = base.map((lead) => ({...lead, ...(savedById[lead.id] || {})}));
    state.extra = Array.isArray(stored.extra) ? stored.extra : [];
    populateFilters();
    bindEvents();
    render();
  } catch (error) {
    $('#prospects-body').innerHTML = `<tr><td colspan="6" class="empty-cell">${escapeHtml(error.message)} Atualize a página para tentar novamente.</td></tr>`;
  }
}

function persist() {
  const byId = Object.fromEntries(state.leads.map((lead) => [lead.id, {
    status: lead.status, firstContactSent: Boolean(lead.firstContactSent), firstContactDate: lead.firstContactDate || '',
    customMessage: lead.customMessage || '', updatedAt: lead.updatedAt || ''
  }]));
  localStorage.setItem(STORAGE_KEY, JSON.stringify({byId, extra: state.extra}));
}

function populateFilters() {
  const regions = [...new Set([...state.leads, ...state.extra].map((lead) => lead.region).filter(Boolean))].sort((a,b) => a.localeCompare(b,'pt-BR'));
  $('#region-filter').innerHTML = '<option value="">Todas as regiões</option>' + regions.map((region) => `<option value="${escapeHtml(region)}">${escapeHtml(region)}</option>`).join('');
  const categories = [...new Set([...state.leads, ...state.extra].map((lead) => lead.category).filter(Boolean))].sort((a,b) => a.localeCompare(b,'pt-BR'));
  $('#category-filter').innerHTML = '<option value="">Todas as categorias</option>' + categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  $('#status-filter').innerHTML = '<option value="">Todos os status</option>' + STATUSES.map((status) => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join('');
}

function getAll() { return [...state.leads, ...state.extra]; }
function getVisible() {
  return getAll().filter((lead) => {
    const q = state.query.toLocaleLowerCase('pt-BR');
    const haystack = [lead.company, lead.region, lead.category, lead.decisionMaker, lead.email].join(' ').toLocaleLowerCase('pt-BR');
    const conf = String(lead.confidence || '').toLocaleLowerCase('pt-BR');
    return (!q || haystack.includes(q)) && (!state.region || lead.region === state.region) && (!state.category || lead.category === state.category) &&
      (!state.status || lead.status === state.status) && (!state.confidence || conf.includes(state.confidence)) &&
      (!state.onlyWhatsapp || lead.whatsappConfirmed === true);
  }).sort((a,b) => a.company.localeCompare(b.company,'pt-BR'));
}

function render() {
  const all = getAll();
  const visible = getVisible();
  const sent = all.filter((lead) => lead.firstContactSent || lead.status === 'Email enviado' || lead.status === 'Respondeu' || lead.status === 'Reunião marcada' || lead.status === 'Sem interesse' || lead.status === 'Não contatar').length;
  const waiting = all.filter((lead) => lead.status === 'Email enviado').length;
  const whatsapp = all.filter((lead) => lead.whatsappConfirmed && lead.whatsappNumber).length;
  $('#metric-total').textContent = all.length;
  $('#metric-sent').textContent = sent;
  $('#metric-waiting').textContent = waiting;
  $('#metric-engaged').textContent = all.filter((lead) => lead.status === 'Respondeu' || lead.status === 'Reunião marcada').length;
  $('#metric-whatsapp').textContent = whatsapp;
  $('#visible-count').textContent = visible.length;
  $('#table-summary').textContent = `Mostrando ${visible.length} de ${all.length} empresas`;
  const body = $('#prospects-body');
  if (!visible.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">Nenhum prospect encontrado com esses filtros.</td></tr>';
    return;
  }
  body.innerHTML = visible.map((lead) => {
    const dm = lead.decisionMaker && !/não identificado/i.test(lead.decisionMaker) ? lead.decisionMaker : 'Não identificado';
    const statusOptions = STATUSES.map((status) => `<option value="${escapeHtml(status)}" ${lead.status === status ? 'selected' : ''}>${escapeHtml(status)}</option>`).join('');
    const whatsappTag = lead.whatsappConfirmed && lead.whatsappNumber ? '<span class="tag whatsapp">WhatsApp</span>' : '<span class="tag unverified">WhatsApp incerto</span>';
    return `<tr>
      <td class="company-cell"><span class="company-name">${escapeHtml(lead.company)}</span><span class="company-category">${escapeHtml(lead.category || 'Categoria não informada')}</span></td>
      <td class="region-cell">${escapeHtml(lead.region || '—')}</td>
      <td class="decision-cell">${escapeHtml(dm)}</td>
      <td><div class="channel-tags"><span class="tag email">Email</span>${whatsappTag}</div></td>
      <td><select class="status-select" data-status-id="${escapeHtml(lead.id)}" aria-label="Status de ${escapeHtml(lead.company)}">${statusOptions}</select></td>
      <td><button type="button" class="row-action" data-open-id="${escapeHtml(lead.id)}">Detalhes ↗</button></td>
    </tr>`;
  }).join('');
}

function byId(id) { return getAll().find((lead) => lead.id === id); }
function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}
function asLink(url, label) {
  const safe = safeUrl(url);
  return safe ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label || safe)}</a>` : '—';
}
function isLowConfidence(note = '') { return /baixa/i.test(note); }
function compose(lead) { return lead.customMessage || DEFAULT_MESSAGE(lead.company); }

function openDetails(id) {
  const lead = byId(id); if (!lead) return;
  state.activeId = id;
  const whatsapp = lead.whatsappConfirmed && lead.whatsappNumber ? lead.whatsappNumber.replace(/\D/g, '') : '';
  const sources = (lead.evidence || []).map((url) => {
    const safe = safeUrl(url); return safe ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${escapeHtml(new URL(safe).hostname)} ↗</a>` : '';
  }).filter(Boolean).join('');
  const detail = $('#detail-content');
  detail.innerHTML = `
    <div class="detail-header"><div><p class="eyebrow">Ficha do prospect · ${escapeHtml(lead.region || '')}</p><h2>${escapeHtml(lead.company)}</h2><p>${escapeHtml(lead.category || 'Categoria não informada')}</p></div><select class="status-select detail-status" data-status-id="${escapeHtml(lead.id)}" aria-label="Status de ${escapeHtml(lead.company)}">${STATUSES.map((s) => `<option ${s === lead.status ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}</select></div>
    <div class="detail-grid">
      <div class="detail-item"><span class="detail-label">Decisor público</span><div class="detail-value">${escapeHtml(lead.decisionMaker || 'Não identificado publicamente')}</div></div>
      <div class="detail-item"><span class="detail-label">Confiança da pesquisa</span><div class="detail-value">${escapeHtml(lead.confidence || 'Não informada')}</div></div>
      <div class="detail-item"><span class="detail-label">Email comercial</span><div class="detail-value">${lead.email ? `<a href="mailto:${escapeHtml(lead.email)}">${escapeHtml(lead.email)}</a>` : 'Não localizado'}</div></div>
      <div class="detail-item"><span class="detail-label">Telefone / WhatsApp</span><div class="detail-value">${escapeHtml(lead.phone || 'Não localizado')}<br>${lead.whatsappConfirmed ? 'WhatsApp empresarial confirmado' : 'WhatsApp não confirmado; tratar como telefone'}</div></div>
      <div class="detail-item"><span class="detail-label">Site</span><div class="detail-value">${asLink(lead.website, lead.website || '')}</div></div>
      <div class="detail-item"><span class="detail-label">Página de contato</span><div class="detail-value">${asLink(lead.contactPage, lead.contactPage || '')}</div></div>
      <div class="detail-item"><span class="detail-label">Primeiro contato</span><div class="detail-value">${lead.firstContactSent ? `Email enviado · ${escapeHtml(lead.firstContactDate || 'data não informada')}` : 'Ainda não contatado'}</div></div>
      <div class="detail-item"><span class="detail-label">Qualidade do registro</span><div class="detail-value">${isLowConfidence(lead.confidence) ? 'Conferir telefone e dados antes de novo contato.' : 'Dados obtidos em fontes comerciais públicas; confira antes de uma nova abordagem.'}</div></div>
    </div>
    <section class="sources-section"><h3>Fontes públicas</h3><div class="source-links">${sources || '<span class="detail-value">Nenhuma URL cadastrada</span>'}</div></section>
    <section class="message-section"><div class="message-header"><h3>Mensagem personalizada</h3><span class="tag">Rascunho para revisão</span></div><p class="message-note">Não use promessa de 99% de acurácia ou de demonstração em 15 minutos. O primeiro email desta campanha já foi enviado.</p><textarea class="message-editor" id="message-editor" aria-label="Editar mensagem para ${escapeHtml(lead.company)}">${escapeHtml(compose(lead))}</textarea>
      <div class="message-actions"><button class="button button-secondary" type="button" id="copy-message">Copiar mensagem</button><a class="button button-primary ${lead.status === 'Não contatar' || !lead.email ? 'button-disabled' : ''}" id="email-draft" href="${lead.email && lead.status !== 'Não contatar' ? `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(compose(lead))}` : '#'}">Abrir rascunho de email</a><a class="button button-secondary ${whatsapp && lead.status !== 'Não contatar' ? '' : 'button-disabled'}" id="whatsapp-draft" href="${whatsapp && lead.status !== 'Não contatar' ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(compose(lead))}` : '#'}" target="_blank" rel="noopener noreferrer">WhatsApp ${whatsapp ? '↗' : 'não confirmado'}</a></div>
    </section>`;
  $('#detail-dialog').showModal();
  $('#message-editor').addEventListener('input', (event) => {
    lead.customMessage = event.target.value; lead.updatedAt = new Date().toISOString(); persist();
    const email = $('#email-draft');
    if (email && lead.email && lead.status !== 'Não contatar') email.href = `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(event.target.value)}`;
    const waLink = $('#whatsapp-draft');
    if (waLink && whatsapp && lead.status !== 'Não contatar') waLink.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(event.target.value)}`;
  });
}

function bindEvents() {
  $('#search-input').addEventListener('input', (event) => {state.query = event.target.value.trim(); render();});
  $('#region-filter').addEventListener('change', (event) => {state.region = event.target.value; render();});
  $('#category-filter').addEventListener('change', (event) => {state.category = event.target.value; render();});
  $('#status-filter').addEventListener('change', (event) => {state.status = event.target.value; render();});
  $('#confidence-filter').addEventListener('change', (event) => {state.confidence = event.target.value; render();});
  $('#whatsapp-filter').addEventListener('change', (event) => {state.onlyWhatsapp = event.target.checked; render();});
  $('#clear-filters').addEventListener('click', () => {
    state.query = ''; state.region = ''; state.category = ''; state.status = ''; state.confidence = ''; state.onlyWhatsapp = false;
    $('#search-input').value = ''; $('#region-filter').value = ''; $('#category-filter').value = ''; $('#status-filter').value = ''; $('#confidence-filter').value = ''; $('#whatsapp-filter').checked = false; render();
  });
  $('#prospects-body').addEventListener('click', (event) => {const button = event.target.closest('[data-open-id]'); if (button) openDetails(button.dataset.openId);});
  document.addEventListener('change', (event) => {
    const select = event.target.closest('[data-status-id]'); if (!select) return;
    const lead = byId(select.dataset.statusId); if (!lead) return;
    lead.status = select.value; lead.updatedAt = new Date().toISOString();
    if (['Email enviado', 'Respondeu', 'Reunião marcada'].includes(lead.status)) {
      lead.firstContactSent = true;
      if (!lead.firstContactDate) lead.firstContactDate = new Date().toLocaleDateString('en-CA');
    }
    persist(); render();
    if ($('#detail-dialog').open && state.activeId === lead.id) openDetails(lead.id);
    showToast(`Status de ${lead.company} atualizado.`);
  });
  $('#detail-content').addEventListener('click', async (event) => {
    if (event.target.id === 'copy-message') {
      const text = $('#message-editor').value;
      try { await navigator.clipboard.writeText(text); showToast('Mensagem copiada para a área de transferência.'); }
      catch { $('#message-editor').select(); showToast('Selecione e copie o texto da mensagem.'); }
    }
  });
  $('#add-lead-button').addEventListener('click', () => $('#add-dialog').showModal());
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => $(`#${button.dataset.close}`).close()));
  $('#add-form').addEventListener('submit', (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const company = String(form.get('company')).trim();
    const whatsappConfirmed = form.get('whatsappConfirmed') === 'true';
    const whatsappNumber = String(form.get('whatsappNumber') || '').trim();
    if (whatsappConfirmed && !whatsappNumber.replace(/\D/g, '')) { showToast('Informe o número antes de confirmar o canal WhatsApp.'); return; }
    const lead = {
      id: `novo-${slugify(company)}-${Date.now()}`, company, region: String(form.get('region')), category: String(form.get('category')).trim(),
      decisionMaker: String(form.get('decisionMaker') || '').trim(), email: String(form.get('email') || '').trim(), phone: String(form.get('phone') || '').trim(),
      whatsappConfirmed, whatsappNumber, website: safeUrl(String(form.get('website') || '')),
      contactPage: '', confidence: 'Baixa — dados adicionados manualmente; verificar antes do contato.', evidence: [], status: 'Novo prospect', firstContactSent: false, firstContactDate: ''
    };
    state.extra.push(lead); persist(); populateFilters(); render(); event.currentTarget.reset(); $('#add-dialog').close(); showToast(`${company} adicionado à carteira.`);
  });
  $('#export-button').addEventListener('click', exportCsv);
}

function csvCell(value) { return `"${String(value ?? '').replace(/"/g,'""')}"`; }
function exportCsv() {
  const columns = ['Empresa','Região','Categoria','Decisor público','Email','Telefone','Número WhatsApp','WhatsApp confirmado','Status','Primeiro contato enviado','Data do primeiro contato','Confiança','Site','Página de contato','Fontes de evidência'];
  const rows = getVisible().map((lead) => [lead.company,lead.region,lead.category,lead.decisionMaker,lead.email,lead.phone,lead.whatsappNumber,lead.whatsappConfirmed?'Sim':'Não confirmado',lead.status,lead.firstContactSent?'Sim':'Não',lead.firstContactDate,lead.confidence,lead.website,lead.contactPage,(lead.evidence||[]).join(' | ')]);
  const text = '\ufeff' + [columns, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob([text], {type:'text/csv;charset=utf-8'}); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'geosmart-prospects.csv'; a.click(); URL.revokeObjectURL(url); showToast('Lista exportada em CSV.');
}

init();
