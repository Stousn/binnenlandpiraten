/**
 * Crew
 * Lädt crew.json; rendert Crew-Sektion und Instagram-Kacheln.
 * Stellt die Mitglieder über window.bpCrew.load() auch für Event-Details bereit.
 */
(function () {
    'use strict';

    let membersPromise = null;

    const loadMembers = () => {
        if (!membersPromise) {
            membersPromise = fetch('crew.json')
                .then((response) => {
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    return response.json();
                })
                .then((data) => (Array.isArray(data.members) ? data.members.filter((member) => member && member.id) : []));
        }
        return membersPromise;
    };

    window.bpCrew = { load: loadMembers };

    const crewContainer = document.getElementById('crew-container');
    const instagramBlock = document.getElementById('instagram-block');
    const instagramTiles = document.getElementById('insta-tiles');
    const instagramTemplate = document.getElementById('insta-tile-template');

    if (!crewContainer && !instagramTiles) {
        return;
    }

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    const isHttpsUrl = (url) => typeof url === 'string' && /^https:\/\//.test(url);

    const handleFromUrl = (url) => `@${url.replace(/\/+$/, '').split('/').pop()}`;

    const crewUrl = (id) => `?crew=${encodeURIComponent(id)}`;
    const getCrewParam = () => new URLSearchParams(window.location.search).get('crew');

    const crewModal = document.getElementById('modal-crew');
    const crewModalTitle = document.getElementById('modal-crew-title');
    const crewModalBody = document.getElementById('modal-crew-body');
    const decorationModal = document.getElementById('modal-decoration');
    const decorationModalTitle = document.getElementById('modal-decoration-title');
    const decorationModalBody = document.getElementById('modal-decoration-body');

    let decorationsPromise = null;

    const loadDecorations = () => {
        if (!decorationsPromise) {
            decorationsPromise = fetch('decorations.json')
                .then((response) => {
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    return response.json();
                })
                .then((data) => (Array.isArray(data.decorations) ? data.decorations.filter((entry) => entry && entry.id && entry.title) : []));
        }
        return decorationsPromise;
    };

    const isHexColor = (value) => typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value);

    const buildDecorationBadge = (decoration, tag) => {
        const badge = el(tag, 'crew-decoration');
        if (isHexColor(decoration.colorBg)) badge.style.backgroundColor = decoration.colorBg;
        if (isHexColor(decoration.colorText)) badge.style.color = decoration.colorText;
        if (decoration.icon) {
            const icon = el('span', 'crew-decoration-icon', decoration.icon);
            icon.setAttribute('aria-hidden', 'true');
            badge.appendChild(icon);
        }
        badge.appendChild(el('span', null, decoration.title));
        return badge;
    };

    const showDecorationDetail = (decoration, members, trigger) => {
        if (!decorationModal || !window.bpModal) return;
        decorationModalTitle.textContent = decoration.title;
        decorationModalBody.innerHTML = '';
        decorationModalBody.appendChild(buildDecorationBadge(decoration, 'p'));
        if (decoration.description) decorationModalBody.appendChild(el('p', 'crew-decoration-description', decoration.description));

        const holders = members.filter((member) => [].concat(member.decorations || []).includes(decoration.id));
        if (holders.length) {
            decorationModalBody.appendChild(el('h3', null, 'Verliehen an'));
            const list = el('ul', 'crew-decoration-holders');
            holders.forEach((member) => list.appendChild(el('li', null, member.handle ? `${member.name} (${member.handle})` : member.name || member.id)));
            decorationModalBody.appendChild(list);
        }
        window.bpModal.open(decorationModal);
        if (trigger) trigger.blur();
    };

    const fillDecorationSection = (section, member) => {
        const ids = buildTextList(member.decorations);
        if (!ids.length) return;
        Promise.all([loadDecorations(), loadMembers()])
            .then(([decorations, members]) => {
                const owned = ids.map((id) => decorations.find((entry) => entry.id === id)).filter(Boolean);
                if (!owned.length) return;
                const list = el('ul', 'crew-bands crew-decorations');
                list.setAttribute('role', 'list');
                owned.forEach((decoration) => {
                    const item = el('li');
                    const button = buildDecorationBadge(decoration, 'button');
                    button.type = 'button';
                    button.setAttribute('aria-haspopup', 'dialog');
                    button.addEventListener('click', () => showDecorationDetail(decoration, members, button));
                    item.appendChild(button);
                    list.appendChild(item);
                });
                section.appendChild(el('h3', null, 'Decoration'));
                section.appendChild(list);
                section.hidden = false;
            })
            .catch(() => {});
    };

    const buildProfile = (member) => {
        const wrap = el('div', 'crew-profile');
        if (member.avatarL) {
            const avatar = el('img', 'crew-profile-avatar');
            avatar.src = member.avatarL;
            avatar.alt = member.avatarAlt || '';
            wrap.appendChild(avatar);
        }

        const info = el('div', 'crew-profile-info');
        if (member.rank) info.appendChild(el('p', 'crew-title', member.rank));
        if (member.handle) {
            const handle = el('p', 'crew-handle');
            handle.appendChild(el('span', 'visually-hidden', 'Social-Media-Handle:'));
            handle.appendChild(el('span', 'handle', member.handle));
            info.appendChild(handle);
        }
        if (member.memberSince) info.appendChild(el('p', 'crew-since', `Dabei seit ${member.memberSince}`));
        wrap.appendChild(info);
        return wrap;
    };

    const buildTextList = (items) => [].concat(items || []).filter((text) => typeof text === 'string' && text.trim());

    const eventYear = (event) => Number(event.datetime.slice(0, 4));

    const buildVisitedEvent = (event) => {
        const li = el('li', 'crew-event');
        const time = document.createElement('time');
        time.className = 'crew-event-date';
        time.setAttribute('datetime', event.datetime);
        time.textContent = event.dateDisplay;
        li.appendChild(time);

        if (event.id && window.bpEvents.hasDetail(event.id)) {
            const link = el('a', 'crew-event-link', event.title);
            link.href = `?event=${encodeURIComponent(event.id)}`;
            link.addEventListener('click', (e) => {
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                window.bpEvents.open(event.id);
            });
            li.appendChild(link);
        } else {
            li.appendChild(el('span', 'crew-event-title', event.title));
        }
        return li;
    };

    // Besuchte Events, nach Jahr gruppiert (neueste zuerst) und standardmäßig eingeklappt
    const fillVisitedSection = (section, member) => {
        if (!window.bpEvents) return;
        window.bpEvents
            .loadVisited(member.id)
            .then((events) => {
                if (!events.length) return;
                const byYear = new Map();
                events.forEach((event) => {
                    const year = eventYear(event);
                    if (!byYear.has(year)) byYear.set(year, []);
                    byYear.get(year).push(event);
                });

                const accordion = el('div', 'year-accordion');
                Array.from(byYear.keys())
                    .sort((a, b) => b - a)
                    .forEach((year) => {
                        const yearEvents = byYear.get(year).sort((a, b) => b.datetime.localeCompare(a.datetime));
                        const details = el('details', 'year');
                        const summary = document.createElement('summary');
                        summary.appendChild(el('span', 'year-label', String(year)));
                        summary.appendChild(el('span', 'year-count', yearEvents.length === 1 ? '1 Event' : `${yearEvents.length} Events`));
                        const icon = el('span', 'year-icon');
                        icon.setAttribute('aria-hidden', 'true');
                        summary.appendChild(icon);
                        details.appendChild(summary);

                        const list = el('ul', 'crew-events');
                        list.setAttribute('role', 'list');
                        yearEvents.forEach((event) => list.appendChild(buildVisitedEvent(event)));
                        details.appendChild(list);
                        accordion.appendChild(details);
                    });

                section.appendChild(el('h3', null, `Besuchte Events (${events.length})`));
                section.appendChild(accordion);
                section.hidden = false;
            })
            .catch(() => {});
    };

    const showCrewProfile = (member, push) => {
        if (!crewModal || !window.bpModal) return;

        crewModal.dataset.crewId = member.id;
        crewModalTitle.textContent = member.name || '';
        crewModalBody.innerHTML = '';
        crewModalBody.appendChild(buildProfile(member));

        const badges = buildTextList(member.badges);
        if (badges.length) {
            const section = el('section', 'crew-badges-section');
            section.appendChild(el('h3', null, 'Rollen'));
            const list = el('ul', 'crew-bands crew-badges');
            list.setAttribute('role', 'list');
            badges.forEach((badge) => list.appendChild(el('li', 'crew-band crew-badge', badge)));
            section.appendChild(list);
            crewModalBody.appendChild(section);
        }

        const decorationSection = el('section', 'crew-decorations-section');
        decorationSection.hidden = true;
        crewModalBody.appendChild(decorationSection);
        fillDecorationSection(decorationSection, member);

        const bio = buildTextList(member.bio);
        if (bio.length) {
            const section = el('section', 'crew-bio');
            section.appendChild(el('h3', null, 'Bio'));
            bio.forEach((text) => section.appendChild(el('p', null, text)));
            crewModalBody.appendChild(section);
        }

        const bands = buildTextList(member.favoriteBands);
        if (bands.length) {
            const section = el('section', 'crew-bands-section');
            section.appendChild(el('h3', null, 'Lieblingsbands'));
            const list = el('ul', 'crew-bands');
            list.setAttribute('role', 'list');
            bands.forEach((band) => list.appendChild(el('li', 'crew-band', band)));
            section.appendChild(list);
            crewModalBody.appendChild(section);
        }

        const visitedSection = el('section', 'crew-visited-section');
        visitedSection.hidden = true;
        crewModalBody.appendChild(visitedSection);
        fillVisitedSection(visitedSection, member);

        if (isHttpsUrl(member.instagram)) {
            const link = el('a', 'event-details-link event-external-link', 'Auf Instagram ansehen');
            link.href = member.instagram;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.appendChild(el('span', 'visually-hidden', ' (öffnet in neuem Tab)'));
            const holder = el('div', 'crew-instagram');
            holder.appendChild(link);
            crewModalBody.appendChild(holder);
        }

        if (crewModal.hidden) window.bpModal.open(crewModal);
        if (push) history.pushState({ bpCrew: member.id }, '', crewUrl(member.id));
    };

    const showCrewNotFound = () => {
        if (!crewModal || !window.bpModal || !window.bpNotFound) return;
        crewModal.dataset.crewId = '';
        crewModalTitle.textContent = '404. Falscher Kurs, Landratte!';
        crewModalBody.innerHTML = '';
        crewModalBody.appendChild(window.bpNotFound.build(crewModal, 'Dieses Crewmitglied gibt es nicht. Vielleicht ist der Link verrutscht oder die Person ist über Bord gegangen.'));
        if (crewModal.hidden) window.bpModal.open(crewModal);
    };

    // Öffnet bzw. schließt das Modal passend zur aktuellen URL
    const syncCrewModal = () => {
        if (!crewModal || !window.bpModal) return;
        const id = getCrewParam();
        if (!id) {
            window.bpModal.close(crewModal);
            return;
        }
        loadMembers()
            .then((members) => {
                if (getCrewParam() !== id) return;
                const member = members.find((entry) => entry.id === id);
                if (member) showCrewProfile(member, false);
                else showCrewNotFound();
            })
            .catch(showCrewNotFound);
    };

    if (crewModal) {
        crewModal.addEventListener('modal:close', () => {
            if (!getCrewParam()) return;
            if (history.state && history.state.bpCrew) {
                history.back();
            } else {
                history.replaceState(null, '', window.location.pathname + window.location.hash);
            }
        });
        crewModal.addEventListener('modal:close', () => {
            if (decorationModal && window.bpModal) window.bpModal.close(decorationModal);
        });
        window.addEventListener('popstate', syncCrewModal);
    }

    // Wechselt aus einem anderen offenen Modal (z. B. Event-Details) ins Crew-Profil;
    // "Zurück" führt wieder zum vorherigen Modal.
    window.bpCrew.open = (member) => {
        if (!crewModal || !window.bpModal) return;
        history.pushState({ bpCrew: member.id }, '', crewUrl(member.id));
        document.querySelectorAll('.modal:not([hidden])').forEach((modal) => {
            if (modal !== crewModal) window.bpModal.close(modal);
        });
        showCrewProfile(member, false);
    };

    const buildCrewCard = (member) => {
        const li = el('li', 'crew-card');
        const link = el('a', 'crew-card-link');
        link.href = crewUrl(member.id);
        link.addEventListener('click', (event) => {
            if (!crewModal || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            showCrewProfile(member, true);
        });

        const avatar = el('img', 'crew-avatar');
        avatar.src = member.avatarL || '';
        avatar.alt = '';
        avatar.loading = 'lazy';
        link.appendChild(avatar);

        const info = el('div', 'crew-info');
        info.appendChild(el('p', 'crew-name', member.name || ''));
        info.appendChild(el('p', 'crew-title', member.rank || ''));
        if (member.handle) {
            const handle = el('p', 'crew-handle');
            handle.appendChild(el('span', 'visually-hidden', 'Social-Media-Handle:'));
            handle.appendChild(el('span', 'handle', member.handle));
            info.appendChild(handle);
        }
        link.appendChild(info);
        link.appendChild(el('span', 'visually-hidden', 'Profil ansehen'));
        li.appendChild(link);
        return li;
    };

    const renderCrew = (members) => {
        crewContainer.innerHTML = '';
        if (!members.length) {
            crewContainer.appendChild(el('p', 'note', 'Keine Crew-Mitglieder vorhanden.'));
            return;
        }
        const list = el('ul', 'crew');
        list.setAttribute('role', 'list');
        members.forEach((member) => list.appendChild(buildCrewCard(member)));
        crewContainer.appendChild(list);
    };

    const buildInstagramTile = (member) => {
        const node = instagramTemplate.content.firstElementChild.cloneNode(true);
        const link = node.querySelector('.insta-tile');
        link.href = member.instagram;
        node.querySelector('.insta-tile-handle').textContent = handleFromUrl(member.instagram);
        const name = [member.name, member.rank].filter(Boolean).join(' · ');
        node.querySelector('.insta-tile-name').textContent = name;
        return node;
    };

    const renderInstagram = (members) => {
        const withInstagram = members.filter((member) => isHttpsUrl(member.instagram));
        instagramTiles.innerHTML = '';
        if (!withInstagram.length || !instagramTemplate) return;
        withInstagram.forEach((member) => instagramTiles.appendChild(buildInstagramTile(member)));
        instagramBlock.hidden = false;
    };

    loadMembers()
        .then((members) => {
            if (crewContainer) renderCrew(members);
            renderInstagram(members);
            if (getCrewParam()) syncCrewModal();
        })
        .catch(() => {
            if (crewContainer) {
                crewContainer.innerHTML = '';
                crewContainer.appendChild(el('p', 'note', 'Crew konnte nicht geladen werden.'));
            }
        });
})();

