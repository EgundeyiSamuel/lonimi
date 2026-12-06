/* LONIMI portfolio: renders work + shorts from content.json and handles the page interactions. */
(function () {
  'use strict';

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var icons = function () { if (window.lucide) window.lucide.createIcons(); };

  /* ---------- scroll reveal ---------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
  }, { threshold: 0.12 }) : null;
  var watchReveal = function (root) {
    (root || document).querySelectorAll('.reveal:not(.visible)').forEach(function (el) {
      if (io) io.observe(el); else el.classList.add('visible');
    });
  };

  /* ---------- mobile menu ---------- */
  var toggle = document.getElementById('menu-toggle');
  var links = document.getElementById('nav-links');
  toggle.addEventListener('click', function () {
    var open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  links.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- player modal ---------- */
  var modal = document.getElementById('player-modal');
  var panel = document.getElementById('modal-panel');
  var media = document.getElementById('modal-media');
  var mTitle = document.getElementById('modal-title');
  var mCaption = document.getElementById('modal-caption');
  var lastFocus = null;

  /* Turn a YouTube / Vimeo / Google Drive link into an embeddable player URL. Returns null for direct video files. */
  function embedFor(url) {
    var m;
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i)))
      return { src: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0&playsinline=1&modestbranding=1', vertical: /\/shorts\//i.test(url) };
    if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([\da-f]+))?/i))) {
      var hash = m[2] || (url.match(/[?&]h=([\da-f]+)/i) || [])[1];
      return { src: 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1' + (hash ? '&h=' + hash : '') };
    }
    if ((m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})/i)))
      return { src: 'https://drive.google.com/file/d/' + m[1] + '/preview' };
    return null;
  }

  function openPlayer(opts) {
    lastFocus = document.activeElement;
    mTitle.textContent = opts.title || '';
    mCaption.textContent = opts.caption || '';
    media.innerHTML = '';
    var emb = opts.video && /^https?:\/\//i.test(opts.video) ? embedFor(opts.video) : null;
    var vertical = opts.orientation ? opts.orientation === 'vertical' : (emb && emb.vertical) || !!opts.vertical;
    panel.classList.toggle('vertical', vertical);
    media.classList.toggle('landscape', !vertical);
    if (emb) {
      var box = document.createElement('div');
      box.className = 'embed' + (vertical ? ' vertical' : '');
      box.innerHTML = '<iframe src="' + esc(emb.src) + '" title="' + esc(opts.title || 'Video') + '" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>';
      media.appendChild(box);
    } else if (opts.video) {
      var v = document.createElement('video');
      v.src = opts.video;
      if (opts.poster) v.poster = opts.poster;
      v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
      if (!opts.orientation) v.addEventListener('loadedmetadata', function () {
        var vert = v.videoHeight > v.videoWidth;
        panel.classList.toggle('vertical', vert);
        media.classList.toggle('landscape', !vert);
      });
      media.appendChild(v);
    } else if (opts.still) {
      media.classList.remove('landscape');
      media.innerHTML = '<div class="modal-image" style="width:100%"><img src="' + esc(opts.still) + '" alt=""></div>';
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.getElementById('modal-close').focus();
  }
  function closePlayer() {
    var v = media.querySelector('video');
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    var f = media.querySelector('iframe');
    if (f) f.src = 'about:blank';
    media.innerHTML = '';
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  document.getElementById('modal-close').addEventListener('click', closePlayer);
  modal.addEventListener('click', function (e) { if (e.target === modal) closePlayer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) closePlayer(); });

  /* ---------- work filters ---------- */
  var activeFilter = 'all';
  function applyFilter() {
    document.querySelectorAll('#work-grid .project-card').forEach(function (card) {
      card.hidden = !(activeFilter === 'all' || card.dataset.category === activeFilter);
    });
  }
  document.querySelectorAll('.filter').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeFilter = btn.dataset.filter;
      document.querySelectorAll('.filter').forEach(function (b) {
        var on = b === btn; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      applyFilter();
    });
  });

  /* ---------- render content ---------- */
  function workCard(item, i) {
    var hasVideo = !!item.video;
    var img = item.poster ? '<img class="poster" src="' + esc(item.poster) + '" alt="' + esc(item.alt || item.title || 'Project still') + '" loading="lazy">' : '';
    return '<article class="project-card' + (i === 0 ? ' featured' : '') + ' reveal" data-category="' + esc(item.category || 'long-form') + '"' +
      (hasVideo ? ' tabindex="0" role="button" aria-label="Play ' + esc(item.title) + '"' : ' style="cursor:default"') + ' data-index="' + i + '">' +
      '<div class="project-image">' + img +
      '<span class="mini-play" aria-hidden="true"><i data-lucide="play"></i></span><span class="runtime">' + esc(item.runtime || '') + '</span><span class="crop"></span></div>' +
      '<div class="project-meta"><div><h3>' + esc(item.title) + '</h3><p>' + esc(item.meta) + '</p></div><span class="arrow" aria-hidden="true">↗</span></div>' +
      '</article>';
  }
  function shortCard(item, i) {
    var img = item.poster ? '<img class="poster" src="' + esc(item.poster) + '" alt="' + esc(item.caption || 'Short-form still') + '" loading="lazy">' : '';
    return '<article class="reveal">' +
      '<button class="short-frame" type="button" data-index="' + i + '"' + (item.video ? ' aria-label="Play ' + esc(item.caption) + '"' : ' style="cursor:default" tabindex="-1"') + '>' + img +
      '<span class="mini-play" aria-hidden="true"><i data-lucide="play"></i></span><span class="crop"></span></button>' +
      '<p class="short-caption">' + esc(item.caption) + '</p>' +
      '<div class="short-number">' + esc(item.number || (String(i + 1).padStart(2, '0') + ' / VERTICAL FRAME')) + '</div>' +
      '</article>';
  }

  function render(content) {
    var work = content.work || [], shorts = content.shorts || [];
    var wg = document.getElementById('work-grid');
    wg.innerHTML = work.map(workCard).join('');
    wg.querySelectorAll('.project-card[role="button"]').forEach(function (card) {
      var item = work[+card.dataset.index];
      var play = function () { openPlayer({ title: item.title, caption: item.meta, video: item.video, poster: item.poster, orientation: item.orientation }); };
      card.addEventListener('click', play);
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } });
    });
    var sg = document.getElementById('short-grid');
    sg.innerHTML = shorts.map(shortCard).join('');
    sg.querySelectorAll('.short-frame').forEach(function (btn) {
      var item = shorts[+btn.dataset.index];
      if (!item.video) return;
      btn.addEventListener('click', function () { openPlayer({ title: item.caption, caption: item.number, video: item.video, poster: item.poster, orientation: item.orientation || 'vertical' }); });
    });

    var about = content.about;
    if (about) {
      var grid = document.getElementById('about-grid'), wrap = document.getElementById('about-photo-wrap');
      var img = document.getElementById('about-photo'), note = document.getElementById('about-note');
      if (about.photo) {
        img.src = about.photo; img.alt = 'Portrait of LONIMI';
        img.style.objectPosition = 'center ' + (about.position || 'center');
        note.hidden = true; wrap.hidden = false; grid.classList.remove('no-photo');
      } else {
        wrap.hidden = true; grid.classList.add('no-photo');
      }
    }

    var reel = content.showreel || {};
    if (reel.poster) document.getElementById('showreel-image').src = reel.poster;
    document.getElementById('showreel-open').onclick = function () {
      if (reel.video) openPlayer({ title: reel.title || 'Showreel', caption: reel.caption || '', video: reel.video, poster: reel.poster, orientation: reel.orientation });
      else openPlayer({ title: 'Showreel placeholder', caption: 'Temporary cinematic still. Showreel video to be added.', still: reel.poster || 'pexels-23384400.jpg' });
    };

    applyFilter();
    icons();
    watchReveal();
  }

  icons();
  watchReveal();
  fetch('content.json?v=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(function (err) { console.error('Could not load content.json', err); });
})();
