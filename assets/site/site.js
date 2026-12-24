/* 1% Design Lab — site interactions. No dependencies. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const track = (name, params) => { try { window.gtag && gtag('event', name, params); } catch (e) {} };

  /* Shanghai clock */
  const clocks = $$('[data-clock]');
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false });
    const zh = root.lang.startsWith('zh');
    const tick = () => {
      const time = fmt.format(new Date());
      clocks.forEach(c => { c.textContent = zh ? `上海 ${time}` : `SHA ${time} GMT+8`; });
    };
    tick(); setInterval(tick, 15000);
  }

  /* Header: solid after hero edge, hide on scroll down */
  const hdr = $('.hdr');
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    if (hdr) {
      hdr.classList.toggle('is-solid', y > 24);
      hdr.classList.toggle('is-hidden', y > 480 && y > lastY + 2 && !root.classList.contains('menu-open'));
      if (y < lastY - 2) hdr.classList.remove('is-hidden');
    }
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const burger = $('.burger');
  burger && burger.addEventListener('click', () => {
    const open = root.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
  });
  const closeMenu = () => {
    root.classList.remove('menu-open');
    burger?.setAttribute('aria-expanded', 'false');
  };
  $$('.mnav a, .mnav [data-consult]').forEach(a => a.addEventListener('click', closeMenu));
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.classList.contains('menu-open')) {
      closeMenu();
      burger?.focus();
    }
  });

  /* Reveal */
  const revealEls = $$('[data-reveal],[data-lines]');
  if (reduce || !('IntersectionObserver' in window)) revealEls.forEach(el => el.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(el => io.observe(el));
  }
  requestAnimationFrame(() => $$('[data-lines].hero-now').forEach(el => el.classList.add('is-in')));

  /* Count-up */
  const counters = $$('[data-count]');
  const render = (el, v) => {
    const dec = +(el.dataset.dec || 0);
    el.firstChild.nodeValue = v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };
  const run = el => {
    const to = parseFloat(el.dataset.count), t0 = performance.now(), dur = 1600;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur);
      render(el, to * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (counters.length && !reduce && 'IntersectionObserver' in window) {
    counters.forEach(el => render(el, 0));
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
    }), { threshold: 0.5 });
    counters.forEach(el => io.observe(el));
  }

  /* Doors: crossfade carousels, faster on hover */
  $$('.door').forEach(door => {
    const imgs = $$('.door-media img', door);
    const count = $('.door-count', door);
    if (imgs.length < 2) return;
    let i = 0, timer;
    const show = n => {
      imgs[i].classList.remove('is-on');
      i = (n + imgs.length) % imgs.length;
      imgs[i].classList.add('is-on');
      if (count) count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(imgs.length).padStart(2, '0')}`;
    };
    const loop = ms => { clearInterval(timer); if (!reduce) timer = setInterval(() => show(i + 1), ms); };
    loop(4200);
    door.addEventListener('mouseenter', () => { show(i + 1); loop(1500); });
    door.addEventListener('mouseleave', () => loop(4200));
  });

  /* Manifesto: light words with scroll */
  $$('[data-manifesto]').forEach(el => {
    const zh = /^zh/.test(root.lang);
    const split = (node, hl) => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const parts = zh ? [...n.nodeValue] : n.nodeValue.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const s = document.createElement('span');
            s.className = hl ? 'w hl' : 'w';
            s.textContent = p;
            frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) split(n, hl || n.classList.contains('hl'));
      });
    };
    split(el, false);
    const words = $$('.w', el);
    if (reduce) { words.forEach(w => w.classList.add('on')); return; }
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.82 - r.top) / (r.height + vh * 0.3)));
      const n = Math.round(p * words.length);
      words.forEach((w, k) => w.classList.toggle('on', k < n));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  });

  /* Filters: <div data-filter="#target"><button data-f="all|key"> ; items carry data-k="a b" */
  $$('[data-filter]').forEach(bar => {
    const target = $(bar.dataset.filter);
    if (!target) return;
    const btns = $$('button', bar);
    btns.forEach(b => b.addEventListener('click', () => {
      const f = b.dataset.f;
      btns.forEach(x => x.setAttribute('aria-pressed', x === b));
      $$('[data-k]', target).forEach(it => { it.hidden = f !== 'all' && !it.dataset.k.split(' ').includes(f); });
      track('work_filter', { filter: f });
    }));
  });

  /* Work index: cursor-follow preview */
  const peek = $('.peek');
  if (peek && fine && !reduce) {
    const img = $('img', peek);
    let x = 0, y = 0, px = 0, py = 0, raf = 0, on = false;
    const loop = () => {
      px += (x - px) * 0.16; py += (y - py) * 0.16;
      peek.style.transform = `translate3d(${px}px,${py}px,0) translate(-50%,-50%)`;
      raf = on || Math.abs(x - px) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('mousemove', e => { x = e.clientX + 40; y = e.clientY; if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
    $$('.index .row[data-img]').forEach(row => {
      row.addEventListener('mouseenter', e => {
        if (img.getAttribute('src') !== row.dataset.img) img.src = row.dataset.img;
        if (!on) { px = x = e.clientX + 40; py = y = e.clientY; }
        on = true; peek.classList.add('is-on');
        if (!raf) raf = requestAnimationFrame(loop);
      });
      row.addEventListener('mouseleave', () => { on = false; peek.classList.remove('is-on'); });
    });
  }

  /* Lightbox for gallery */
  const lb = $('.lb');
  if (lb) {
    const lbImg = $('img', lb), lbT = $('h3', lb), lbN = $('.lb-n', lb);
    let items = [], cur = 0, opener = null;
    const show = k => {
      cur = (k + items.length) % items.length;
      const it = items[cur];
      lbImg.src = it.dataset.src; lbImg.alt = it.dataset.title;
      lbT.textContent = it.dataset.title;
      lbN.textContent = `${String(cur + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')} · ${it.dataset.cat}`;
    };
    const close = () => { lb.classList.remove('is-on'); document.body.style.overflow = ''; opener && opener.focus(); };
    $$('.g-item').forEach(b => b.addEventListener('click', () => {
      items = $$('.g-item').filter(x => !x.hidden);
      opener = b; show(items.indexOf(b));
      lb.classList.add('is-on'); document.body.style.overflow = 'hidden';
      $('.lb-x', lb).focus();
    }));
    $('.lb-x', lb).addEventListener('click', close);
    $('[data-prev]', lb).addEventListener('click', () => show(cur - 1));
    $('[data-next]', lb).addEventListener('click', () => show(cur + 1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    addEventListener('keydown', e => {
      if (!lb.classList.contains('is-on')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
  }

  /* Show the service selected from another page or the Academy directory. */
  if ($('.plist details[id]')) {
    const openService = hash => {
      const row = document.getElementById(hash.slice(1));
      if (row?.matches('.plist details')) row.open = true;
    };
    openService(location.hash);
    addEventListener('hashchange', () => openService(location.hash));
    // A second click after closing the same row won't fire hashchange.
    $$('a[href*="#"]').forEach(a => a.addEventListener('click', () => {
      if (a.pathname === location.pathname && a.origin === location.origin) openService(a.hash);
    }));
  }

  /* Consult dialog */
  const dlg = $('#consult');
  if (dlg) {
    const panes = $$('[data-pane]', dlg);
    const go = pane => {
      panes.forEach(p => { p.hidden = p.dataset.pane !== pane; });
      dlg.scrollTop = 0;
    };
    const pageBiz = document.body.dataset.biz;
    const zh = root.lang.startsWith('zh');
    const studentTopic = $('[data-student-topic]', dlg);
    // Use only a fixed service label and the public canonical. Never include search parameters or form input.
    const topics = {
      studio: ['项目委托', 'Project brief'],
      students: ['学生服务咨询', 'Student enquiries'],
      production: ['作品集设计询价', 'Portfolio design quote'],
      school: ['学校申请咨询', 'School applications'],
      scholarship: ['奖学金申请咨询', 'Scholarship applications'],
      academy: ['留学作品集咨询', 'Portfolio mentoring'],
      ai: ['AI 应用开发询价', 'AI app quote'],
      industrial: ['工业设计询价', 'Industrial design quote'],
      branding: ['品牌设计询价', 'Brand design quote'],
      architecture: ['建筑作品集咨询', 'Architecture portfolio review'],
      interaction: ['交互作品集咨询', 'UX portfolio review'],
      product: ['工业设计作品集咨询', 'Product design portfolio review'],
      phd: ['博士研究计划咨询', 'PhD proposal mentoring'],
      course: ['作业辅导咨询', 'Coursework tutoring'],
      final: ['毕业设计咨询', 'Final project support']
    };
    const briefs = {
      studio: ['产品和使用人群 / 现有进度 / 希望交付什么 / 目标日期 / 预算（选填）',
               'Product and users / Current stage / Deliverables / Target date / Budget (optional)'],
      students: ['需要的服务 / 已有材料 / 截止日期',
                 'Requested service / Available materials / Deadline'],
      production: ['作品集用途 / 现有素材 / 设计需求和文件格式 / 交付日期',
                   'Intended use / Available material / Pages or projects to produce / File formats / Deadline'],
      school: ['目标院校和专业 / 申请学位 / 需要协助的环节 / 申请截止日期',
               'Target schools and courses / Degree level / Help needed / Application deadline'],
      scholarship: ['奖学金名称或链接 / 目标院校 / 已有申请材料 / 截止日期',
                    'Scholarship name or link / Target school / Application materials so far / Deadline'],
      final: ['毕设方向 / 当前阶段 / 需要的帮助 / 评审或答辩日期',
              'Project topic / Current stage / Help needed / Review or defence date'],
      course: ['专业与课程要求 / 已完成的部分 / 需要的帮助 / 截止日期',
               'Discipline and brief / Progress / What I need help with / Deadline'],
      academy: ['目标院校和专业 / 申请阶段 / 已有材料 / 想解决的问题 / 截止日期',
                'Target course and school / Degree level / Work so far / Main question / Deadline']
    };
    const edition = window.labEdition;
    let intent;
    const prepare = (biz, topic) => {
      intent = biz;
      if (!['studio', 'academy'].includes(biz)) return;
      if (Object.prototype.hasOwnProperty.call(topics, topic)) intent = topic;
      else if (biz === 'academy' && studentTopic) intent = 'students';
      if (biz === 'academy' && studentTopic) studentTopic.value = intent;
      const pane = panes.find(p => p.dataset.pane === biz);
      const mail = pane && $('.c-links a[href^="mailto:"]', pane);
      if (!mail) return;
      const heading = $('h2', pane);
      const title = edition?.topics[intent] || topics[intent][zh ? 0 : 1];
      if (heading) heading.textContent = title;
      const questions = briefs[intent] || briefs[biz];
      const fields = edition?.fields[intent] || edition?.fields[biz] || questions[zh ? 0 : 1].split(' / ');
      const prompt = $('.c-detail p', pane);
      if (prompt) prompt.textContent = edition ? edition.prompt(fields) : zh
        ? '请简单说明' + fields.join('、') + '。'
        : 'Please include your ' + fields.slice(0, -1).join(', ').toLowerCase()
          + ' and ' + fields[fields.length - 1].toLowerCase() + '.';
      const subject = '[1% Design Lab] ' + title;
      const source = $('link[rel="canonical"]')?.href;
      const lines = fields.map(label => label + (zh ? '：' : ': '));
      if (source) lines.push('', source);
      mail.href = mail.href.split('?')[0] + '?subject=' + encodeURIComponent(subject)
        + '&body=' + encodeURIComponent(lines.join('\r\n'));
    };
    studentTopic?.addEventListener('change', () => prepare('academy', studentTopic.value));
    const contactContext = biz => ({
      biz,
      service_intent: intent || biz,
      page_path: location.pathname,
      locale: document.documentElement.lang
    });
    const trackConsult = (biz, from) => {
      track('consult_open', { ...contactContext(biz || 'choose'), from });
    };

    // WangWang takes the full seller:agent nickname. Keep the link independent
    // of form input, conversation history and source-page query parameters.
    const chatURL = 'https://market.m.taobao.com/app/im/chat/index.html?uid='
      + encodeURIComponent('邪神仔仔:暖阳');
    const [taobao, wechat, qrHelp, close] = ({
      'zh-CN': ['淘宝咨询', '微信咨询', '用微信扫码，或长按保存二维码，再从微信「扫一扫」的相册中选择。', '关闭'],
      'zh-Hant': ['淘寶諮詢', '微信諮詢', '用微信掃碼，或儲存二維碼後在微信「掃一掃」中選擇相簿。', '關閉'],
      en: ['Taobao chat', 'WeChat', 'Scan in WeChat, or save this code and select it from your album in WeChat Scan.', 'Close'],
      es: ['Chat de Taobao', 'WeChat', 'Escanea el código con WeChat o guárdalo y ábrelo desde el álbum de WeChat.', 'Cerrar']
    })[root.lang] || ['Taobao chat', 'WeChat', 'Scan in WeChat.', 'Close'];
    const actions = document.createElement('span');
    actions.className = 'contact-actions';
    actions.innerHTML = `
      <a href="${chatURL}" data-label="taobao-chat" target="_blank" rel="noopener noreferrer">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M21 11.3c0 4.5-4 8-9 8-1.3 0-2.6-.2-3.7-.7L3 21l1.6-5.3A7.5 7.5 0 0 1 3 11.3c0-4.5 4-8 9-8s9 3.5 9 8Z"/><path d="M8 11.5h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.6"/></svg>
        ${taobao}<span aria-hidden="true">↗</span>
      </a>
      <button type="button" data-wechat aria-haspopup="dialog">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h4m-7 4h3m4 0v-1m0-6v-1M6.5 6.5h.1m10.9 0h.1m-11.1 11h.1"/></svg>
        ${wechat}
      </button>`;
    const channels = from => {
      const row = actions.cloneNode(true);
      row.dataset.contact = from;
      return row;
    };
    $('.c-top', dlg).after(channels('dialog'));
    $('.hero-enquiries')?.after(channels('home-hero'));
    const service = $('.brief-choices, .ed-head .ed-choices, .academy-actions, .sub-hero-g .acts')
      || $('[data-from="service-hero"]')?.parentElement;
    if (service?.matches('.acts')) service.append(channels('service-hero'));
    else service?.after(channels('service-hero'));
    const footer = $('[data-consult][data-from="footer"]');
    if (footer) footer.replaceWith(channels('footer'));
    const mentor = $('[data-mentor-contact]');
    if (mentor) {
      const row = channels('mentor');
      mentor.replaceWith(row);
      // Preserve the reviewer's dedicated mentor instructions.
      mentor.replaceChildren(...$('button', row).childNodes);
      $('button', row).replaceWith(mentor);
    }
    const shopCTA = $('.cta-btns [data-label="taobao-shop"]');
    if (shopCTA) {
      $('[data-consult]', shopCTA.parentElement)?.remove();
      shopCTA.replaceWith(channels('cta'));
    }

    // A different tab owns the Taobao session. Offer the existing store route
    // on return without guessing whether the visitor signed in or sent a message.
    const shop = $('a[data-label="taobao-shop"]');
    const offerShop = row => {
      if (!shop || row.nextElementSibling?.classList.contains('contact-shop')) return;
      const link = document.createElement('a');
      link.className = 'contact-shop';
      link.href = shop.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dataset.label = 'taobao-shop-fallback';
      link.textContent = ({
        'zh-CN': '没打开对话？进店点「客服」找暖阳 ↗',
        'zh-Hant': '未開啟對話？進店點「客服」找暖陽 ↗',
        es: '¿No se abrió el chat? Contacta con la tienda ↗'
      })[root.lang] || 'Chat didn’t open? Contact us in the shop ↗';
      row.after(link);
    };

    // The same QR opens directly from the homepage, assistant and dialog.
    // A separate modal preserves the service selection and any prepared brief.
    const qr = document.createElement('dialog');
    qr.className = 'contact-qr';
    qr.setAttribute('aria-label', wechat);
    qr.innerHTML = `<form method="dialog"><strong>${wechat}</strong><button aria-label="${close}">✕</button></form><p>${qrHelp}</p>`;
    const code = $('.c-detail img', dlg).cloneNode();
    code.loading = 'lazy';
    $('p', qr).before(code);
    document.body.append(qr);
    qr.addEventListener('click', event => { if (event.target === qr) qr.close(); });
    document.addEventListener('click', event => {
      const action = event.target.closest('.contact-actions a, .contact-actions button');
      if (!action) return;
      const row = action.closest('[data-contact]');
      const from = row.dataset.contact;
      const biz = from === 'dialog' ? panes.find(p => !p.hidden)?.dataset.pane : pageBiz;
      const channel = action.dataset.label || 'wechat';
      track('consult_channel_clicked', {
        ...contactContext(biz), from, contact_channel: channel,
        service_intent: from === 'dialog' ? intent || biz : document.body.dataset.intent || biz
      });
      if (action.hasAttribute('data-wechat')) qr.showModal();
      if (channel === 'taobao-chat') offerShop(row);
    });
    $$('[data-consult]').forEach(b => b.addEventListener('click', e => {
      e.preventDefault();
      const biz = b.dataset.consult || (pageBiz !== 'home' ? pageBiz : '');
      prepare(biz, b.dataset.intent || (biz === pageBiz ? document.body.dataset.intent : ''));
      go(biz || 'choose');
      typeof dlg.showModal === 'function' ? dlg.showModal() : dlg.setAttribute('open', '');
      trackConsult(biz, b.dataset.from || 'cta');
    }));
    $$('[data-go]', dlg).forEach(b => b.addEventListener('click', () => {
      prepare(b.dataset.go, b.dataset.go === pageBiz ? document.body.dataset.intent : '');
      go(b.dataset.go);
      if (b.dataset.go !== 'choose') trackConsult(b.dataset.go, 'dialog');
    }));
    dlg.addEventListener('click', event => {
      const link = event.target.closest('.c-links a');
      const biz = link?.closest('[data-pane]')?.dataset.pane;
      if (!biz || biz === 'choose') return;
      const channel = link.protocol === 'mailto:' ? 'email' : link.dataset.label;
      if (channel) track('consult_channel_clicked', { ...contactContext(biz), contact_channel: channel });
    });
    $$('.c-x', dlg).forEach(b => b.addEventListener('click', () => dlg.close()));
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }

  /* Outbound + Taobao tracking */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="http"]');
    if (!a || a.host === location.host) return;
    track(/taobao|tb\.cn/.test(a.host) ? 'taobao_click' : 'outbound_click', { url: a.href, label: a.dataset.label || a.textContent.trim().slice(0, 40) });
  });

  /* Drag-scroll strips */
  $$('.strip').forEach(s => {
    let down = false, sx = 0, sl = 0, moved = false;
    s.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = s.scrollLeft; });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 4) { moved = true; s.classList.add('is-drag'); }
      s.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => { down = false; s.classList.remove('is-drag'); });
    s.addEventListener('click', e => { if (moved) e.preventDefault(); }, true);
  });
})();
