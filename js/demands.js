(() => {
  'use strict';
  const root = document.querySelector('#demands');
  const MAX_PHOTOS = 3;
  const icons = {
    infraestrutura: 'construction', emprego: 'briefcase', capacitacao: 'graduation-cap', tecnologia: 'monitor-smartphone',
    turismo: 'megaphone', licencas: 'file-text', seguranca: 'shield-check', credito: 'banknote', meio_ambiente: 'leaf', outros: 'ellipsis',
  };
  const hints = {
    infraestrutura: 'Ruas, calçamento, iluminação, sinalização, água e esgoto.',
    emprego: 'Vagas, contratação, falta de mão de obra.',
    capacitacao: 'Cursos e treinamentos para a equipe.',
    tecnologia: 'Internet, sistemas, sites e digitalização.',
  };
  const urgencyHints = { baixa: 'Pode ser resolvida com calma', media: 'Afeta o dia a dia do negócio', alta: 'Precisa de atenção logo' };
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const icon = (name) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `/assets/icons/lucide.svg?v=2#${name}`);
    svg.append(use);
    return svg;
  };
  let options = null, photos = [], keep = {};

  function message(title, text) {
    const box = el('div', 'done');
    box.append(el('h1', null, title), el('p', null, text));
    root.dataset.view = 'message';
    root.replaceChildren(box);
  }

  function field(label, input, optional, note) {
    const wrap = el('label', 'field');
    const caption = el('span');
    caption.append(document.createTextNode(label));
    if (optional) caption.append(el('small', null, 'Opcional'));
    wrap.append(caption, input);
    if (note) wrap.append(note);
    const error = el('p', 'field-error'); error.hidden = true; error.setAttribute('role', 'alert');
    wrap.append(error);
    return wrap;
  }

  function input(name, attrs = {}) {
    const node = el(attrs.tag || 'input');
    node.name = name; node.id = `f-${name}`;
    Object.entries(attrs).forEach(([key, value]) => { if (key !== 'tag') node[key] = value; });
    return node;
  }

  function card(kicker, title, hint) {
    const box = el('fieldset', 'card');
    const legend = el('legend');
    legend.append(el('span', 'card-kicker', kicker), el('span', 'card-title', title));
    if (hint) legend.append(el('span', 'card-hint', hint));
    box.append(legend);
    return box;
  }

  function maskPhone(value) {
    const digits = value.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11);
    if (digits.length <= 2) return digits ? `(${digits}` : '';
    if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }

  // Phone photos are often 5–12 MB: shrink them here so the upload is quick on mobile data.
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) throw new Error('Envie apenas fotos (JPEG, PNG ou WebP).');
    let bitmap;
    try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw new Error('Não foi possível abrir essa foto. Tente outra ou tire um print dela.'); }
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
    if (!blob) throw new Error('Não foi possível preparar essa foto.');
    return { blob, url: URL.createObjectURL(blob) };
  }

  function drawPhotos(list, picker, status) {
    list.replaceChildren();
    photos.forEach((photo, index) => {
      const item = el('div', 'photo');
      const img = el('img'); img.src = photo.url; img.alt = `Foto ${index + 1} anexada`;
      const remove = el('button'); remove.type = 'button'; remove.setAttribute('aria-label', `Remover foto ${index + 1}`); remove.append(icon('x'));
      remove.addEventListener('click', () => { URL.revokeObjectURL(photo.url); photos.splice(index, 1); drawPhotos(list, picker, status); });
      item.append(img, remove);
      list.append(item);
    });
    if (photos.length < MAX_PHOTOS) {
      const add = el('label', 'add-photo');
      add.htmlFor = picker.id;
      add.append(icon('camera'), document.createTextNode(photos.length ? 'Mais uma foto' : 'Adicionar foto'));
      list.append(add);
    }
    status.textContent = photos.length ? `${photos.length} de ${MAX_PHOTOS} fotos anexadas.` : `Até ${MAX_PHOTOS} fotos. Ajudam a mostrar o problema, mas não são obrigatórias.`;
  }

  function render() {
    if (!options.open) { message('Canal fechado no momento.', 'O formulário de demandas não está recebendo registros agora. Fale com a equipe pelo WhatsApp.'); return; }
    document.title = 'Canal de demandas · Tiago Ismar';
    photos.forEach(photo => URL.revokeObjectURL(photo.url));
    photos = [];

    const hero = el('section', 'hero');
    const h1 = el('h1'); h1.append(document.createTextNode('Conte o que o seu negócio '), el('em', null, 'precisa.'));
    const steps = el('ol', 'steps');
    ['Você registra a demanda', 'A equipe analisa e encaminha', 'Você recebe o retorno'].forEach(text => steps.append(el('li', null, text)));
    hero.append(el('p', 'eyebrow', 'CANAL DE DEMANDAS DO EMPRESÁRIO'), h1,
      el('p', null, 'Rua, emprego, capacitação, sistemas ou outra necessidade: registre aqui e a nossa equipe organiza, leva ao setor certo e acompanha até a resposta.'), steps);

    const form = el('form'); form.noValidate = true;

    const who = card('1 · IDENTIFICAÇÃO', 'Quem está pedindo', 'Usamos estes dados só para dar retorno sobre a demanda.');
    const name = input('name', { autocomplete: 'name', maxLength: 120, required: true, placeholder: 'Seu nome completo', value: keep.name || '' });
    const phone = input('phone', { type: 'tel', inputMode: 'tel', autocomplete: 'tel', maxLength: 20, required: true, placeholder: '(88) 99999-9999', value: keep.phone || '' });
    phone.addEventListener('input', () => { phone.value = maskPhone(phone.value); });
    const enterprise = input('enterprise', { autocomplete: 'organization', maxLength: 120, placeholder: 'Nome do hotel, restaurante, loja…', value: keep.enterprise || '' });
    const pair = el('div', 'pair');
    pair.append(field('Nome', name), field('WhatsApp', phone));
    who.append(pair, field('Empreendimento', enterprise, true));

    const kind = card('2 · TIPO', 'Do que se trata?', 'Escolha a opção mais próxima.');
    kind.dataset.group = 'category';
    const grid = el('div', 'categories');
    options.categories.forEach(category => {
      const label = el('label', 'category');
      const radio = el('input'); radio.type = 'radio'; radio.name = 'category'; radio.value = category.key;
      if (hints[category.key]) radio.setAttribute('aria-description', hints[category.key]);
      const badge = el('span', 'icon'); badge.append(icon(icons[category.key] || 'ellipsis'));
      label.append(radio, badge, el('span', null, category.label));
      grid.append(label);
    });
    const kindError = el('p', 'group-error'); kindError.hidden = true; kindError.setAttribute('role', 'alert');
    kind.append(grid, kindError);

    const details = card('3 · DETALHES', 'Conte a demanda');
    const city = input('city', { tag: 'select', required: true });
    city.add(new Option('Escolha a cidade', '', true, true));
    city.options[0].disabled = true;
    options.cities.forEach(item => city.add(new Option(item, item)));
    const location = input('location', { maxLength: 200, placeholder: 'Rua, bairro, localidade ou ponto de referência' });
    const title = input('title', { maxLength: 120, required: true, placeholder: 'Ex.: Buraco na rua de acesso à pousada' });
    const description = input('description', { tag: 'textarea', maxLength: 3000, required: true, rows: 6, placeholder: 'O que está acontecendo, desde quando, quem é afetado e o que ajudaria a resolver.' });
    const count = el('div', 'char-count', '0/3000');
    description.addEventListener('input', () => { count.textContent = `${description.value.length}/3000`; });
    const place = el('div', 'pair');
    place.append(field('Cidade', city), field('Local', location, true));
    details.append(field('Resumo em uma frase', title), field('Descrição', description, false, count), place);

    const urgencyBox = card('4 · URGÊNCIA', 'Qual a urgência?');
    urgencyBox.dataset.group = 'urgency';
    const urgency = el('div', 'urgency');
    options.urgency.forEach(level => {
      const label = el('label'); label.dataset.level = level.key;
      const radio = el('input'); radio.type = 'radio'; radio.name = 'urgency'; radio.value = level.key;
      if (level.key === 'media') radio.checked = true;
      const copy = el('span');
      copy.append(el('strong', null, level.label), el('small', null, urgencyHints[level.key] || ''));
      label.append(radio, el('span', 'dot'), copy);
      urgency.append(label);
    });
    urgencyBox.append(urgency);

    const photoBox = card('5 · FOTOS', 'Tem foto?', 'Opcional.');
    const picker = el('input'); picker.type = 'file'; picker.accept = 'image/*'; picker.multiple = true; picker.id = 'photo-picker'; picker.hidden = true;
    const list = el('div', 'photos');
    const photoStatus = el('p', 'photo-note'); photoStatus.setAttribute('role', 'status');
    picker.addEventListener('change', async () => {
      const chosen = [...picker.files].slice(0, MAX_PHOTOS - photos.length);
      picker.value = '';
      for (const file of chosen) {
        try { photos.push(await shrink(file)); }
        catch (error) { photoStatus.textContent = error.message; return; }
      }
      drawPhotos(list, picker, photoStatus);
    });
    photoBox.append(picker, list, photoStatus);
    drawPhotos(list, picker, photoStatus);

    const consent = el('label', 'consent');
    const consentInput = el('input'); consentInput.type = 'checkbox'; consentInput.name = 'consent';
    const box = el('span', 'box'); box.append(icon('check'));
    consent.append(consentInput, box, el('span', null, 'Autorizo a equipe a entrar em contato pelo WhatsApp informado para tratar desta demanda.'));
    consentInput.addEventListener('change', () => consent.classList.remove('invalid'));

    const submitRow = el('div', 'submit-row');
    const button = el('button', 'primary'); button.type = 'submit'; button.append(document.createTextNode('Enviar demanda'), icon('arrow-right'));
    const formError = el('p', 'form-error'); formError.setAttribute('role', 'alert');
    submitRow.append(button, formError, el('p', 'privacy-note', 'Seu nome, contato e fotos ficam só com a equipe. Nada é publicado no site.'));

    form.append(who, kind, details, urgencyBox, photoBox, consent, submitRow);
    form.addEventListener('input', (event) => {
      const wrap = event.target.closest('.field');
      if (wrap?.classList.contains('invalid')) { wrap.classList.remove('invalid'); wrap.querySelector('.field-error').hidden = true; }
    });
    form.addEventListener('change', (event) => {
      const group = event.target.closest('[data-group]');
      if (group) { group.classList.remove('group-invalid'); const error = group.querySelector('.group-error'); if (error) error.hidden = true; }
      const wrap = event.target.closest('.field');
      if (wrap) { wrap.classList.remove('invalid'); wrap.querySelector('.field-error').hidden = true; }
    });

    const fail = (control, text) => {
      const wrap = control.closest('.field');
      wrap.classList.add('invalid');
      const error = wrap.querySelector('.field-error'); error.textContent = text; error.hidden = false;
      return wrap;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      formError.textContent = '';
      const problems = [];
      const digits = phone.value.replace(/\D/g, '');
      if (name.value.trim().length < 3) problems.push(fail(name, 'Informe seu nome.'));
      if (!/^[1-9]\d9?\d{8}$/.test(digits)) problems.push(fail(phone, 'Informe o WhatsApp com DDD.'));
      const category = form.querySelector('input[name="category"]:checked');
      if (!category) { kind.classList.add('group-invalid'); kindError.textContent = 'Escolha o tipo da demanda.'; kindError.hidden = false; problems.push(kind); }
      if (!title.value.trim()) problems.push(fail(title, 'Escreva um resumo curto.'));
      if (description.value.trim().length < 15) problems.push(fail(description, 'Conte um pouco mais (pelo menos 15 caracteres).'));
      if (!city.value) problems.push(fail(city, 'Escolha a cidade.'));
      if (!consentInput.checked) { consent.classList.add('invalid'); problems.push(consent); }
      if (problems.length) {
        problems[0].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
        problems[0].querySelector('input, select, textarea')?.focus({ preventScroll: true });
        formError.textContent = consentInput.checked || problems.length > 1 ? 'Confira os campos marcados.' : 'Marque a autorização de contato para enviar.';
        return;
      }
      const data = {
        name: name.value.trim(), phone: phone.value.trim(), enterprise: enterprise.value.trim(),
        city: city.value, location: location.value.trim(), category: category.value,
        title: title.value.trim(), description: description.value.trim(),
        urgency: form.querySelector('input[name="urgency"]:checked')?.value || 'media', consent: true,
      };
      const body = new FormData();
      body.append('data', JSON.stringify(data));
      photos.forEach((photo, index) => body.append('photos', photo.blob, `foto-${index + 1}.jpg`));
      button.disabled = true; button.firstChild.textContent = photos.length ? 'Enviando fotos…' : 'Enviando…';
      try {
        const response = await fetch('/api/public/demands', { method: 'POST', credentials: 'omit', body });
        const reply = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(reply.error || 'Não foi possível enviar. Tente novamente.');
        keep = { name: data.name, phone: data.phone, enterprise: data.enterprise };
        showDone(reply.protocol, { ...data, photos: photos.length });
      } catch (error) {
        formError.textContent = error.message === 'Failed to fetch' ? 'Sem conexão. Confira a internet e tente de novo.' : error.message;
        button.disabled = false; button.firstChild.textContent = 'Enviar demanda';
      }
    });

    root.dataset.view = 'form';
    root.replaceChildren(hero, form);
  }

  function receiptLines(protocol, data) {
    const category = options.categories.find(item => item.key === data.category)?.label || data.category;
    const urgency = options.urgency.find(item => item.key === data.urgency)?.label || data.urgency;
    return [
      ['Protocolo', protocol], ['Nome', data.name], ['WhatsApp', data.phone], ['Empreendimento', data.enterprise],
      ['Tipo', category], ['Cidade', data.location ? `${data.city} · ${data.location}` : data.city], ['Urgência', urgency],
      ['Resumo', data.title],
    ].filter(([, value]) => value);
  }

  function whatsappText(protocol, data) {
    const description = data.description.length > 700 ? `${data.description.slice(0, 700).trim()}…` : data.description;
    const lines = receiptLines(protocol, data).map(([label, value]) => `*${label}:* ${value}`);
    return [
      'Olá, Tiago! Registrei uma demanda no Canal do Empresário.', '',
      ...lines, `*Descrição:* ${description}`,
      ...(data.photos ? [`*Fotos:* ${data.photos} anexada${data.photos === 1 ? '' : 's'} no formulário`] : []),
      '', 'Fico no aguardo do retorno. Obrigado!',
    ].join('\n');
  }

  function showDone(protocol, data) {
    photos.forEach(photo => URL.revokeObjectURL(photo.url));
    photos = [];
    const box = el('div', 'done');
    const check = el('div', 'check'); check.append(icon('check'));
    const code = el('div', 'protocol');
    code.append(el('span', null, 'PROTOCOLO'), el('strong', null, protocol));
    const receipt = el('dl', 'receipt');
    receiptLines(protocol, data).filter(([label]) => label !== 'Protocolo' && label !== 'WhatsApp').forEach(([label, value]) => {
      const row = el('div');
      row.append(el('dt', null, label), el('dd', null, value));
      receipt.append(row);
    });
    const actions = el('div', 'done-actions');
    if (options.whatsapp) {
      const send = el('a', 'whatsapp');
      send.href = `https://wa.me/${options.whatsapp}?text=${encodeURIComponent(whatsappText(protocol, data))}`;
      send.target = '_blank'; send.rel = 'noopener';
      send.append(icon('message-circle'), document.createTextNode('Enviar comprovante no WhatsApp'));
      actions.append(send, el('p', 'whatsapp-note', 'Abre o WhatsApp com o resumo pronto para enviar ao Tiago.'));
    }
    const again = el('button', 'secondary', 'Registrar outra demanda'); again.type = 'button';
    again.addEventListener('click', () => { render(); scrollTo({ top: 0 }); });
    const after = el('div', 'done-actions');
    after.append(again);
    box.append(check, el('h1', null, 'Demanda registrada.'), code,
      el('p', null, 'Guarde este número. A equipe vai analisar, encaminhar ao setor responsável e falar com você pelo WhatsApp.'),
      actions, el('p', 'receipt-title', 'COMPROVANTE'), receipt, after);
    root.dataset.view = 'done';
    root.replaceChildren(box);
    scrollTo({ top: 0 });
    document.title = `Protocolo ${protocol} · Canal de demandas`;
  }

  (async () => {
    try {
      const response = await fetch('/api/public/demands/form', { credentials: 'omit' });
      if (!response.ok) throw new Error();
      options = await response.json();
      render();
    } catch {
      message('Não foi possível abrir.', 'Confira a internet e recarregue a página.');
    }
  })();
})();
