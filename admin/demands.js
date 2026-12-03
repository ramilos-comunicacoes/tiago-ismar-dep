(() => {
  'use strict';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const node = (tag, text, className) => { const el = document.createElement(tag); if (text != null) el.textContent = text; if (className) el.className = className; return el; };
  const admin = () => window.TiagoAdmin;
  const normalize = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const when = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' });
  const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'America/Fortaleza' });
  const CLOSED = new Set(['resolvida', 'arquivada']);
  let state = null, request = 0, current = null, filtersReady = false;
  let linked = new URLSearchParams(location.search).get('demanda');

  const labels = (list) => Object.fromEntries((list || []).map(item => [item.key, item.label]));
  const plural = (total, one, many) => `${total.toLocaleString('pt-BR')} ${total === 1 ? one : many}`;
  const phone = (value) => admin().phone(value);
  const whatsapp = (digits) => `https://wa.me/55${String(digits || '').replace(/\D/g, '')}`;

  async function load() {
    const ticket = ++request;
    $('#demands-status').textContent = 'Carregando demandas…';
    try {
      const result = await admin().api('/api/admin/demands');
      if (ticket !== request) return;
      state = { ...result, statusLabels: labels(result.status), categoryLabels: labels(result.categories), urgencyLabels: labels(result.urgency) };
      fillFilters();
      render();
      if (linked) {
        const target = linked;
        linked = null;
        history.replaceState(null, '', '/admin/');
        if (state.demands.some(item => item.id === target)) open(target);
      }
    } catch (error) {
      if (ticket === request) $('#demands-status').textContent = error.message;
    }
  }

  function fillFilters() {
    const status = $('#demand-status');
    if (!filtersReady) {
      state.status.forEach(item => status.add(new Option(item.label, item.key)));
      state.categories.forEach(item => $('#demand-category').add(new Option(item.label, item.key)));
      state.urgency.forEach(item => $('#demand-priority').add(new Option(item.label, item.key)));
      filtersReady = true;
    }
    const city = $('#demand-city'), chosen = city.value;
    city.replaceChildren(new Option('Todas as cidades', ''));
    [...new Set(state.demands.map(item => item.city))].sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach(item => city.add(new Option(item, item)));
    city.value = [...city.options].some(option => option.value === chosen) ? chosen : '';
  }

  function filtered() {
    const term = normalize($('#demand-search').value.trim());
    const status = $('#demand-status').value, category = $('#demand-category').value;
    const city = $('#demand-city').value, priority = $('#demand-priority').value;
    return state.demands.filter(item =>
      (!status || (status === 'open' ? !CLOSED.has(item.status) : item.status === status)) &&
      (!category || item.category === category) && (!city || item.city === city) && (!priority || item.priority === priority) &&
      (!term || normalize([item.protocol, item.name, item.enterprise, item.title, item.description, item.assigned_to, item.location].join(' ')).includes(term)));
  }

  function metric(label, value, note, onClick) {
    const box = node(onClick ? 'button' : 'div', null, 'metric');
    if (onClick) { box.type = 'button'; box.addEventListener('click', onClick); }
    box.append(node('p', label), node('strong', value.toLocaleString('pt-BR')));
    if (note) box.append(node('small', note));
    return box;
  }

  function setFilter(id, value) { $(id).value = value; render(); }

  function render() {
    const all = state.demands;
    const count = (statuses) => all.filter(item => statuses.includes(item.status)).length;
    const open = all.filter(item => !CLOSED.has(item.status));
    const urgent = open.filter(item => item.priority === 'alta').length;
    $('#demand-metrics').replaceChildren(
      metric('Demandas recebidas', all.length, `${open.length} em aberto`, () => { setFilter('#demand-status', ''); }),
      metric('Novas, sem análise', count(['nova']), urgent ? `${plural(urgent, 'urgente', 'urgentes')} em aberto` : 'Nenhuma urgente em aberto', () => setFilter('#demand-status', 'nova')),
      metric('Em tratamento', count(['analise', 'encaminhada', 'andamento']), 'Em análise, encaminhadas ou em andamento', () => setFilter('#demand-status', 'open')),
      metric('Resolvidas', count(['resolvida']), all.length ? `${Math.round((count(['resolvida']) / all.length) * 100)}% do total` : '', () => setFilter('#demand-status', 'resolvida')),
    );

    const categories = $('#demand-categories');
    categories.replaceChildren();
    const byCategory = state.categories.map(item => ({ ...item, total: all.filter(demand => demand.category === item.key).length })).filter(item => item.total).sort((a, b) => b.total - a.total);
    const top = Math.max(1, ...byCategory.map(item => item.total));
    byCategory.forEach(item => {
      const row = node('button', null, `demand-bar${$('#demand-category').value === item.key ? ' active' : ''}`);
      row.type = 'button';
      row.setAttribute('aria-pressed', String($('#demand-category').value === item.key));
      const fill = node('span', null, 'demand-bar-fill'); fill.style.width = `${Math.max(4, (item.total / top) * 100)}%`;
      const track = node('span', null, 'demand-bar-track'); track.append(fill);
      row.append(node('span', item.label, 'demand-bar-label'), track, node('strong', String(item.total)));
      row.addEventListener('click', () => setFilter('#demand-category', $('#demand-category').value === item.key ? '' : item.key));
      categories.append(row);
    });
    categories.hidden = !byCategory.length;

    $('#demands-open-state').textContent = state.open ? 'Recebendo' : 'Fechado';
    $('#demands-open-state').classList.toggle('open', state.open);
    $('#demands-link').href = state.link;
    $('#demands-link').textContent = state.link.replace(/^https?:\/\//, '');
    $('#demands-toggle').textContent = state.open ? 'Fechar formulário' : 'Reabrir formulário';

    const items = filtered();
    $('#demands-status').textContent = all.length ? `${plural(items.length, 'demanda', 'demandas')} na lista${items.length !== all.length ? ` de ${all.length}` : ''}` : '';
    const list = $('#demands-list');
    list.replaceChildren();
    if (!all.length) {
      const empty = node('div', null, 'empty');
      empty.append(node('h2', 'Nenhuma demanda ainda'), node('p', 'Compartilhe o link ou o QR code do formulário com os empresários. Cada registro aparece aqui com protocolo.'));
      list.append(empty);
      return;
    }
    if (!items.length) {
      const empty = node('div', null, 'empty');
      empty.append(node('h2', 'Nada com esses filtros'), node('p', 'Mude a situação, o tipo ou a busca para ver outras demandas.'));
      list.append(empty);
      return;
    }
    items.forEach(item => list.append(card(item)));
  }

  function statusPill(status) { return node('span', state.statusLabels[status] || status, `demand-status s-${status}`); }
  function priorityTag(priority) { return node('span', state.urgencyLabels[priority] || priority, `demand-priority p-${priority}`); }

  function card(item) {
    const button = node('button', null, `demand-card${CLOSED.has(item.status) ? ' closed' : ''}`);
    button.type = 'button';
    button.addEventListener('click', () => open(item.id));
    const top = node('div', null, 'demand-card-top');
    top.append(node('span', item.protocol, 'demand-protocol'), statusPill(item.status), priorityTag(item.priority));
    const time = node('time', day.format(new Date(item.created_at)), 'demand-date'); time.dateTime = item.created_at;
    top.append(time);
    const who = [item.name, item.enterprise].filter(Boolean).join(' · ');
    const meta = node('p', `${state.categoryLabels[item.category] || item.category} · ${item.city}${item.location ? ` · ${item.location}` : ''}`, 'demand-meta');
    const foot = node('div', null, 'demand-card-foot');
    foot.append(node('span', who));
    const extras = [];
    if (item.photos?.length) extras.push(plural(item.photos.length, 'foto', 'fotos'));
    if (item.note_count) extras.push(plural(item.note_count, 'anotação', 'anotações'));
    if (extras.length) foot.append(node('span', extras.join(' · '), 'muted'));
    button.append(top, node('h3', item.title), meta);
    if (item.assigned_to) button.append(node('p', `Encaminhada para ${item.assigned_to}`, 'demand-assigned'));
    button.append(foot);
    return button;
  }

  async function open(id) {
    const dialog = $('#demand-dialog');
    $('#demand-dialog-title').textContent = 'Carregando…';
    $('#demand-dialog-body').replaceChildren();
    if (!dialog.open) dialog.showModal();
    try {
      current = await admin().api(`/api/admin/demands/${encodeURIComponent(id)}`);
      drawDetail();
    } catch (error) {
      $('#demand-dialog-title').textContent = 'Não foi possível abrir';
      $('#demand-dialog-body').replaceChildren(node('p', error.message, 'error'));
    }
  }

  function info(label, value, extra) {
    const row = node('div', null, 'demand-info');
    row.append(node('dt', label));
    const dd = node('dd');
    if (value instanceof Node) dd.append(value); else dd.textContent = value || '—';
    if (extra) dd.append(extra);
    row.append(dd);
    return row;
  }

  function select(id, options, value) {
    const el = node('select'); el.id = id;
    options.forEach(item => el.add(new Option(item.label, item.key, false, item.key === value)));
    return el;
  }

  function drawDetail() {
    const item = current;
    $('#demand-dialog-kicker').textContent = `${item.protocol} · ${state.categoryLabels[item.category] || item.category}`;
    $('#demand-dialog-title').textContent = item.title;
    const body = $('#demand-dialog-body');

    const manage = node('form', null, 'demand-manage');
    const status = select('demand-edit-status', state.status, item.status);
    const priority = select('demand-edit-priority', state.urgency, item.priority);
    const assigned = node('input'); assigned.id = 'demand-edit-assigned'; assigned.maxLength = 160; assigned.value = item.assigned_to || ''; assigned.placeholder = 'Secretaria, órgão ou pessoa'; assigned.setAttribute('list', 'demand-sectors');
    const note = node('textarea'); note.id = 'demand-edit-note'; note.rows = 3; note.maxLength = 2000; note.placeholder = 'O que foi feito, com quem falou, próximo passo…';
    const field = (label, control) => { const wrap = node('label', label); wrap.append(control); return wrap; };
    const save = node('button', 'Salvar andamento', 'primary'); save.type = 'submit';
    const error = node('p', null, 'error'); error.setAttribute('role', 'alert');
    const grid = node('div', null, 'demand-manage-grid');
    grid.append(field('Situação', status), field('Prioridade', priority), field('Encaminhada para', assigned));
    manage.append(node('p', 'ANDAMENTO', 'eyebrow'), grid, field('Nova anotação', note), error, save);
    manage.addEventListener('submit', async (event) => {
      event.preventDefault();
      error.textContent = '';
      save.disabled = true;
      try {
        current = await admin().api(`/api/admin/demands/${encodeURIComponent(item.id)}`, { method: 'PATCH', body: { status: status.value, priority: priority.value, assigned_to: assigned.value.trim(), note: note.value.trim() } });
        const index = state.demands.findIndex(entry => entry.id === item.id);
        if (index >= 0) state.demands[index] = { ...state.demands[index], ...current, note_count: current.notes.filter(entry => entry.kind === 'note').length };
        render();
        drawDetail();
        admin().notify(`Andamento de ${item.protocol} salvo.`);
      } catch (failure) { error.textContent = failure.message; save.disabled = false; }
    });

    const person = node('section', null, 'demand-block');
    const call = node('a', 'Chamar no WhatsApp', 'primary demand-whats'); call.href = whatsapp(item.phone); call.target = '_blank'; call.rel = 'noopener';
    const list = node('dl', null, 'demand-info-list');
    list.append(info('Nome', item.name), info('WhatsApp', phone(item.phone)), info('Empreendimento', item.enterprise || 'Não informado'));
    person.append(node('p', 'QUEM PEDIU', 'eyebrow'), list, call);

    const about = node('section', null, 'demand-block');
    const facts = node('dl', null, 'demand-info-list');
    facts.append(
      info('Tipo', state.categoryLabels[item.category] || item.category),
      info('Cidade', item.city), info('Local', item.location || 'Não informado'),
      info('Urgência informada', state.urgencyLabels[item.urgency] || item.urgency),
      info('Recebida em', when.format(new Date(item.created_at))),
    );
    about.append(node('p', 'A DEMANDA', 'eyebrow'), node('p', item.description, 'demand-description'), facts);
    if (item.photos?.length) {
      const gallery = node('div', null, 'demand-photos');
      item.photos.forEach((name, index) => {
        const link = node('a'); link.href = `/api/admin/demand-photos/${encodeURIComponent(name)}`; link.target = '_blank'; link.rel = 'noopener';
        link.setAttribute('aria-label', `Abrir foto ${index + 1} em tamanho real`);
        const img = node('img'); img.src = link.href; img.alt = `Foto ${index + 1} enviada com a demanda`; img.loading = 'lazy';
        link.append(img);
        gallery.append(link);
      });
      about.append(gallery);
    }

    const timeline = node('section', null, 'demand-block');
    const entries = node('ol', null, 'demand-timeline');
    [...(item.notes || [])].reverse().forEach(entry => {
      const li = node('li', null, entry.kind === 'note' ? 'note' : 'event');
      const time = node('time', `${when.format(new Date(entry.created_at))} · ${entry.author}`); time.dateTime = entry.created_at;
      li.append(node('p', entry.body), time);
      entries.append(li);
    });
    timeline.append(node('p', 'HISTÓRICO', 'eyebrow'), entries);

    const danger = node('div', null, 'demand-danger');
    const remove = node('button', 'Excluir demanda', 'subtle danger'); remove.type = 'button';
    remove.addEventListener('click', () => {
      admin().ask('Excluir esta demanda?', `${item.protocol} “${item.title}” sai do painel. Use só para registros de teste ou duplicados; para encerrar, prefira “Arquivada”.`, async () => {
        await admin().api(`/api/admin/demands/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        $('#demand-dialog').close();
        admin().notify('Demanda excluída.');
        load();
      });
    });
    danger.append(remove);

    body.replaceChildren(manage, about, person, timeline, danger);
  }

  function exportPdf() {
    if (!state) return;
    const items = filtered();
    const statusFilter = $('#demand-status');
    const filters = [
      ['Situação', statusFilter.options[statusFilter.selectedIndex].text],
      ['Tipo', $('#demand-category').value ? state.categoryLabels[$('#demand-category').value] : 'Todos'],
      ['Cidade', $('#demand-city').value || 'Todas'],
    ];
    const groups = state.categories.map(category => ({ category, rows: items.filter(item => item.category === category.key) })).filter(group => group.rows.length);
    admin().print({
      kicker: 'CANAL DE DEMANDAS',
      title: 'Demandas dos empresários',
      subtitle: `${plural(items.length, 'demanda', 'demandas')} nesta seleção.`,
      meta: [
        ...filters.map(([label, value]) => ({ label, value })),
        ...state.status.map(status => ({ label: status.label, value: String(items.filter(item => item.status === status.key).length) })),
      ],
      sections: groups.length ? groups.map(group => ({
        heading: `${group.category.label} (${group.rows.length})`,
        columns: ['Protocolo', 'Demanda', 'Quem pediu', 'Cidade', 'Prioridade', 'Situação', 'Encaminhada para'],
        rows: group.rows.map(item => [item.protocol, item.title, [item.name, item.enterprise, phone(item.phone)].filter(Boolean).join(' · '), item.city, state.urgencyLabels[item.priority], state.statusLabels[item.status], item.assigned_to || '—']),
      })) : [{ heading: 'Sem demandas nesta seleção', rows: [] }],
      footerNote: 'Contém nomes e contatos: uso interno da equipe.',
    });
  }

  async function toggleChannel() {
    const next = !state.open;
    const go = async () => {
      await admin().api('/api/admin/demands-settings', { method: 'PATCH', body: { open: next } });
      admin().notify(next ? 'Formulário reaberto para novas demandas.' : 'Formulário fechado. O link avisa que o canal está fechado.');
      load();
    };
    if (next) { try { await go(); } catch (error) { admin().notify(error.message, true); } }
    else admin().ask('Fechar o formulário?', 'O link continua funcionando, mas avisa que o canal não está recebendo demandas. Você pode reabrir quando quiser.', go, 'Fechar formulário');
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#refresh-demands').addEventListener('click', load);
    $('#export-demands-pdf').addEventListener('click', exportPdf);
    $('#demands-toggle').addEventListener('click', toggleChannel);
    $('#demands-copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(state.link); admin().notify('Link do formulário copiado.'); }
      catch { admin().notify(state.link); }
    });
    $('#demands-qr').addEventListener('click', () => {
      $('#demand-qr-image').src = '/api/admin/demands/qr.svg';
      $('#demand-qr-link').href = state.link;
      $('#demand-qr-link').textContent = state.link;
      $('#demand-qr').showModal();
    });
    $('#close-demand-qr').addEventListener('click', () => $('#demand-qr').close());
    $('#close-demand-dialog').addEventListener('click', () => $('#demand-dialog').close());
    $('#demand-dialog').addEventListener('close', () => { current = null; });
    ['#demand-status', '#demand-category', '#demand-city', '#demand-priority'].forEach(id => $(id).addEventListener('change', () => state && render()));
    $('#demand-search').addEventListener('input', () => state && render());
  });

  window.TiagoDemands = { show: load };
})();