/**
 * Binnenland-Piraten – Interaktion
 * - Mobiles Menü
 * - Barrierefreie Modals (Fokus-Falle, ESC, Backdrop)
 */
(function () {
    'use strict';

    // Jahr im Footer setzen
    const yearEl = document.getElementById('year');
    if (yearEl) {
        yearEl.textContent = new Date().getFullYear();
    }

    /* ------------------------------------------------------------------
       Mobiles Menü
       ------------------------------------------------------------------ */
    const menuToggle = document.querySelector('.menu-toggle');
    const primaryNav = document.getElementById('primary-nav');

    if (menuToggle && primaryNav) {
        const setMenuState = (open) => {
            menuToggle.setAttribute('aria-expanded', String(open));
            menuToggle.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
            primaryNav.classList.toggle('is-open', open);
        };

        menuToggle.addEventListener('click', () => {
            const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
            setMenuState(!isOpen);
        });

        // Menü schließen, wenn ein Link geklickt wird
        primaryNav.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', () => setMenuState(false));
        });

        // Menü schließen, wenn Fenster vergrößert wird
        const mq = window.matchMedia('(min-width: 48rem)');
        const handleMq = (e) => {
            if (e.matches) setMenuState(false);
        };
        if (mq.addEventListener) {
            mq.addEventListener('change', handleMq);
        } else if (mq.addListener) {
            mq.addListener(handleMq);
        }
    }

    /* ------------------------------------------------------------------
       Modals
       ------------------------------------------------------------------ */
    const FOCUSABLE_SELECTOR = ['a[href]', 'button:not([disabled])', 'textarea:not([disabled])', 'input:not([disabled])', 'select:not([disabled])', '[tabindex]:not([tabindex="-1"])'].join(',');

    // Gestapelte Modals (z. B. Decoration-Details über dem Crew-Profil)
    const modalStack = [];
    const returnFocus = new WeakMap();
    let activeModal = null;

    const getFocusable = (container) => Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);

    const openModal = (modal) => {
        if (!modal) return;
        returnFocus.set(modal, document.activeElement);
        const index = modalStack.indexOf(modal);
        if (index !== -1) modalStack.splice(index, 1);
        modalStack.push(modal);
        activeModal = modal;

        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');

        // Fokus setzen: erstes fokussierbares Element im Modal (in der Regel der Schließen-Button)
        const focusables = getFocusable(modal);
        const target = focusables[0] || modal.querySelector('.modal-dialog');
        if (target) {
            // Kleines Delay, damit Animation & Screenreader gleich starten
            window.requestAnimationFrame(() => target.focus());
        }
    };

    const closeModal = (modal) => {
        if (!modal || modal.hidden) return;
        modal.hidden = true;
        modal.setAttribute('aria-hidden', 'true');
        const index = modalStack.indexOf(modal);
        if (index !== -1) modalStack.splice(index, 1);
        activeModal = modalStack[modalStack.length - 1] || null;
        if (!activeModal) document.body.classList.remove('modal-open');
        const lastFocusedElement = returnFocus.get(modal);
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
        }
        modal.dispatchEvent(new CustomEvent('modal:close'));
    };

    // Für den Event-Bereich (separater Scope)
    window.bpModal = { open: openModal, close: closeModal };

    // Öffner
    document.querySelectorAll('[data-open-modal]').forEach((trigger) => {
        trigger.addEventListener('click', (event) => {
            event.preventDefault();
            const id = trigger.getAttribute('data-open-modal');
            const modal = document.getElementById(id);
            openModal(modal);
        });
    });

    // Schließer (Buttons & Backdrop)
    document.querySelectorAll('[data-close-modal]').forEach((el) => {
        el.addEventListener('click', (event) => {
            event.preventDefault();
            const modal = el.closest('.modal');
            closeModal(modal);
        });
    });

    // ESC schließt & Tab-Falle
    document.addEventListener('keydown', (event) => {
        if (!activeModal) return;

        if (event.key === 'Escape') {
            event.preventDefault();
            closeModal(activeModal);
            return;
        }

        if (event.key === 'Tab') {
            const focusables = getFocusable(activeModal);
            if (focusables.length === 0) {
                event.preventDefault();
                return;
            }
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const current = document.activeElement;

            if (event.shiftKey && current === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && current === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });
})();

