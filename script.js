(() => {
  const stack = document.getElementById('brochureStack');
  const pages = Array.from(document.querySelectorAll('.a4-page'));
  const navLinks = Array.from(document.querySelectorAll('[data-page-link]'));
  const pageCounter = document.getElementById('pageCounter');
  const viewButtons = Array.from(document.querySelectorAll('[data-view-mode]'));
  const printBrochureBtn = document.getElementById('printBrochureBtn');

  // Default to Book View on page load / refresh
  let currentMode = 'book';
  let activePageNum = 1;
  let readerOpen = false;
  let readerLayout = 'book'; // 'book' (2-page spreads) or 'single' (1-by-1 page turn)
  let currentReaderIdx = 0;
  let readerZoom = 1;

  const btnOpenBookView = document.getElementById('btnOpenBookView');
  const bookReaderOverlay = document.getElementById('bookReaderOverlay');
  const brStage = document.getElementById('brStage');
  const brBookSpread = document.getElementById('brBookSpread');
  const brSpreadCounter = document.getElementById('brSpreadCounter');
  const brSpreadSelect = document.getElementById('brSpreadSelect');
  const brModeBook = document.getElementById('brModeBook');
  const brModeSingle = document.getElementById('brModeSingle');
  const brPrevBtn = document.getElementById('brPrevBtn');
  const brNextBtn = document.getElementById('brNextBtn');
  const brFirstBtn = document.getElementById('brFirstBtn');
  const brFooterPrevBtn = document.getElementById('brFooterPrevBtn');
  const brFooterNextBtn = document.getElementById('brFooterNextBtn');
  const brLastBtn = document.getElementById('brLastBtn');
  const brDots = document.getElementById('brDots');
  const brZoomOut = document.getElementById('brZoomOut');
  const brZoomFit = document.getElementById('brZoomFit');
  const brZoomIn = document.getElementById('brZoomIn');
  const brFullscreenBtn = document.getElementById('brFullscreenBtn');
  const brCloseBtn = document.getElementById('brCloseBtn');

  // Wrap every .a4-page in an .a4-scale-wrap so scaled A4 sheets collapse vertical whitespace cleanly
  const wraps = pages.map((page) => {
    const wrap = document.createElement('div');
    wrap.className = 'a4-scale-wrap';
    page.parentNode.insertBefore(wrap, page);
    wrap.appendChild(page);
    return { wrap, page };
  });

  function getPageBaseSize() {
    const first = pages[0];
    return {
      width: first.offsetWidth || 794,
      height: first.offsetHeight || 1123,
    };
  }

  function rebuildDOMForMode(mode) {
    // Detach any existing .book-spread containers cleanly
    const existingSpreads = Array.from(stack.querySelectorAll('.book-spread'));
    wraps.forEach(({ wrap }) => {
      wrap.classList.remove('is-left-page', 'is-right-page');
      stack.appendChild(wrap);
    });
    existingSpreads.forEach((s) => s.remove());

    stack.classList.remove('book-mode', 'overview-mode');

    if (mode === 'book') {
      stack.classList.add('book-mode');

      // Page 1: Standalone Front Book Cover
      if (wraps[0]) {
        const coverSpread = document.createElement('div');
        coverSpread.className = 'book-spread is-cover-sheet';
        coverSpread.appendChild(wraps[0].wrap);
        stack.appendChild(coverSpread);
      }

      // Interior Facing 2-page Open Book Spreads, keeping Back Cover standalone
      const hasBackCover = wraps.length > 1 && wraps[wraps.length - 1].page.classList.contains('page-backcover');
      const interiorEnd = hasBackCover ? wraps.length - 1 : wraps.length;

      for (let i = 1; i < interiorEnd; i += 2) {
        const spread = document.createElement('div');
        spread.className = 'book-spread';
        const left = wraps[i];
        const right = i + 1 < interiorEnd ? wraps[i + 1] : null;

        if (left && right) {
          left.wrap.classList.add('is-left-page');
          right.wrap.classList.add('is-right-page');
          spread.appendChild(left.wrap);
          spread.appendChild(right.wrap);
        } else if (left) {
          spread.classList.add('is-cover-sheet');
          spread.appendChild(left.wrap);
        }
        stack.appendChild(spread);
      }

      if (hasBackCover) {
        const backSpread = document.createElement('div');
        backSpread.className = 'book-spread is-cover-sheet';
        backSpread.appendChild(wraps[wraps.length - 1].wrap);
        stack.appendChild(backSpread);
      }
    } else if (mode === 'grid') {
      stack.classList.add('overview-mode');
    }
  }

  function applyResponsiveScale() {
    if (window.matchMedia && window.matchMedia('print').matches) {
      wraps.forEach(({ wrap, page }) => {
        wrap.style.width = '';
        wrap.style.height = '';
        page.style.transform = '';
        page.style.transformOrigin = '';
        page.style.position = '';
        page.style.top = '';
        page.style.left = '';
      });
      return;
    }
    const { width: baseW, height: baseH } = getPageBaseSize();
    let scale = 1;

    if (currentMode === 'book') {
      const maxSpreadW = Math.min(1340, Math.max(300, window.innerWidth - 48));
      scale = Math.min(0.84, maxSpreadW / (baseW * 2));
    } else if (currentMode === 'grid') {
      const targetW = Math.min(280, Math.max(240, window.innerWidth - 48));
      scale = targetW / baseW;
    } else {
      const availableW = Math.max(280, window.innerWidth - 32);
      scale = availableW < baseW ? availableW / baseW : 1;
    }

    wraps.forEach(({ wrap, page }) => {
      if (scale < 1) {
        wrap.style.width = `${Math.round(baseW * scale)}px`;
        wrap.style.height = `${Math.round(baseH * scale)}px`;
        page.style.transform = `scale(${scale})`;
        page.style.transformOrigin = 'top left';
        page.style.position = 'absolute';
        page.style.top = '0';
        page.style.left = '0';
      } else {
        wrap.style.width = `${baseW}px`;
        wrap.style.height = `${baseH}px`;
        page.style.transform = '';
        page.style.transformOrigin = '';
        page.style.position = '';
        page.style.top = '';
        page.style.left = '';
      }
    });
  }

  function setActivePage(pageNum) {
    const n = Number(pageNum);
    activePageNum = n;
    if (currentMode === 'book') {
      if (n === 1) {
        pageCounter.textContent = `Cover (1) / ${pages.length}`;
        navLinks.forEach((link) => {
          link.classList.toggle('active', Number(link.getAttribute('data-page-link')) === 1);
        });
        return;
      }
      const hasBackCover = pages.length > 1 && pages[pages.length - 1].classList.contains('page-backcover');
      const interiorLast = hasBackCover ? pages.length - 1 : pages.length;
      if (hasBackCover && n === pages.length) {
        pageCounter.textContent = `Back Cover (${n}) / ${pages.length}`;
        navLinks.forEach((link) => {
          link.classList.toggle('active', Number(link.getAttribute('data-page-link')) === n);
        });
        return;
      }
      const spreadStart = n % 2 === 0 ? n : n - 1;
      const spreadEnd = Math.min(interiorLast, spreadStart + 1);
      pageCounter.textContent =
        spreadStart === spreadEnd
          ? `Page ${spreadStart} / ${pages.length}`
          : `Pages ${spreadStart}–${spreadEnd} / ${pages.length}`;
      navLinks.forEach((link) => {
        const linkPage = Number(link.getAttribute('data-page-link'));
        const isInSpread = linkPage === spreadStart || linkPage === spreadEnd;
        link.classList.toggle('active', isInSpread);
      });
    } else {
      pageCounter.textContent = `Page ${n} / ${pages.length}`;
      navLinks.forEach((link) => {
        const isMatch = link.getAttribute('data-page-link') === String(n);
        link.classList.toggle('active', isMatch);
      });
    }
  }

  function setViewMode(mode, { scrollToTop = false, preservePage = false } = {}) {
    const rememberedPage = activePageNum || 1;
    currentMode = mode;
    viewButtons.forEach((btn) => {
      const active = btn.getAttribute('data-view-mode') === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    rebuildDOMForMode(mode);
    applyResponsiveScale();
    if (preservePage && mode !== 'grid' && rememberedPage > 1) {
      scrollToPage(rememberedPage, true);
    } else {
      setActivePage(1);
      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  let scrollLockUntil = 0;

  function syncActiveOnScroll() {
    if (currentMode === 'grid' || Date.now() < scrollLockUntil) return;
    const toolbar = document.querySelector('.site-toolbar');
    const headerH = toolbar ? toolbar.offsetHeight : 0;

    // If scrolled to the very bottom of the page, highlight the last page/spread
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 6) {
      setActivePage(pages.length);
      return;
    }

    const focusY = headerH + Math.min(260, (window.innerHeight - headerH) * 0.35);
    let bestPage = 1;
    let bestDist = Infinity;

    wraps.forEach(({ wrap, page }) => {
      const rect = wrap.getBoundingClientRect();
      const centerY = rect.top + rect.height * 0.45;
      const dist = Math.abs(centerY - focusY);
      if (dist < bestDist) {
        bestDist = dist;
        bestPage = page.getAttribute('data-page') || 1;
      }
    });

    setActivePage(bestPage);
  }

  let scrollRaf = null;
  window.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = null;
      syncActiveOnScroll();
    });
  }, { passive: true });

  function scrollToPage(pageNum, instant = false) {
    if (readerOpen) {
      goToReaderStep(getStepIdxForPage(pageNum));
      return;
    }
    const target = document.getElementById(`page-${pageNum}`);
    if (!target) return;
    if (currentMode === 'grid') {
      setViewMode('book');
    }
    const wrap = target.parentElement;
    const scrollTarget = currentMode === 'book' ? wrap.closest('.book-spread') || wrap : wrap;
    const toolbar = document.querySelector('.site-toolbar');
    const offset = (toolbar ? toolbar.offsetHeight : 0) + 16;
    const targetTop = scrollTarget.getBoundingClientRect().top + window.scrollY - offset;
    scrollLockUntil = Date.now() + 700;
    setActivePage(pageNum);
    window.scrollTo({ top: Math.max(0, targetTop), behavior: instant ? 'auto' : 'smooth' });
  }

  const tocLinks = Array.from(document.querySelectorAll('.p3-toc-list a[data-page-link]'));
  [...navLinks, ...tocLinks].forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      scrollToPage(link.getAttribute('data-page-link'));
    });
  });

  // Clicking a page thumbnail in Spread Grid jumps straight to that page's spread in Book View
  wraps.forEach(({ wrap, page }) => {
    wrap.addEventListener('click', () => {
      if (readerOpen || currentMode !== 'grid') return;
      const pageNum = page.getAttribute('data-page');
      setViewMode('book');
      scrollToPage(pageNum);
    });
  });

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-view-mode');
      if (mode && mode !== currentMode) {
        setViewMode(mode, { scrollToTop: mode === 'grid', preservePage: mode !== 'grid' });
      }
    });
  });

  function prepareForPrint() {
    if (readerOpen) {
      closeBookReader();
    }
    rebuildDOMForMode('single');
    wraps.forEach(({ wrap, page }) => {
      wrap.style.width = '';
      wrap.style.height = '';
      page.style.transform = '';
      page.style.transformOrigin = '';
      page.style.position = '';
      page.style.top = '';
      page.style.left = '';
    });
  }

  printBrochureBtn.addEventListener('click', () => {
    prepareForPrint();
    window.print();
  });

  window.addEventListener('beforeprint', prepareForPrint);

  // ---------------- Proper Interactive 3D Flipbook Reader ----------------
  function buildBookSteps() {
    const steps = [{ type: 'cover', left: null, right: 0, label: `Cover (1) / ${pages.length}`, short: '1 Cover (Front)' }];
    const hasBackCoverSheet = wraps.length > 1 && wraps[wraps.length - 1].page.classList.contains('page-backcover');
    const readerInteriorEnd = hasBackCoverSheet ? wraps.length - 1 : wraps.length;

    for (let i = 1; i < readerInteriorEnd; i += 2) {
      if (i + 1 < readerInteriorEnd) {
        const leftPage = i + 1;
        const rightPage = i + 2;
        const leftTitle = pages[i].getAttribute('data-title') || `Page ${leftPage}`;
        const rightTitle = pages[i + 1].getAttribute('data-title') || `Page ${rightPage}`;
        steps.push({
          type: 'spread',
          left: i,
          right: i + 1,
          label: `Pages ${leftPage}–${rightPage} / ${pages.length}`,
          short: `${leftPage}–${rightPage} ${leftTitle} & ${rightTitle}`,
        });
      } else {
        const leftPage = i + 1;
        const leftTitle = pages[i].getAttribute('data-title') || `Page ${leftPage}`;
        steps.push({
          type: 'spread-endpaper',
          left: i,
          right: 'endpaper',
          label: `Page ${leftPage} / ${pages.length}`,
          short: `${leftPage} ${leftTitle}`,
        });
      }
    }

    if (hasBackCoverSheet) {
      const lastNum = wraps.length;
      steps.push({
        type: 'backcover',
        left: wraps.length - 1,
        right: null,
        label: `Back Cover (${lastNum}) / ${pages.length}`,
        short: `${lastNum} Back Cover & Contact`,
      });
    }
    return steps;
  }

  function buildSingleSteps() {
    return pages.map((page, idx) => {
      const num = idx + 1;
      const title = page.getAttribute('data-title') || `Page ${num}`;
      const label =
        num === 1
          ? `Cover (1) / ${pages.length}`
          : num === pages.length
            ? `Back Cover (${num}) / ${pages.length}`
            : `Page ${num} / ${pages.length}`;
      return {
        type: 'single',
        left: null,
        right: idx,
        label,
        short: `${num} ${title}`,
      };
    });
  }

  const bookSteps = buildBookSteps();
  const singleSteps = buildSingleSteps();

  function getActiveSteps() {
    return readerLayout === 'single' ? singleSteps : bookSteps;
  }

  function getCurrentPrimaryPageNum() {
    const steps = getActiveSteps();
    const s = steps[currentReaderIdx] || steps[0];
    if (!s) return 1;
    if (typeof s.left === 'number') return s.left + 1;
    if (typeof s.right === 'number') return s.right + 1;
    return 1;
  }

  function getStepIdxForPage(pageNum, layout = readerLayout) {
    const idx = Math.max(0, Math.min(wraps.length - 1, Number(pageNum) - 1));
    const steps = layout === 'single' ? singleSteps : bookSteps;
    const found = steps.findIndex((s) => s.left === idx || s.right === idx);
    return found >= 0 ? found : 0;
  }

  // Reader 3D Book Shell Elements
  let shellParts = null;

  function createEndpaperNode() {
    const el = document.createElement('div');
    el.className = 'br-endpaper';
    el.innerHTML = `
      <div class="br-endpaper-frame">
        <img src="assets/logo-emblem.png" alt="Sarojini Emblem" class="br-endpaper-logo" />
        <div class="br-endpaper-title">Sarojini Group of Institutions</div>
        <div class="br-endpaper-sub">Bengaluru · Est. 2004</div>
        <p class="br-endpaper-note">Admissions &amp; Campus Enquiries<br/>+91 8748970735 · www.sarojinicollege.edu.in<br/><br/>Turn this leaf for Back Cover →</p>
      </div>
    `;
    return el;
  }

  function createSinglePaperBackNode() {
    const el = document.createElement('div');
    el.className = 'br-single-paper-back';
    el.innerHTML = `
      <img src="assets/logo-emblem.png" alt="" />
      <span>Sarojini Brochure</span>
    `;
    return el;
  }

  function ensureShellParts() {
    if (shellParts || !brBookSpread) return shellParts;
    brBookSpread.innerHTML = '';

    const backing = document.createElement('div');
    backing.className = 'br-book-backing';

    const stackLeft = document.createElement('div');
    stackLeft.className = 'br-edge-stack br-edge-stack-left';

    const stackRight = document.createElement('div');
    stackRight.className = 'br-edge-stack br-edge-stack-right';

    function makeSlot(extraClass, gutterClass) {
      const slot = document.createElement('div');
      slot.className = `br-book-slot ${extraClass}`;
      const mount = document.createElement('div');
      mount.className = 'br-slot-mount';
      slot.appendChild(mount);

      if (gutterClass) {
        const gutter = document.createElement('div');
        gutter.className = `br-gutter-shadow ${gutterClass}`;
        slot.appendChild(gutter);
      }

      const underShadow = document.createElement('div');
      underShadow.className = 'br-under-shadow';
      slot.appendChild(underShadow);

      return { slot, mount, underShadow };
    }

    const leftSlot = makeSlot('br-slot-left', 'br-gutter-left');
    const rightSlot = makeSlot('br-slot-right', 'br-gutter-right');
    const singleSlot = makeSlot('br-slot-single', null);

    const flipLeaf = document.createElement('div');
    flipLeaf.className = 'br-flip-leaf';
    flipLeaf.hidden = true;

    const leafFront = document.createElement('div');
    leafFront.className = 'br-leaf-face br-leaf-front';
    const leafFrontMount = document.createElement('div');
    leafFrontMount.className = 'br-leaf-mount';
    const leafFrontShade = document.createElement('div');
    leafFrontShade.className = 'br-leaf-shade';
    leafFront.appendChild(leafFrontMount);
    leafFront.appendChild(leafFrontShade);

    const leafBack = document.createElement('div');
    leafBack.className = 'br-leaf-face br-leaf-back';
    const leafBackMount = document.createElement('div');
    leafBackMount.className = 'br-leaf-mount';
    const leafBackShade = document.createElement('div');
    leafBackShade.className = 'br-leaf-shade';
    leafBack.appendChild(leafBackMount);
    leafBack.appendChild(leafBackShade);

    flipLeaf.appendChild(leafFront);
    flipLeaf.appendChild(leafBack);

    brBookSpread.appendChild(backing);
    brBookSpread.appendChild(stackLeft);
    brBookSpread.appendChild(stackRight);
    brBookSpread.appendChild(leftSlot.slot);
    brBookSpread.appendChild(rightSlot.slot);
    brBookSpread.appendChild(singleSlot.slot);
    brBookSpread.appendChild(flipLeaf);

    shellParts = {
      backing,
      stackLeft,
      stackRight,
      leftSlot,
      rightSlot,
      singleSlot,
      flipLeaf,
      leafFront,
      leafFrontMount,
      leafFrontShade,
      leafBack,
      leafBackMount,
      leafBackShade,
      endpaper: createEndpaperNode(),
      singlePaperBack: createSinglePaperBackNode(),
    };

    return shellParts;
  }

  function computeReaderGeometry() {
    const { width: baseW, height: baseH } = getPageBaseSize();
    const cols = readerLayout === 'single' ? 1 : 2;
    const availW = Math.max(280, (brStage ? brStage.clientWidth : window.innerWidth) - 136);
    const availH = Math.max(260, (brStage ? brStage.clientHeight : window.innerHeight - 108) - 24);
    const fitScale = Math.min(availW / (baseW * cols), availH / baseH, 0.96);
    const finalScale = Math.max(0.32, Math.min(1.65, fitScale * readerZoom));
    const pageW = Math.round(baseW * finalScale);
    const pageH = Math.round(baseH * finalScale);
    return { baseW, baseH, scale: finalScale, pageW, pageH, cols };
  }

  let readerGeo = null;

  function applyScaleToAllReaderPages(geo) {
    wraps.forEach(({ wrap, page }) => {
      wrap.classList.remove('is-left-page', 'is-right-page');
      wrap.style.width = `${geo.pageW}px`;
      wrap.style.height = `${geo.pageH}px`;
      page.style.transform = `scale(${geo.scale})`;
      page.style.transformOrigin = 'top left';
      page.style.position = 'absolute';
      page.style.top = '0';
      page.style.left = '0';
    });
  }

  function mountSlotSpec(mountEl, spec, geo) {
    mountEl.innerHTML = '';
    if (spec === null || spec === undefined) return false;
    if (spec === 'endpaper') {
      const ep = shellParts.endpaper;
      ep.style.width = `${geo.pageW}px`;
      ep.style.height = `${geo.pageH}px`;
      mountEl.appendChild(ep);
      return true;
    }
    if (spec === 'paper-back') {
      const pb = shellParts.singlePaperBack;
      pb.style.width = `${geo.pageW}px`;
      pb.style.height = `${geo.pageH}px`;
      mountEl.appendChild(pb);
      return true;
    }
    const entry = wraps[spec];
    if (!entry) return false;
    mountEl.appendChild(entry.wrap);
    return true;
  }

  function getShellCenterShift(stepIdx, geo) {
    if (readerLayout === 'single') return 0;
    const s = bookSteps[stepIdx];
    if (!s) return 0;
    if (s.type === 'cover') return -geo.pageW * 0.5;
    if (s.type === 'backcover') return geo.pageW * 0.5;
    return 0;
  }

  function updatePaperStacks(stepIdx, geo) {
    if (!shellParts) return;
    const steps = getActiveSteps();
    const total = Math.max(1, steps.length - 1);
    const ratio = stepIdx / total;
    const { stackLeft, stackRight, backing } = shellParts;

    if (readerLayout === 'single') {
      const rPx = stepIdx < total ? Math.max(2, Math.round(10 * (1 - ratio))) : 0;
      const lPx = stepIdx > 0 ? Math.max(2, Math.round(4 * ratio)) : 0;
      stackLeft.style.left = '0px';
      stackLeft.style.width = `${lPx}px`;
      stackLeft.hidden = lPx <= 0;
      stackRight.style.right = '0px';
      stackRight.style.width = `${rPx}px`;
      stackRight.hidden = rPx <= 0;
      backing.hidden = true;
      return;
    }

    const s = steps[stepIdx];
    if (s.type === 'cover') {
      stackLeft.hidden = true;
      stackRight.style.right = '0px';
      stackRight.style.width = '11px';
      stackRight.hidden = false;
      backing.hidden = false;
      backing.style.left = `${geo.pageW - 3}px`;
      backing.style.width = `${geo.pageW + 10}px`;
    } else if (s.type === 'backcover') {
      stackRight.hidden = true;
      stackLeft.style.left = '0px';
      stackLeft.style.width = '11px';
      stackLeft.hidden = false;
      backing.hidden = false;
      backing.style.left = '-6px';
      backing.style.width = `${geo.pageW + 10}px`;
    } else {
      const lPx = Math.max(2, Math.round(2 + ratio * 9));
      const rPx = Math.max(2, Math.round(11 - ratio * 9));
      stackLeft.style.left = '0px';
      stackLeft.style.width = `${lPx}px`;
      stackLeft.hidden = false;
      stackRight.style.right = '0px';
      stackRight.style.width = `${rPx}px`;
      stackRight.hidden = false;
      backing.hidden = false;
      backing.style.left = '-5px';
      backing.style.width = `${geo.pageW * 2 + 10}px`;
    }
  }

  function populateReaderSelect() {
    if (!brSpreadSelect) return;
    const steps = getActiveSteps();
    brSpreadSelect.innerHTML = '';
    steps.forEach((step, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = step.short;
      brSpreadSelect.appendChild(opt);
    });
    brSpreadSelect.value = String(currentReaderIdx);
  }

  function buildReaderDots() {
    if (!brDots) return;
    const steps = getActiveSteps();
    brDots.innerHTML = '';
    steps.forEach((step, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'br-dot';
      dot.setAttribute('aria-label', step.label);
      dot.setAttribute('title', step.short);
      dot.addEventListener('click', () => {
        if (idx === currentReaderIdx) return;
        goToReaderStep(idx, idx > currentReaderIdx ? 'next' : 'prev');
      });
      brDots.appendChild(dot);
    });
  }

  function updateReaderChrome(displayIdx = currentReaderIdx) {
    const steps = getActiveSteps();
    const s = steps[displayIdx] || steps[0];
    if (brSpreadCounter && s) brSpreadCounter.textContent = s.label;
    if (brSpreadSelect) brSpreadSelect.value = String(displayIdx);

    const atStart = displayIdx <= 0;
    const atEnd = displayIdx >= steps.length - 1;
    if (brPrevBtn) brPrevBtn.disabled = atStart;
    if (brFooterPrevBtn) brFooterPrevBtn.disabled = atStart;
    if (brFirstBtn) brFirstBtn.disabled = atStart;
    if (brNextBtn) brNextBtn.disabled = atEnd;
    if (brFooterNextBtn) brFooterNextBtn.disabled = atEnd;
    if (brLastBtn) brLastBtn.disabled = atEnd;

    if (brModeBook) {
      const active = readerLayout === 'book';
      brModeBook.classList.toggle('is-active', active);
      brModeBook.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (brModeSingle) {
      const active = readerLayout === 'single';
      brModeSingle.classList.toggle('is-active', active);
      brModeSingle.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    if (brDots) {
      Array.from(brDots.children).forEach((dot, idx) => {
        dot.classList.toggle('is-active', idx === displayIdx);
        if (idx === displayIdx && dot.scrollIntoView) {
          dot.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    }
    if (brZoomFit) {
      brZoomFit.textContent = Math.abs(readerZoom - 1) < 0.02 ? 'Fit' : `${Math.round(readerZoom * 100)}%`;
    }
    if (brStage) {
      brStage.classList.toggle('is-zoomed', readerZoom > 1.03);
    }
  }

  function renderRestState() {
    if (!readerOpen || !brBookSpread) return;
    const parts = ensureShellParts();
    const geo = computeReaderGeometry();
    readerGeo = geo;
    applyScaleToAllReaderPages(geo);

    const steps = getActiveSteps();
    const s = steps[currentReaderIdx] || steps[0];
    const shellW = readerLayout === 'single' ? geo.pageW : geo.pageW * 2;
    brBookSpread.style.width = `${shellW}px`;
    brBookSpread.style.height = `${geo.pageH}px`;
    brBookSpread.style.transform = `translateX(${getShellCenterShift(currentReaderIdx, geo)}px)`;

    parts.flipLeaf.hidden = true;
    parts.flipLeaf.style.transform = '';
    parts.flipLeaf.style.opacity = '1';
    parts.leafFrontMount.innerHTML = '';
    parts.leafBackMount.innerHTML = '';
    parts.leftSlot.underShadow.style.opacity = '0';
    parts.rightSlot.underShadow.style.opacity = '0';
    parts.singleSlot.underShadow.style.opacity = '0';

    if (readerLayout === 'single') {
      parts.leftSlot.slot.hidden = true;
      parts.rightSlot.slot.hidden = true;
      parts.singleSlot.slot.hidden = false;
      parts.singleSlot.slot.style.width = `${geo.pageW}px`;
      parts.singleSlot.slot.style.height = `${geo.pageH}px`;
      mountSlotSpec(parts.singleSlot.mount, s.right, geo);
    } else {
      parts.singleSlot.slot.hidden = true;

      const hasLeft = s.left !== null && s.left !== undefined;
      const hasRight = s.right !== null && s.right !== undefined;
      parts.leftSlot.slot.hidden = !hasLeft;
      parts.rightSlot.slot.hidden = !hasRight;

      parts.leftSlot.slot.style.width = `${geo.pageW}px`;
      parts.leftSlot.slot.style.height = `${geo.pageH}px`;
      parts.rightSlot.slot.style.width = `${geo.pageW}px`;
      parts.rightSlot.slot.style.height = `${geo.pageH}px`;

      mountSlotSpec(parts.leftSlot.mount, hasLeft ? s.left : null, geo);
      mountSlotSpec(parts.rightSlot.mount, hasRight ? s.right : null, geo);
    }

    updatePaperStacks(currentReaderIdx, geo);
    updateReaderChrome(currentReaderIdx);
  }

  // Unified 3D Flip Animation & Pointer Drag State
  let flipState = null;
  let flipRafId = null;

  function cancelFlipRaf() {
    if (flipRafId !== null) {
      cancelAnimationFrame(flipRafId);
      flipRafId = null;
    }
  }

  function setupFlipScene(fromIdx, toIdx, dir) {
    const parts = ensureShellParts();
    const geo = computeReaderGeometry();
    readerGeo = geo;
    applyScaleToAllReaderPages(geo);
    const steps = getActiveSteps();
    const fromStep = steps[fromIdx];
    const toStep = steps[toIdx];

    const shellW = readerLayout === 'single' ? geo.pageW : geo.pageW * 2;
    brBookSpread.style.width = `${shellW}px`;
    brBookSpread.style.height = `${geo.pageH}px`;

    parts.flipLeaf.hidden = false;
    parts.flipLeaf.style.width = `${geo.pageW}px`;
    parts.flipLeaf.style.height = `${geo.pageH}px`;
    parts.flipLeaf.style.opacity = '1';

    if (readerLayout === 'single') {
      parts.leftSlot.slot.hidden = true;
      parts.rightSlot.slot.hidden = true;
      parts.singleSlot.slot.hidden = false;
      parts.singleSlot.slot.style.width = `${geo.pageW}px`;
      parts.singleSlot.slot.style.height = `${geo.pageH}px`;
      parts.flipLeaf.style.left = '0px';

      if (dir === 'next') {
        mountSlotSpec(parts.singleSlot.mount, toStep.right, geo);
        mountSlotSpec(parts.leafFrontMount, fromStep.right, geo);
        mountSlotSpec(parts.leafBackMount, 'paper-back', geo);
      } else {
        mountSlotSpec(parts.singleSlot.mount, fromStep.right, geo);
        mountSlotSpec(parts.leafFrontMount, toStep.right, geo);
        mountSlotSpec(parts.leafBackMount, 'paper-back', geo);
      }
    } else {
      parts.singleSlot.slot.hidden = true;
      parts.flipLeaf.style.left = `${geo.pageW}px`;

      const forward = dir === 'next';
      const leftBaseStep = forward ? fromStep : toStep;
      const rightBaseStep = forward ? toStep : fromStep;
      const leafFrontSpec = (forward ? fromStep : toStep).right;
      const leafBackSpec = (forward ? toStep : fromStep).left;

      const hasLeft = leftBaseStep.left !== null && leftBaseStep.left !== undefined;
      const hasRight = rightBaseStep.right !== null && rightBaseStep.right !== undefined;

      parts.leftSlot.slot.hidden = !hasLeft;
      parts.rightSlot.slot.hidden = !hasRight;
      parts.leftSlot.slot.style.width = `${geo.pageW}px`;
      parts.leftSlot.slot.style.height = `${geo.pageH}px`;
      parts.rightSlot.slot.style.width = `${geo.pageW}px`;
      parts.rightSlot.slot.style.height = `${geo.pageH}px`;

      mountSlotSpec(parts.leftSlot.mount, hasLeft ? leftBaseStep.left : null, geo);
      mountSlotSpec(parts.rightSlot.mount, hasRight ? rightBaseStep.right : null, geo);
      mountSlotSpec(parts.leafFrontMount, leafFrontSpec, geo);
      mountSlotSpec(parts.leafBackMount, leafBackSpec, geo);
    }

    flipState = {
      dir,
      fromIdx,
      toIdx,
      progress: 0,
      geo,
    };
    renderFlipProgress(0);
  }

  function renderFlipProgress(rawProgress) {
    if (!flipState || !shellParts) return;
    const p = Math.max(0, Math.min(1, rawProgress));
    flipState.progress = p;
    const { dir, fromIdx, toIdx, geo } = flipState;
    const parts = shellParts;

    // Angle runs 0deg -> -180deg for Next, -180deg -> 0deg for Prev
    const angle = dir === 'next' ? -180 * p : -180 * (1 - p);
    const rad = (Math.abs(angle) / 180) * Math.PI;
    const curveIntensity = Math.sin(rad); // 0 at flat, 1 at 90deg perpendicular

    parts.flipLeaf.style.transform = `rotateY(${angle.toFixed(2)}deg)`;
    parts.leafFrontShade.style.opacity = String((curveIntensity * 0.72).toFixed(3));
    parts.leafBackShade.style.opacity = String((curveIntensity * 0.72).toFixed(3));

    if (readerLayout === 'single') {
      brBookSpread.style.transform = 'translateX(0px)';
      parts.singleSlot.underShadow.style.opacity = String((curveIntensity * 0.65).toFixed(3));
      if (dir === 'next') {
        const fade = p <= 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);
        parts.flipLeaf.style.opacity = fade.toFixed(3);
      } else {
        const fade = p >= 0.38 ? 1 : Math.max(0, p / 0.38);
        parts.flipLeaf.style.opacity = fade.toFixed(3);
      }
      return;
    }

    // Open 2-Page Book spread centering + backing sizing
    const startShift = getShellCenterShift(fromIdx, geo);
    const endShift = getShellCenterShift(toIdx, geo);
    const shift = startShift + (endShift - startShift) * p;
    brBookSpread.style.transform = `translateX(${shift.toFixed(2)}px)`;

    parts.rightSlot.underShadow.style.opacity = angle > -90 ? String((curveIntensity * 0.78).toFixed(3)) : '0';
    parts.leftSlot.underShadow.style.opacity = angle <= -90 ? String((curveIntensity * 0.78).toFixed(3)) : '0';

    const showLeft = !parts.leftSlot.slot.hidden || angle < -90;
    const showRight = !parts.rightSlot.slot.hidden || angle > -90;
    if (showLeft && showRight) {
      parts.backing.style.left = '-5px';
      parts.backing.style.width = `${geo.pageW * 2 + 10}px`;
      parts.backing.hidden = false;
    } else if (showRight) {
      parts.backing.style.left = `${geo.pageW - 3}px`;
      parts.backing.style.width = `${geo.pageW + 10}px`;
      parts.backing.hidden = false;
    } else if (showLeft) {
      parts.backing.style.left = '-6px';
      parts.backing.style.width = `${geo.pageW + 10}px`;
      parts.backing.hidden = false;
    }
  }

  function finishFlipTransition(commit) {
    cancelFlipRaf();
    if (!flipState) {
      renderRestState();
      return;
    }
    if (commit) {
      currentReaderIdx = flipState.toIdx;
    }
    flipState = null;
    renderRestState();
  }

  function animateActiveFlip(targetP, durationMs = 520) {
    if (!flipState) return;
    cancelFlipRaf();
    const startP = flipState.progress;
    const delta = targetP - startP;
    if (Math.abs(delta) < 0.005) {
      finishFlipTransition(targetP >= 0.5);
      return;
    }
    const startTime = performance.now();
    const actualDuration = Math.max(180, Math.round(durationMs * Math.abs(delta)));

    function tick(now) {
      if (!flipState) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / actualDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      renderFlipProgress(startP + delta * eased);
      if (t < 1) {
        flipRafId = requestAnimationFrame(tick);
      } else {
        finishFlipTransition(targetP >= 0.5);
      }
    }
    flipRafId = requestAnimationFrame(tick);
  }

  function goToReaderStep(idx, dir = null) {
    const steps = getActiveSteps();
    const target = Math.max(0, Math.min(steps.length - 1, Number(idx)));
    if (flipState) {
      finishFlipTransition(true);
    }
    if (target === currentReaderIdx) {
      renderRestState();
      return;
    }
    const inferredDir = dir || (target > currentReaderIdx ? 'next' : 'prev');
    setupFlipScene(currentReaderIdx, target, inferredDir);
    updateReaderChrome(target);
    animateActiveFlip(1, 520);
    if (brStage) brStage.scrollTop = 0;
  }

  function stepReaderNext() {
    const steps = getActiveSteps();
    if (currentReaderIdx >= steps.length - 1) return;
    goToReaderStep(currentReaderIdx + 1, 'next');
  }

  function stepReaderPrev() {
    if (currentReaderIdx <= 0) return;
    goToReaderStep(currentReaderIdx - 1, 'prev');
  }

  function setReaderLayout(layout) {
    const normalized = layout === 'single' ? 'single' : 'book';
    if (normalized === readerLayout) return;
    if (flipState) {
      finishFlipTransition(true);
    }
    const pageNum = getCurrentPrimaryPageNum();
    readerLayout = normalized;
    currentReaderIdx = getStepIdxForPage(pageNum, readerLayout);
    populateReaderSelect();
    buildReaderDots();
    renderRestState();
  }

  // Pointer Drag-to-Turn + Click-to-Turn on the Physical Book
  let pointerSession = null;

  if (brBookSpread) {
    brBookSpread.addEventListener('pointerdown', (e) => {
      if (!readerOpen || e.button !== 0) return;
      if (e.target.closest('a, button, select, input')) return;
      const rect = brBookSpread.getBoundingClientRect();
      if (!rect.width) return;

      if (flipState) {
        finishFlipTransition(flipState.progress >= 0.5);
      }

      pointerSession = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastTime: performance.now(),
        velocityX: 0,
        dragStarted: false,
        startRelX: (e.clientX - rect.left) / rect.width,
      };
    });

    window.addEventListener('pointermove', (e) => {
      if (!pointerSession || e.pointerId !== pointerSession.pointerId) return;
      const dx = e.clientX - pointerSession.startX;
      const dy = e.clientY - pointerSession.startY;
      const now = performance.now();
      const dt = Math.max(1, now - pointerSession.lastTime);
      pointerSession.velocityX = (e.clientX - pointerSession.lastX) / dt;
      pointerSession.lastX = e.clientX;
      pointerSession.lastTime = now;

      if (!pointerSession.dragStarted) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.2) {
          pointerSession = null;
          return;
        }
        const steps = getActiveSteps();
        const dir = dx < 0 ? 'next' : 'prev';
        if (dir === 'next' && currentReaderIdx >= steps.length - 1) {
          pointerSession = null;
          return;
        }
        if (dir === 'prev' && currentReaderIdx <= 0) {
          pointerSession = null;
          return;
        }
        pointerSession.dragStarted = true;
        pointerSession.dir = dir;
        brBookSpread.classList.add('is-dragging');
        setupFlipScene(currentReaderIdx, dir === 'next' ? currentReaderIdx + 1 : currentReaderIdx - 1, dir);
      }

      if (pointerSession.dragStarted && flipState) {
        const dragSpan = Math.max(200, (readerGeo ? readerGeo.pageW : 460) * 0.9);
        const signedDx = pointerSession.dir === 'next' ? -dx : dx;
        const progress = Math.max(0.01, Math.min(0.99, signedDx / dragSpan));
        renderFlipProgress(progress);
      }
    });

    function endPointerDrag(e) {
      if (!pointerSession || e.pointerId !== pointerSession.pointerId) return;
      const session = pointerSession;
      pointerSession = null;
      brBookSpread.classList.remove('is-dragging');

      if (!session.dragStarted) {
        // Quick tap / click: turn one step forward or backward depending on clicked side
        const steps = getActiveSteps();
        if (readerLayout === 'single') {
          if (session.startRelX < 0.28 && currentReaderIdx > 0) {
            stepReaderPrev();
          } else if (currentReaderIdx < steps.length - 1) {
            stepReaderNext();
          } else if (currentReaderIdx > 0) {
            stepReaderPrev();
          }
        } else {
          const step = steps[currentReaderIdx];
          if (step.type === 'cover') {
            stepReaderNext();
          } else if (step.type === 'backcover') {
            stepReaderPrev();
          } else if (session.startRelX < 0.5) {
            stepReaderPrev();
          } else {
            stepReaderNext();
          }
        }
        return;
      }

      if (flipState) {
        const flickedForward =
          (flipState.dir === 'next' && session.velocityX < -0.32) ||
          (flipState.dir === 'prev' && session.velocityX > 0.32);
        const shouldCommit = flipState.progress >= 0.22 || flickedForward;
        animateActiveFlip(shouldCommit ? 1 : 0, 380);
      }
    }

    window.addEventListener('pointerup', endPointerDrag);
    window.addEventListener('pointercancel', endPointerDrag);
  }

  function openBookReader(pageNum = 1) {
    if (!bookReaderOverlay) return;
    cancelFlipRaf();
    flipState = null;
    readerOpen = true;
    readerZoom = 1;
    readerLayout = window.innerWidth < 760 ? 'single' : 'book';
    currentReaderIdx = getStepIdxForPage(pageNum, readerLayout);
    document.body.style.overflow = 'hidden';
    bookReaderOverlay.hidden = false;
    ensureShellParts();
    populateReaderSelect();
    buildReaderDots();
    renderRestState();
  }

  function closeBookReader() {
    if (!readerOpen || !bookReaderOverlay) return;
    cancelFlipRaf();
    flipState = null;
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    const targetPage = getCurrentPrimaryPageNum();
    readerOpen = false;
    bookReaderOverlay.hidden = true;
    document.body.style.overflow = '';
    rebuildDOMForMode(currentMode);
    applyResponsiveScale();
    scrollToPage(targetPage, true);
  }

  if (btnOpenBookView) {
    btnOpenBookView.addEventListener('click', () => {
      openBookReader(activePageNum || 1);
    });
  }
  if (brCloseBtn) brCloseBtn.addEventListener('click', closeBookReader);
  if (brPrevBtn) brPrevBtn.addEventListener('click', stepReaderPrev);
  if (brFooterPrevBtn) brFooterPrevBtn.addEventListener('click', stepReaderPrev);
  if (brFirstBtn) brFirstBtn.addEventListener('click', () => goToReaderStep(0, 'prev'));
  if (brNextBtn) brNextBtn.addEventListener('click', stepReaderNext);
  if (brFooterNextBtn) brFooterNextBtn.addEventListener('click', stepReaderNext);
  if (brLastBtn) brLastBtn.addEventListener('click', () => goToReaderStep(getActiveSteps().length - 1, 'next'));
  if (brModeBook) brModeBook.addEventListener('click', () => setReaderLayout('book'));
  if (brModeSingle) brModeSingle.addEventListener('click', () => setReaderLayout('single'));
  if (brSpreadSelect) {
    brSpreadSelect.addEventListener('change', () => {
      goToReaderStep(Number(brSpreadSelect.value));
    });
  }
  if (brZoomOut) {
    brZoomOut.addEventListener('click', () => {
      if (flipState) finishFlipTransition(true);
      readerZoom = Math.max(0.65, Number((readerZoom - 0.15).toFixed(2)));
      renderRestState();
    });
  }
  if (brZoomFit) {
    brZoomFit.addEventListener('click', () => {
      if (flipState) finishFlipTransition(true);
      readerZoom = 1;
      renderRestState();
    });
  }
  if (brZoomIn) {
    brZoomIn.addEventListener('click', () => {
      if (flipState) finishFlipTransition(true);
      readerZoom = Math.min(1.65, Number((readerZoom + 0.15).toFixed(2)));
      renderRestState();
    });
  }
  if (brFullscreenBtn) {
    brFullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement && bookReaderOverlay.requestFullscreen) {
        bookReaderOverlay.requestFullscreen().catch(() => {});
      } else if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (!readerOpen) return;
    if (e.key === 'Escape') {
      closeBookReader();
    } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      stepReaderNext();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      stepReaderPrev();
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToReaderStep(0, 'prev');
    } else if (e.key === 'End') {
      e.preventDefault();
      goToReaderStep(getActiveSteps().length - 1, 'next');
    }
  });

  window.addEventListener('resize', () => {
    applyResponsiveScale();
    if (readerOpen) {
      if (flipState) finishFlipTransition(true);
      renderRestState();
    }
  });
  window.addEventListener('afterprint', () => {
    rebuildDOMForMode(currentMode);
    applyResponsiveScale();
  });

  // Open in Book View by default on load / refresh
  setViewMode('book');
})();