/**
 * Events (Live-Bereich)
 * Lädt concerts.json und rendert daraus:
 * - das nächstgelegene zukünftige Event (inkl. heute) im "Anstehendes Event"-Bereich
 * - alle vergangenen Events, nach Jahr gruppiert, in "Besuchte Events"
 * Alle sonstigen zukünftigen Events werden ignoriert.
 */
(function () {
    'use strict';

    const upcomingContainer = document.getElementById('upcoming-event-container');
    const yearAccordion = document.getElementById('year-accordion');

    if (!upcomingContainer && !yearAccordion) {
        return;
    }

    // Parst ein "YYYY-MM-DD" Datum als lokale Mitternacht (vermeidet UTC-Verschiebung)
    const parseISODate = (isoDate) => {
        const [year, month, day] = isoDate.split('-').map(Number);
        return new Date(year, month - 1, day);
    };

    const getStartOfToday = () => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    };

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    // Baut die Meta-Zeile (Datum + optionales Badge) für ein Event
    const buildMeta = (event) => {
        const meta = el('p', 'event-meta');
        const time = document.createElement('time');
        time.setAttribute('datetime', event.datetime);
        time.textContent = event.dateDisplay;
        meta.appendChild(time);

        if (event.badge) {
            const badgeClass = event.badgeAlt ? 'event-badge event-badge-alt' : 'event-badge';
            meta.appendChild(el('span', badgeClass, event.badge));
        }
        return meta;
    };

    const buildLabeledLine = (label, value) => {
        const p = el('p', 'event-line');
        p.appendChild(el('span', 'event-label', `${label}:`));
        const text = Array.isArray(value) ? value.join(', ') : value;
        p.appendChild(document.createTextNode(` ${text}`));
        return p;
    };

    // Baut die Detail-Absätze (Tour/Support bzw. Headliner/Line-Up) je nach Event-Typ
    const buildEventDetails = (event) => {
        const nodes = [];
        if (event.type === 'festival') {
            if (event.headliner) nodes.push(buildLabeledLine('Headliner', event.headliner));
            nodes.push(el('p', 'event-venue', event.venue));
            if (event.lineup) nodes.push(buildLabeledLine('Line-Up', event.lineup));
        } else {
            if (event.tour) nodes.push(el('p', 'event-tour', event.tour));
            nodes.push(el('p', 'event-venue', event.venue));
            if (event.support) nodes.push(buildLabeledLine('Support', event.support));
        }
        return nodes;
    };

    /* ------------------------------------------------------------------
       Detail-Ansicht (Modal, teilbar per ?event=<id>)
       ------------------------------------------------------------------ */
    const eventModal = document.getElementById('modal-event');
    const eventModalTitle = document.getElementById('modal-event-title');
    const eventModalBody = document.getElementById('modal-event-body');

    // id -> Event; nur vergangene Events mit id haben eine Detail-Ansicht
    const detailEvents = new Map();

    const eventUrl = (id) => `?event=${encodeURIComponent(id)}`;
    const getEventParam = () => new URLSearchParams(window.location.search).get('event');

    /* Lightbox: eigene Tastatursteuerung, damit Esc nur sie und nicht das Event-Modal schließt */
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = lightbox && lightbox.querySelector('.lightbox-img');
    const lightboxCaption = lightbox && lightbox.querySelector('.lightbox-caption');
    const lightboxClose = lightbox && lightbox.querySelector('.lightbox-close');
    const lightboxPrev = lightbox && lightbox.querySelector('.lightbox-prev');
    const lightboxNext = lightbox && lightbox.querySelector('.lightbox-next');

    let lightboxPhotos = [];
    let lightboxIndex = 0;
    let lightboxTrigger = null;

    const showLightboxPhoto = (index) => {
        const count = lightboxPhotos.length;
        lightboxIndex = (index + count) % count;
        const photo = lightboxPhotos[lightboxIndex];
        lightboxImg.src = photo.src;
        const alt = photo.alt || '';
        lightboxCaption.textContent = count > 1 ? `${alt} (${lightboxIndex + 1} / ${count})` : alt;
    };

    const openLightbox = (photos, index, trigger) => {
        if (!lightbox) return;
        lightboxPhotos = photos;
        lightboxTrigger = trigger;
        lightboxPrev.hidden = photos.length < 2;
        lightboxNext.hidden = photos.length < 2;
        showLightboxPhoto(index);
        lightbox.hidden = false;
        lightbox.setAttribute('aria-hidden', 'false');
        lightboxClose.focus();
    };

    const closeLightbox = (restoreFocus = true) => {
        if (!lightbox || lightbox.hidden) return;
        lightbox.hidden = true;
        lightbox.setAttribute('aria-hidden', 'true');
        lightboxImg.removeAttribute('src');
        if (restoreFocus && lightboxTrigger) lightboxTrigger.focus();
        lightboxTrigger = null;
    };

    if (lightbox) {
        lightboxClose.addEventListener('click', () => closeLightbox());
        lightboxPrev.addEventListener('click', () => showLightboxPhoto(lightboxIndex - 1));
        lightboxNext.addEventListener('click', () => showLightboxPhoto(lightboxIndex + 1));

        // Klick neben Bild, Beschriftung und Buttons schließt
        lightbox.addEventListener('click', (e) => {
            if (!e.target.closest('.lightbox-btn, .lightbox-img, .lightbox-caption')) closeLightbox();
        });

        let touchStartX = 0;
        let touchStartY = 0;
        lightbox.addEventListener(
            'touchstart',
            (e) => {
                touchStartX = e.changedTouches[0].clientX;
                touchStartY = e.changedTouches[0].clientY;
            },
            { passive: true }
        );
        lightbox.addEventListener(
            'touchend',
            (e) => {
                if (lightboxPhotos.length < 2) return;
                const dx = e.changedTouches[0].clientX - touchStartX;
                const dy = e.changedTouches[0].clientY - touchStartY;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
                    showLightboxPhoto(lightboxIndex + (dx < 0 ? 1 : -1));
                }
            },
            { passive: true }
        );

        // Capture-Phase, damit der Handler des Modals nicht zusätzlich reagiert
        document.addEventListener(
            'keydown',
            (e) => {
                if (lightbox.hidden) return;
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    closeLightbox();
                } else if (e.key === 'ArrowLeft' && lightboxPhotos.length > 1) {
                    e.preventDefault();
                    showLightboxPhoto(lightboxIndex - 1);
                } else if (e.key === 'ArrowRight' && lightboxPhotos.length > 1) {
                    e.preventDefault();
                    showLightboxPhoto(lightboxIndex + 1);
                } else if (e.key === 'Tab') {
                    e.stopPropagation();
                    const buttons = [lightboxClose, lightboxPrev, lightboxNext].filter((b) => !b.hidden);
                    const first = buttons[0];
                    const last = buttons[buttons.length - 1];
                    if (e.shiftKey && document.activeElement === first) {
                        e.preventDefault();
                        last.focus();
                    } else if (!e.shiftKey && document.activeElement === last) {
                        e.preventDefault();
                        first.focus();
                    } else if (!buttons.includes(document.activeElement)) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            },
            true
        );
    }

    const buildPhotos = (photos) => {
        const list = el('ul', 'event-photos');
        list.setAttribute('role', 'list');
        // Ab 5 Fotos gilt dasselbe Layout (erstes groß, Rest zweispaltig)
        list.dataset.count = photos.length >= 5 ? 'many' : String(photos.length);
        const viewable = photos.filter((photo) => photo.src);
        photos.forEach((photo) => {
            const li = el('li', 'event-photo');
            if (photo.src) {
                const button = el('button', 'event-photo-btn');
                button.type = 'button';
                button.setAttribute('aria-label', `Foto vergrößern: ${photo.alt || ''}`);
                const img = document.createElement('img');
                img.src = photo.src;
                img.alt = '';
                img.loading = 'lazy';
                button.appendChild(img);
                button.addEventListener('click', () => openLightbox(viewable, viewable.indexOf(photo), button));
                li.appendChild(button);
            } else {
                const placeholder = el('div', 'event-photo-placeholder');
                placeholder.setAttribute('role', 'img');
                placeholder.setAttribute('aria-label', photo.alt || 'Foto-Platzhalter');
                placeholder.appendChild(el('span', null, '📷')).setAttribute('aria-hidden', 'true');
                li.appendChild(placeholder);
            }
            list.appendChild(li);
        });
        return list;
    };

    // Standard-Besetzung, solange ein Event in concerts.json kein eigenes `crew` festlegt
    const DEFAULT_CREW = ['vanessa', 'stefan'];
    const getEventCrew = (event) => (Array.isArray(event.crew) ? event.crew : DEFAULT_CREW);
    // Standard-Autor, solange eine Detail-JSON kein eigenes `author` festlegt
    const DEFAULT_AUTHOR = 'stefan';

    const buildFact = (label, content) => {
        const fact = el('div', 'event-fact');
        fact.appendChild(el('span', 'event-label', `${label}:`));
        fact.appendChild(content);
        return fact;
    };

    // Link zum Crew-Modal; normaler Klick öffnet es, sonst gilt der Direktlink
    const buildCrewLink = (member, className) => {
        const link = el('a', className);
        link.href = `?crew=${encodeURIComponent(member.id)}`;
        link.addEventListener('click', (e) => {
            if (!window.bpCrew || !window.bpCrew.open || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            window.bpCrew.open(member);
        });
        return link;
    };

    const buildCrew = (ids, members) => {
        const crewMembers = ids.map((id) => members.find((member) => member.id === id)).filter(Boolean);
        if (!crewMembers.length) return null;
        const list = el('ul', 'event-crew');
        list.setAttribute('role', 'list');
        crewMembers.forEach((member) => {
            const li = el('li');
            const link = buildCrewLink(member, 'event-crew-member');
            const avatar = el('img', 'crew-avatar crew-avatar-sm');
            avatar.src = member.avatarS || '';
            avatar.alt = '';
            avatar.loading = 'lazy';
            link.appendChild(avatar);
            link.appendChild(el('span', null, member.name || ''));
            link.appendChild(el('span', 'visually-hidden', 'Profil ansehen'));
            li.appendChild(link);
            list.appendChild(li);
        });
        return list;
    };

    const buildRating = (rating) => {
        const value = Math.round(Number(rating));
        if (!(value >= 1 && value <= 5)) return null;
        const wrap = el('span', 'event-rating');
        wrap.setAttribute('role', 'img');
        wrap.setAttribute('aria-label', `Bewertung: ${value} von 5 Totenköpfen`);
        for (let i = 1; i <= 5; i += 1) {
            const skull = el('span', i > value ? 'event-rating-skull is-empty' : 'event-rating-skull', '💀');
            skull.setAttribute('aria-hidden', 'true');
            wrap.appendChild(skull);
        }
        return wrap;
    };

    const renderFacts = (holder, event, detail, members) => {
        holder.innerHTML = '';
        const crew = buildCrew(getEventCrew(event), members);
        if (crew) holder.appendChild(buildFact('Dabei', crew));
        const rating = buildRating(detail.rating);
        if (rating) holder.appendChild(buildFact('Bewertung', rating));
    };

    // `report` darf ein String oder eine Liste von Absätzen sein
    const buildByline = (prefix, member, className) => {
        const byline = el('p', className, prefix);
        const link = buildCrewLink(member, 'event-author-link');
        link.textContent = [member.rank, member.name].filter(Boolean).join(' ');
        byline.appendChild(link);
        return byline;
    };

    // Foto-Credits nur, wenn der Fotograf nicht ohnehin der Autor ist
    const renderReport = (holder, report, author, photographer) => {
        holder.innerHTML = '';
        const paragraphs = [].concat(report || []).filter((text) => typeof text === 'string' && text.trim());
        if (!paragraphs.length) return;
        const section = el('section', 'event-report');
        section.appendChild(el('h3', null, 'Bericht'));
        paragraphs.forEach((text) => section.appendChild(el('p', null, text)));
        if (author) section.appendChild(buildByline('Bericht von ', author, 'event-author'));
        if (photographer && (!author || photographer.id !== author.id)) {
            section.appendChild(buildByline('Fotos von ', photographer, 'event-author event-photo-credit'));
        }
        holder.appendChild(section);
    };

    const renderInstagram = (holder, url) => {
        holder.innerHTML = '';
        if (typeof url !== 'string' || !/^https:\/\//.test(url)) return;
        const link = el('a', 'event-details-link event-external-link', 'Auf Instagram ansehen');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.appendChild(el('span', 'visually-hidden', ' (öffnet in neuem Tab)'));
        holder.appendChild(link);
    };

    const showEventDetail = (event, push) => {
        if (!eventModal || !window.bpModal) return;

        closeLightbox(false);
        eventModal.dataset.eventId = event.id;
        eventModalTitle.textContent = event.title;
        eventModalBody.innerHTML = '';
        eventModalBody.appendChild(buildMeta(event));
        buildEventDetails(event).forEach((node) => eventModalBody.appendChild(node));

        const factsHolder = el('div', 'event-facts');
        const reportHolder = el('div');
        const instagramHolder = el('div', 'event-instagram');
        eventModalBody.appendChild(factsHolder);
        eventModalBody.appendChild(reportHolder);

        const photosSection = el('section', 'event-photos-section');
        photosSection.appendChild(el('h3', null, 'Fotos'));
        const photosHolder = el('div');
        photosHolder.appendChild(el('p', 'note', 'Lade Fotos…'));
        photosSection.appendChild(photosHolder);
        eventModalBody.appendChild(photosSection);
        eventModalBody.appendChild(instagramHolder);

        window.bpModal.open(eventModal);
        if (push) history.pushState({ bpEvent: event.id }, '', eventUrl(event.id));

        const membersPromise = window.bpCrew ? window.bpCrew.load().catch(() => []) : Promise.resolve([]);
        Promise.all([
            fetch(`events/${event.datetime.slice(0, 4)}/${encodeURIComponent(event.id)}.json`).then((response) => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            }),
            membersPromise
        ])
            .then(([detail, members]) => {
                if (eventModal.dataset.eventId !== event.id) return;
                renderFacts(factsHolder, event, detail, members);
                const authorId = typeof detail.author === 'string' && detail.author ? detail.author : DEFAULT_AUTHOR;
                const photographer = typeof detail.photoCredits === 'string' && detail.photoCredits
                    ? members.find((member) => member.id === detail.photoCredits)
                    : null;
                renderReport(reportHolder, detail.report, members.find((member) => member.id === authorId), photographer);
                renderInstagram(instagramHolder, detail.instagram);
                photosHolder.innerHTML = '';
                const photos = Array.isArray(detail.photos) ? detail.photos : [];
                photosHolder.appendChild(photos.length ? buildPhotos(photos) : el('p', 'note', 'Keine Fotos vorhanden.'));
            })
            .catch(() => {
                if (eventModal.dataset.eventId !== event.id) return;
                photosHolder.innerHTML = '';
                photosHolder.appendChild(el('p', 'note', 'Fotos konnten nicht geladen werden.'));
            });
    };

    // Statisches Markup, enthält keine Nutzereingaben
    const NOT_FOUND_MAP = `
        <svg viewBox="0 0 320 180" role="img" aria-label="Schatzkarte: Ein Schiff auf Rädern steht mitten im Binnenland, ein gestrichelter Weg führt zu einem X." focusable="false">
            <path class="nf-paper" d="M12 14 L60 8 L120 14 L190 7 L260 13 L308 9 L312 70 L306 120 L311 168 L250 173 L180 167 L110 174 L50 168 L9 172 L14 110 L8 60 Z" />
            <path class="nf-sea" d="M262 22 q10 -6 20 0 t20 0 M262 34 q10 -6 20 0 t20 0" />
            <g class="nf-ship">
                <path d="M30 118 h52 l-8 16 h-36 z" />
                <path class="nf-mast" d="M56 118 v-42" />
                <path d="M58 80 l22 30 h-22 z" />
                <circle cx="42" cy="139" r="5" />
                <circle cx="70" cy="139" r="5" />
            </g>
            <path class="nf-route" d="M84 132 C 120 150, 140 90, 170 110 S 205 125, 226 102" />
            <g class="nf-x"><path d="M218 88 L242 112 M242 88 L218 112" /></g>
            <g class="nf-skull" transform="translate(207.6 83.2) scale(1.4)">
                <path d="M16 2 C 9.5 2, 5 6.5, 5 12.5 C 5 16, 6.5 18.5, 8.5 20 L 8.5 22.5 L 13 22.5 L 13 20.5 L 15 20.5 L 15 22.5 L 17 22.5 L 17 20.5 L 19 20.5 L 19 22.5 L 23.5 22.5 L 23.5 20 C 25.5 18.5, 27 16, 27 12.5 C 27 6.5, 22.5 2, 16 2 Z" />
                <g class="skull-cutout">
                    <ellipse cx="11.5" cy="12.5" rx="2.4" ry="3" />
                    <ellipse cx="20.5" cy="12.5" rx="2.4" ry="3" />
                    <path d="M16 15 L14.5 18 L17.5 18 Z" />
                </g>
            </g>
        </svg>`;

    // Easter Egg: das X auf der Karte antippen
    const DIG_MESSAGES = [
        'Hier ist nichts vergraben..',
        'Du gräbst immer noch? Die Landratte in dir ist stark.',
        'Immer noch am Graben? Du kannst es wohl nicht lassen.',
        'Vielleicht solltest du aufhören zu graben.',
        'Na gut: Der wahre Schatz sind die Konzerte, die wir unterwegs erleben. Arr!'
    ];

    const NOT_FOUND_LEAD = 'Dieses Logbuch-Blatt gibt es nicht. Vielleicht ist der Link verrutscht oder der Kraken hat die Karte gefressen.';

    const buildNotFound = (modal = eventModal, lead = NOT_FOUND_LEAD) => {
        const wrap = el('div', 'notfound');

        const map = el('div', 'notfound-map');
        map.innerHTML = NOT_FOUND_MAP;
        const dig = el('button', 'notfound-x');
        dig.type = 'button';
        dig.setAttribute('aria-label', 'Hier graben');
        map.appendChild(dig);
        wrap.appendChild(map);

        wrap.appendChild(el('p', 'notfound-lead', lead));

        const digText = el('p', 'notfound-dig');
        digText.setAttribute('aria-live', 'polite');
        wrap.appendChild(digText);

        let digs = 0;
        dig.addEventListener('click', () => {
            digs += 1;
            digText.textContent = DIG_MESSAGES[Math.min(digs, DIG_MESSAGES.length) - 1];
            if (digs >= DIG_MESSAGES.length) wrap.classList.add('is-found');
        });

        const back = el('button', 'btn btn-primary', 'Zurück zum Logbuch');
        back.type = 'button';
        back.addEventListener('click', () => window.bpModal.close(modal));
        wrap.appendChild(back);

        return wrap;
    };

    // Auch für das Crew-Modal (ungültiger ?crew-Link)
    window.bpNotFound = { build: buildNotFound };

    const showEventNotFound = () => {
        if (!eventModal || !window.bpModal) return;
        eventModal.dataset.eventId = '';
        eventModalTitle.textContent = '404. Falscher Kurs, Landratte!';
        eventModalBody.innerHTML = '';
        eventModalBody.appendChild(buildNotFound());
        window.bpModal.open(eventModal);
    };

    // Öffnet bzw. schließt das Modal passend zur aktuellen URL
    const syncModalWithUrl = () => {
        if (!eventModal || !window.bpModal) return;
        const id = getEventParam();
        if (!id) {
            window.bpModal.close(eventModal);
            return;
        }
        const event = detailEvents.get(id);
        if (event) showEventDetail(event, false);
        else showEventNotFound();
    };

    if (eventModal) {
        eventModal.addEventListener('modal:close', () => {
            closeLightbox(false);
            if (!getEventParam()) return;
            if (history.state && history.state.bpEvent) {
                history.back();
            } else {
                history.replaceState(null, '', window.location.pathname + window.location.hash);
            }
        });
        window.addEventListener('popstate', syncModalWithUrl);
    }

    const eventsPromise = fetch('concerts.json')
        .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .then((data) => (Array.isArray(data.events) ? data.events : []));

    // Für Diashow und Crew-Profile (separate Scopes)
    window.bpEvents = {
        // Vergangene Events, an denen das Crewmitglied teilgenommen hat
        loadVisited: (memberId) =>
            eventsPromise.then((events) => {
                const today = getStartOfToday();
                return events.filter((event) => parseISODate(event.datetime) < today && getEventCrew(event).includes(memberId));
            }),
        hasDetail: (id) => detailEvents.has(id),
        open: (id) => {
            const event = detailEvents.get(id);
            if (!event) return;
            // Erst die URL setzen, damit das Schließen anderer Modals nicht per history.back() zurückspringt
            history.pushState({ bpEvent: event.id }, '', eventUrl(event.id));
            document.querySelectorAll('.modal:not([hidden])').forEach((modal) => {
                if (modal !== eventModal) window.bpModal.close(modal);
            });
            showEventDetail(event, false);
        }
    };

    const buildTimelineItem = (event) => {
        const li = el('li', `event ${event.type === 'festival' ? 'event-festival' : 'event-concert'}`);
        const content = el('div', 'timeline-content');
        content.appendChild(buildMeta(event));
        content.appendChild(el('h3', null, event.title));
        buildEventDetails(event).forEach((node) => content.appendChild(node));

        if (detailEvents.has(event.id)) {
            const link = el('a', 'event-details-link', 'Details ansehen');
            link.href = eventUrl(event.id);
            link.setAttribute('aria-label', `Details zu ${event.title} ansehen`);
            link.addEventListener('click', (e) => {
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                showEventDetail(event, true);
            });
            content.appendChild(link);
        }

        li.appendChild(content);
        return li;
    };

    const buildUpcomingEventCard = (event) => {
        const article = el('article', 'upcoming-event');
        const info = el('div', 'upcoming-event-info');

        info.appendChild(el('span', 'upcoming-event-eyebrow', 'Nächstes Event'));
        info.appendChild(el('h4', 'upcoming-event-title', event.title));

        const meta = el('p', 'upcoming-event-meta');
        const when = el('span', 'upcoming-event-when');
        when.appendChild(el('span', null, '🗓️')).setAttribute('aria-hidden', 'true');
        const time = document.createElement('time');
        time.setAttribute('datetime', event.datetime);
        time.textContent = event.dateDisplay;
        when.appendChild(time);
        meta.appendChild(when);

        const where = el('span', 'upcoming-event-where');
        where.appendChild(el('span', null, '📍')).setAttribute('aria-hidden', 'true');
        where.appendChild(document.createTextNode(` ${event.venue}`));
        meta.appendChild(where);

        info.appendChild(meta);

        if (event.desc) {
            // Beschreibungstext deckt Tour/Support bereits narrativ ab
            info.appendChild(el('p', 'upcoming-event-desc', event.desc));
        } else {
            buildEventDetails(event)
                .filter((node) => !node.classList.contains('event-venue')) // Ort steht bereits in der Meta-Zeile
                .forEach((node) => info.appendChild(node));
        }

        article.appendChild(info);
        return article;
    };

    const renderUpcomingEvent = (events, today) => {
        if (!upcomingContainer) return;
        upcomingContainer.innerHTML = '';

        const futureEvents = events.filter((event) => parseISODate(event.datetime) >= today).sort((a, b) => parseISODate(a.datetime) - parseISODate(b.datetime));

        if (futureEvents.length === 0) {
            upcomingContainer.appendChild(el('p', 'note', 'Aktuell ist kein neues Event geplant. Schau bald wieder vorbei!'));
            return;
        }

        upcomingContainer.appendChild(buildUpcomingEventCard(futureEvents[0]));
    };

    const renderPastEvents = (events, today) => {
        if (!yearAccordion) return;
        yearAccordion.innerHTML = '';

        const pastEvents = events.filter((event) => parseISODate(event.datetime) < today);

        if (pastEvents.length === 0) {
            yearAccordion.appendChild(el('p', 'note', 'Noch keine besuchten Events vorhanden.'));
            return;
        }

        const byYear = new Map();
        pastEvents.forEach((event) => {
            const year = parseISODate(event.datetime).getFullYear();
            if (!byYear.has(year)) byYear.set(year, []);
            byYear.get(year).push(event);
        });

        const years = Array.from(byYear.keys()).sort((a, b) => b - a);

        years.forEach((year, index) => {
            // Neueste zuerst, älteste zuletzt
            const yearEvents = byYear.get(year).sort((a, b) => parseISODate(b.datetime) - parseISODate(a.datetime));

            const details = el('details', 'year');
            if (index === 0) details.open = true;

            const summary = document.createElement('summary');
            summary.appendChild(el('span', 'year-label', String(year)));
            summary.appendChild(el('span', 'year-count', yearEvents.length === 1 ? '1 Event' : `${yearEvents.length} Events`));
            const yearIcon = el('span', 'year-icon');
            yearIcon.setAttribute('aria-hidden', 'true');
            summary.appendChild(yearIcon);
            details.appendChild(summary);

            const ol = el('ol', 'timeline timeline-compact');
            ol.setAttribute('aria-label', `Events ${year}`);
            yearEvents.forEach((event) => ol.appendChild(buildTimelineItem(event)));
            details.appendChild(ol);

            yearAccordion.appendChild(details);
        });
    };

    eventsPromise
        .then((events) => {
            const today = getStartOfToday();
            events.forEach((event) => {
                if (event.id && parseISODate(event.datetime) < today) detailEvents.set(event.id, event);
            });
            renderUpcomingEvent(events, today);
            renderPastEvents(events, today);
            if (getEventParam()) syncModalWithUrl();
        })
        .catch(() => {
            const errorMsg = 'Events konnten nicht geladen werden.';
            if (upcomingContainer) {
                upcomingContainer.innerHTML = '';
                upcomingContainer.appendChild(el('p', 'note', errorMsg));
            }
            if (yearAccordion) {
                yearAccordion.innerHTML = '';
                yearAccordion.appendChild(el('p', 'note', errorMsg));
            }
        });
})();

/**
 * Musik (Playlists & Featured Album)
 * Lädt music.json; Streaming-Links werden nur angezeigt, wenn sie konfiguriert sind.
 */
(function () {
    'use strict';

    const playlistsContainer = document.getElementById('playlists-container');
    const featuredContainer = document.getElementById('featured-album-container');

    if (!playlistsContainer && !featuredContainer) {
        return;
    }

    // Reihenfolge entspricht der Anzeige der Buttons
    const SERVICES = {
        apple: { label: 'Apple Music', icon: 'icon-apple', className: 'stream-btn-apple' },
        spotify: { label: 'Spotify', icon: 'icon-spotify', className: 'stream-btn-spotify' },
        youtube: { label: 'YouTube', icon: 'icon-youtube', className: 'stream-btn-youtube' }
    };

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    const isHttpsUrl = (value) => typeof value === 'string' && /^https:\/\//.test(value);

    const buildIcon = (iconId, size) => {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', String(size));
        svg.setAttribute('height', String(size));
        svg.setAttribute('focusable', 'false');
        const use = document.createElementNS(ns, 'use');
        use.setAttribute('href', `#${iconId}`);
        svg.appendChild(use);
        return svg;
    };

    const externalLink = (className, url) => {
        const link = el('a', className);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
    };

    const buildPlaylistCard = (playlist) => {
        const service = SERVICES[playlist.service];
        if (!service || !isHttpsUrl(playlist.url) || !playlist.title) return null;

        const li = el('li');
        const card = externalLink('playlist-card', playlist.url);

        const icon = el('span', 'playlist-icon');
        icon.setAttribute('aria-hidden', 'true');
        icon.appendChild(buildIcon(service.icon, 28));
        card.appendChild(icon);

        const text = el('span', 'playlist-text');
        text.appendChild(el('span', 'playlist-label', `${service.label} · Playlist`));
        text.appendChild(el('span', 'playlist-title', playlist.title));
        if (playlist.description) text.appendChild(el('span', 'playlist-desc', playlist.description));
        card.appendChild(text);

        const cta = el('span', 'playlist-cta', '▶');
        cta.setAttribute('aria-hidden', 'true');
        card.appendChild(cta);
        card.appendChild(el('span', 'visually-hidden', `Playlist auf ${service.label} öffnen (öffnet in neuem Tab)`));

        li.appendChild(card);
        return li;
    };

    const renderPlaylists = (playlists) => {
        if (!playlistsContainer) return;
        playlistsContainer.innerHTML = '';

        const items = (Array.isArray(playlists) ? playlists : []).map(buildPlaylistCard).filter(Boolean);
        if (!items.length) {
            playlistsContainer.appendChild(el('p', 'note', 'Aktuell sind keine Playlists verfügbar.'));
            return;
        }

        const list = el('ul', 'playlists');
        list.setAttribute('role', 'list');
        items.forEach((item) => list.appendChild(item));
        playlistsContainer.appendChild(list);
    };

    const buildStreamLinks = (links) => {
        const items = Object.keys(SERVICES)
            .filter((key) => links && isHttpsUrl(links[key]))
            .map((key) => {
                const service = SERVICES[key];
                const li = el('li');
                const link = externalLink(`stream-btn ${service.className}`, links[key]);

                const icon = el('span', 'stream-btn-icon');
                icon.setAttribute('aria-hidden', 'true');
                icon.appendChild(buildIcon(service.icon, 18));
                link.appendChild(icon);
                link.appendChild(el('span', null, service.label));
                link.appendChild(el('span', 'visually-hidden', '(öffnet in neuem Tab)'));

                li.appendChild(link);
                return li;
            });
        if (!items.length) return null;

        const list = el('ul', 'featured-links');
        list.setAttribute('role', 'list');
        list.setAttribute('aria-label', 'Album auf Streaming-Diensten anhören');
        items.forEach((item) => list.appendChild(item));
        return list;
    };

    const renderFeaturedAlbum = (album) => {
        if (!featuredContainer) return;
        featuredContainer.innerHTML = '';

        if (!album || !album.artist || !album.title) {
            featuredContainer.appendChild(el('p', 'note', 'Aktuell ist kein Album ausgewählt.'));
            return;
        }

        const article = el('article', 'featured-album');

        const cover = el('span', 'featured-cover');
        cover.setAttribute('aria-hidden', 'true');
        cover.appendChild(el('span', 'featured-cover-icon', '🎧'));
        const hint = el('span', 'featured-cover-hint');
        hint.appendChild(el('span', 'featured-cover-artist', album.artist.toUpperCase()));
        hint.appendChild(el('span', 'featured-cover-title', album.title));
        cover.appendChild(hint);
        article.appendChild(cover);

        const info = el('div', 'featured-info');
        info.appendChild(el('span', 'featured-eyebrow', album.year ? `Featured Album · ${album.year}` : 'Featured Album'));
        info.appendChild(el('p', 'featured-artist', album.artist));
        info.appendChild(el('p', 'featured-album-title', album.title));
        if (album.description) info.appendChild(el('p', 'featured-desc', album.description));
        const links = buildStreamLinks(album.links);
        if (links) info.appendChild(links);
        article.appendChild(info);

        featuredContainer.appendChild(article);
    };

    fetch('music.json')
        .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .then((data) => {
            renderPlaylists(data.playlists);
            renderFeaturedAlbum(data.featuredAlbum);
        })
        .catch(() => {
            const errorMsg = 'Musik-Einträge konnten nicht geladen werden.';
            [playlistsContainer, featuredContainer].forEach((container) => {
                if (!container) return;
                container.innerHTML = '';
                container.appendChild(el('p', 'note', errorMsg));
            });
        });
})();

/**
 * Foto-Diashow (Fotos-Bereich)
 * Sammelt alle Fotos aus den Detail-JSONs vergangener Events und zeigt sie in zufälliger Reihenfolge.
 * Ein Browser kann keinen Ordner auflisten, deshalb dienen die Detail-JSONs als Quelle.
 */
(function () {
    'use strict';

    const container = document.getElementById('slideshow-container');
    if (!container) {
        return;
    }

    const INTERVAL_MS = 5000;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    const parseISODate = (isoDate) => {
        const [year, month, day] = isoDate.split('-').map(Number);
        return new Date(year, month - 1, day);
    };

    const shuffle = (list) => {
        for (let i = list.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    };

    const loadPhotos = () =>
        fetch('concerts.json')
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            })
            .then((data) => {
                const now = new Date();
                const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const events = (Array.isArray(data.events) ? data.events : []).filter((event) => event.id && parseISODate(event.datetime) < today);

                return Promise.all(
                    events.map((event) =>
                        fetch(`events/${event.datetime.slice(0, 4)}/${encodeURIComponent(event.id)}.json`)
                            .then((response) => (response.ok ? response.json() : null))
                            .catch(() => null)
                            .then((detail) =>
                                (detail && Array.isArray(detail.photos) ? detail.photos : [])
                                    .filter((photo) => photo.src)
                                    .map((photo) => ({ src: photo.src, alt: photo.alt || '', eventId: event.id, title: event.title, date: event.dateDisplay }))
                            )
                    )
                );
            })
            .then((groups) => [].concat(...groups));

    const build = (photos) => {
        container.innerHTML = '';

        const root = el('div', 'slideshow');
        root.setAttribute('role', 'group');
        root.setAttribute('aria-roledescription', 'Diashow');
        root.setAttribute('aria-label', 'Fotos von unseren Events');

        const stage = el('figure', 'slideshow-stage');
        const img = el('img', 'slideshow-img');
        const caption = el('figcaption', 'slideshow-caption');
        const captionText = el('span', 'slideshow-caption-text');
        const captionTitle = el('strong');
        const captionMeta = el('span', 'slideshow-caption-meta');
        captionText.appendChild(captionTitle);
        captionText.appendChild(captionMeta);
        const eventButton = el('button', 'event-details-link', 'Zum Event');
        eventButton.type = 'button';
        caption.appendChild(captionText);
        caption.appendChild(eventButton);
        stage.appendChild(img);
        stage.appendChild(caption);
        root.appendChild(stage);

        const controls = el('div', 'slideshow-controls');
        const prev = el('button', 'slideshow-btn', '\u2039');
        const toggle = el('button', 'slideshow-btn');
        const counter = el('span', 'slideshow-counter');
        const next = el('button', 'slideshow-btn', '\u203A');
        [prev, toggle, next].forEach((button) => {
            button.type = 'button';
        });
        prev.setAttribute('aria-label', 'Vorheriges Foto');
        next.setAttribute('aria-label', 'Nächstes Foto');
        controls.appendChild(prev);
        controls.appendChild(toggle);
        controls.appendChild(counter);
        controls.appendChild(next);
        root.appendChild(controls);
        container.appendChild(root);

        let index = 0;
        let playing = !reduceMotion;
        let visible = false;
        let hovered = false;
        let timer = null;

        const show = (target) => {
            index = (target + photos.length) % photos.length;
            const photo = photos[index];
            img.classList.add('is-loading');
            img.onload = () => img.classList.remove('is-loading');
            img.onerror = () => img.classList.remove('is-loading');
            img.alt = photo.alt;
            img.src = photo.src;
            captionTitle.textContent = photo.alt || photo.title;
            captionMeta.textContent = `${photo.title} · ${photo.date}`;
            eventButton.setAttribute('aria-label', `Zum Event ${photo.title}`);
            counter.textContent = `${index + 1} / ${photos.length}`;
            // Nächstes Foto vorladen
            new Image().src = photos[(index + 1) % photos.length].src;
        };

        const updateTimer = () => {
            window.clearInterval(timer);
            timer = null;
            if (playing && visible && !hovered && photos.length > 1) {
                timer = window.setInterval(() => {
                    if (!document.hidden) show(index + 1);
                }, INTERVAL_MS);
            }
        };

        const updateToggle = () => {
            toggle.textContent = playing ? '\u275A\u275A' : '\u25B6';
            toggle.setAttribute('aria-label', playing ? 'Diashow anhalten' : 'Diashow starten');
            // Automatische Wechsel nicht vorlesen, manuelle schon
            stage.setAttribute('aria-live', playing ? 'off' : 'polite');
        };

        prev.addEventListener('click', () => show(index - 1));
        next.addEventListener('click', () => show(index + 1));
        toggle.addEventListener('click', () => {
            playing = !playing;
            updateToggle();
            updateTimer();
        });
        eventButton.addEventListener('click', () => {
            if (window.bpEvents) window.bpEvents.open(photos[index].eventId);
        });

        root.addEventListener('mouseenter', () => {
            hovered = true;
            updateTimer();
        });
        root.addEventListener('mouseleave', () => {
            hovered = false;
            updateTimer();
        });
        root.addEventListener('focusin', () => {
            hovered = true;
            updateTimer();
        });
        root.addEventListener('focusout', () => {
            hovered = false;
            updateTimer();
        });
        root.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') show(index - 1);
            else if (e.key === 'ArrowRight') show(index + 1);
        });

        let touchStartX = 0;
        let touchStartY = 0;
        stage.addEventListener(
            'touchstart',
            (e) => {
                touchStartX = e.changedTouches[0].clientX;
                touchStartY = e.changedTouches[0].clientY;
            },
            { passive: true }
        );
        stage.addEventListener(
            'touchend',
            (e) => {
                const dx = e.changedTouches[0].clientX - touchStartX;
                const dy = e.changedTouches[0].clientY - touchStartY;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
            },
            { passive: true }
        );

        if (photos.length < 2) {
            [prev, next, toggle, counter].forEach((node) => {
                node.hidden = true;
            });
        }

        updateToggle();
        show(0);

        // Nur weiterschalten, solange die Diashow im Bild ist
        if ('IntersectionObserver' in window) {
            new IntersectionObserver((entries) => {
                visible = entries[0].isIntersecting;
                updateTimer();
            }).observe(root);
        } else {
            visible = true;
            updateTimer();
        }
    };

    const init = () => {
        loadPhotos()
            .then((photos) => {
                if (!photos.length) {
                    container.innerHTML = '';
                    container.appendChild(el('p', 'note', 'Noch keine Fotos vorhanden.'));
                    return;
                }
                build(shuffle(photos));
            })
            .catch(() => {
                container.innerHTML = '';
                container.appendChild(el('p', 'note', 'Fotos konnten nicht geladen werden.'));
            });
    };

    // Erst laden, wenn der Bereich fast sichtbar ist
    if ('IntersectionObserver' in window) {
        const loader = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    loader.disconnect();
                    init();
                }
            },
            { rootMargin: '300px' }
        );
        loader.observe(container);
    } else {
        init();
    }
})();
