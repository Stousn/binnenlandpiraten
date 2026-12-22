// Test-Override: true = immer zeigen, false = nie zeigen, null = automatisch nach Datum
// Awards-Show beim Seitenstart (automatisch 24.12. bis 31.12.)
const AWARDS_FORCE = null;

// Jahr, das im Titel der Awards-Show steht
const AWARDS_YEAR = 2026;

/**
 * Awards-Show
 * Lädt awards.json und zeigt beim Seitenstart ein Modal: Begrüßung, dann je Kategorie
 * erst die Nominierten und auf Klick den Gewinner, zum Schluss das Publikumsvoting
 * als Hauptpreis und eine Übersicht aller Gewinner. Jederzeit überspringbar (X, Esc, Button).
 * Bei Direktlinks (?crew, ?event, #abschnitt) wird die Show nicht gezeigt.
 */
(function () {
    'use strict';

    function inSeason(d) {
        return d.getMonth() === 11 && d.getDate() >= 24;
    }

    const enabled = AWARDS_FORCE === null ? inSeason(new Date()) : AWARDS_FORCE;
    if (!enabled) return;

    const params = new URLSearchParams(window.location.search);
    if (params.has('crew') || params.has('event') || window.location.hash.length > 1) return;
    if (!window.bpModal) return;

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    const hidden = (node) => {
        node.setAttribute('aria-hidden', 'true');
        return node;
    };

    const SUPPORT_SEPARATOR = ', Support: ';

    const toNominee = (raw) => {
        const name = String(raw.name || '');
        const index = name.indexOf(SUPPORT_SEPARATOR);
        return {
            id: raw.id,
            title: index === -1 ? name : name.slice(0, index),
            support: index === -1 ? '' : name.slice(index + SUPPORT_SEPARATOR.length),
            votes: typeof raw.votes === 'number' ? raw.votes : null,
            percent: typeof raw.percent === 'number' ? raw.percent : null
        };
    };

    // Jury: `winner` verweist auf die Nominierten-ID. Public: ohne `winner` gewinnen die meisten Stimmen.
    const toCategory = (raw, kind) => {
        const nominees = (Array.isArray(raw.nominees) ? raw.nominees : []).map(toNominee);
        // Prozent im Verhältnis zu allen abgegebenen Stimmen, sofern nicht bereits in der JSON hinterlegt
        const totalVotes = nominees.reduce((sum, nominee) => sum + (nominee.votes || 0), 0);
        nominees.forEach((nominee) => {
            if (nominee.percent === null && nominee.votes !== null && totalVotes > 0) nominee.percent = Math.round((nominee.votes / totalVotes) * 100);
        });
        let winners = nominees.filter((nominee) => nominee.id === raw.winner);
        if (raw.winner === undefined && kind === 'public') {
            const max = Math.max(...nominees.map((nominee) => nominee.votes || 0));
            winners = nominees.filter((nominee) => nominee.votes === max);
        }
        return { kind, name: String(raw.name || ''), nominees, winners };
    };

    const parseCategories = (data) => {
        const jury = (Array.isArray(data.juryAwards) ? data.juryAwards : []).map((raw) => toCategory(raw, 'jury'));
        const publicAwards = (Array.isArray(data.publicAwards) ? data.publicAwards : []).map((raw) => toCategory(raw, 'public'));
        return jury.concat(publicAwards).filter((category) => category.name && category.nominees.length && category.winners.length);
    };

    const KIND_LABEL = { jury: 'Jury Award', public: 'Public Award' };
    const KIND_TEXT = {
        jury: 'Entschieden von der Fachjury der Binnenland-Piraten.',
        public: 'Gewählt von den Binnenland-Piraten und ihren Freunden. Die Nominierten hat die Jury ausgewählt.'
    };

    const percentLabel = (percent) => `${percent} %`;

    const winnerNames = (category) => category.winners.map((winner) => winner.title).join(' & ');

    const buildKindBadge = (kind) => el('span', `awards-kind awards-kind-${kind}`, KIND_LABEL[kind]);

    const buildNomineeCard = (nominee, index, isWinner) => {
        const li = el('li', isWinner ? 'awards-nominee is-winner' : 'awards-nominee');
        li.style.setProperty('--i', String(index));
        li.appendChild(el('span', 'awards-nominee-title', nominee.title));
        if (nominee.support) li.appendChild(el('span', 'awards-nominee-support', `Support: ${nominee.support}`));
        return li;
    };

    // Rangliste mit Prozentbalken; gleicher Prozentwert = gleicher Platz
    const buildRanking = (category) => {
        const sorted = category.nominees.slice().sort((a, b) => (b.percent || 0) - (a.percent || 0));
        const max = Math.max(1, ...sorted.map((nominee) => nominee.percent || 0));
        const list = el('ol', 'awards-ranking');
        let rank = 0;
        let previousPercent = null;
        sorted.forEach((nominee, index) => {
            if (nominee.percent !== previousPercent) rank = index + 1;
            previousPercent = nominee.percent;
            const isWinner = category.winners.includes(nominee);
            const li = el('li', isWinner ? 'awards-rank is-winner' : 'awards-rank');
            li.style.setProperty('--i', String(index));
            li.appendChild(el('span', 'awards-rank-place', `Platz ${rank}`));
            const text = el('span', 'awards-rank-text');
            text.appendChild(el('span', 'awards-nominee-title', nominee.title));
            if (nominee.support) text.appendChild(el('span', 'awards-nominee-support', `Support: ${nominee.support}`));
            li.appendChild(text);
            li.appendChild(el('span', 'awards-rank-percent', percentLabel(nominee.percent || 0)));
            const bar = hidden(el('span', 'awards-rank-bar'));
            bar.style.setProperty('--w', `${Math.round(((nominee.percent || 0) / max) * 100)}%`);
            li.appendChild(bar);
            list.appendChild(li);
        });
        return list;
    };

    const dialogTitle = `Die Binnenland-Piraten Awards ${AWARDS_YEAR}`;

    const modal = el('div', 'modal awards-modal');
    modal.id = 'modal-awards';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'modal-awards-title');
    modal.setAttribute('aria-hidden', 'true');
    modal.hidden = true;

    const dialog = el('div', 'modal-dialog awards-dialog');
    dialog.setAttribute('role', 'document');
    const header = el('header', 'modal-header');
    const title = el('h2', null, `🏆 ${dialogTitle}`);
    title.id = 'modal-awards-title';
    const closeButton = el('button', 'modal-close');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', 'Awards schließen und zur Startseite');
    closeButton.appendChild(hidden(el('span', null, '×')));
    header.appendChild(title);
    header.appendChild(closeButton);
    const body = el('div', 'modal-body awards-body');
    body.id = 'modal-awards-body';
    dialog.appendChild(header);
    dialog.appendChild(body);
    modal.appendChild(dialog);
    document.body.appendChild(modal);

    const close = () => window.bpModal.close(modal);
    closeButton.addEventListener('click', close);

    const startShow = (categories) => {
        // Schritte: 0 = Begrüßung, 1..n = Kategorien, n+1 = Übersicht
        const last = categories.length + 1;
        let step = 0;
        let revealed = false;

        const button = (label, className, handler) => {
            const node = el('button', className, label);
            node.type = 'button';
            node.addEventListener('click', handler);
            return node;
        };

        const buildFooter = (buttons) => {
            const footer = el('div', 'awards-footer');
            buttons.forEach((node) => footer.appendChild(node));
            return footer;
        };

        const go = (newStep, newRevealed) => {
            step = newStep;
            revealed = newRevealed;
            render();
        };

        const next = () => {
            const category = categories[step - 1];
            if (category && !revealed) go(step, true);
            else go(step + 1, false);
        };

        const back = () => {
            if (categories[step - 1] && revealed) go(step, false);
            else go(step - 1, step - 1 >= 1);
        };

        const buildHeading = (text) => {
            const heading = el('h3', 'awards-heading', text);
            heading.tabIndex = -1;
            return heading;
        };

        const renderIntro = () => {
            const wrap = el('div', 'awards-intro');
            wrap.appendChild(hidden(el('div', 'awards-trophy', '🏆')));
            const heading = buildHeading(`Binnenland-Piraten Awards ${AWARDS_YEAR}`);
            wrap.appendChild(heading);
            wrap.appendChild(el('p', 'awards-lead', 'Das Konzertjahr im Rückblick: Wer hatte das beste Licht, den besten Ton und die beste Show?'));
            const kinds = el('ul', 'awards-kinds');
            kinds.setAttribute('role', 'list');
            ['jury', 'public'].forEach((kind) => {
                const li = el('li');
                li.appendChild(buildKindBadge(kind));
                li.appendChild(el('span', null, KIND_TEXT[kind]));
                kinds.appendChild(li);
            });
            wrap.appendChild(kinds);
            wrap.appendChild(el('p', 'awards-hint', `${categories.length} Kategorien. Du kannst jederzeit zur Startseite wechseln.`));
            wrap.appendChild(buildFooter([button('Weiter zur Startseite', 'btn btn-ghost', close), button('Awards ansehen', 'btn btn-primary', next)]));
            return { node: wrap, focus: heading };
        };

        const renderCategory = (category) => {
            const wrap = el('div', 'awards-category');
            const meta = el('p', 'awards-meta');
            meta.appendChild(buildKindBadge(category.kind));
            meta.appendChild(el('span', 'awards-progress', `Kategorie ${step} von ${categories.length}`));
            wrap.appendChild(meta);
            const heading = buildHeading(category.name);
            wrap.appendChild(heading);
            wrap.appendChild(el('p', 'awards-lead', KIND_TEXT[category.kind]));

            let focus = heading;
            if (!revealed) {
                wrap.appendChild(el('h4', 'awards-subheading', 'Die Nominierten'));
                const list = el('ul', 'awards-nominees');
                list.setAttribute('role', 'list');
                category.nominees.forEach((nominee, index) => list.appendChild(buildNomineeCard(nominee, index, false)));
                wrap.appendChild(list);
            } else {
                const winner = el('section', 'awards-winner');
                winner.appendChild(hidden(el('div', 'awards-trophy', '🏆')));
                winner.appendChild(el('p', 'awards-winner-label', category.winners.length > 1 ? 'Gewinner' : 'Und der Gewinner ist'));
                const winnerHeading = el('h4', 'awards-winner-name', winnerNames(category));
                winnerHeading.tabIndex = -1;
                winner.appendChild(winnerHeading);
                const supports = category.winners.filter((nominee) => nominee.support).map((nominee) => `Support: ${nominee.support}`);
                if (supports.length) winner.appendChild(el('p', 'awards-winner-support', supports.join(' · ')));
                wrap.appendChild(winner);
                focus = winnerHeading;

                if (category.kind === 'public') {
                    wrap.appendChild(el('h4', 'awards-subheading', 'Das Ergebnis'));
                    wrap.appendChild(buildRanking(category));
                } else if (category.nominees.length > category.winners.length) {
                    wrap.appendChild(el('h4', 'awards-subheading', 'Weitere Nominierte'));
                    const list = el('ul', 'awards-nominees awards-nominees-others');
                    list.setAttribute('role', 'list');
                    category.nominees.filter((nominee) => !category.winners.includes(nominee)).forEach((nominee, index) => list.appendChild(buildNomineeCard(nominee, index, false)));
                    wrap.appendChild(list);
                }
            }

            const isLast = step === categories.length;
            const nextLabel = !revealed ? 'Gewinner enthüllen' : isLast ? 'Zur Übersicht' : 'Nächste Kategorie';
            wrap.appendChild(buildFooter([button('Zurück', 'btn btn-ghost', back), button('Awards beenden', 'btn btn-ghost', close), button(nextLabel, 'btn btn-primary', next)]));
            return { node: wrap, focus };
        };

        const renderSummary = () => {
            const wrap = el('div', 'awards-summary');
            const heading = buildHeading('Alle Gewinner im Überblick');
            wrap.appendChild(heading);
            [
                ['jury', 'Jury Awards'],
                ['public', 'Public Awards']
            ].forEach(([kind, label]) => {
                const entries = categories.filter((category) => category.kind === kind);
                if (!entries.length) return;
                const section = el('section', 'awards-summary-group');
                section.appendChild(el('h4', 'awards-subheading', label));
                const list = el('dl', 'awards-summary-list');
                entries.forEach((category) => {
                    const row = el('div', 'awards-summary-row');
                    row.appendChild(el('dt', null, category.name));
                    row.appendChild(el('dd', null, winnerNames(category)));
                    list.appendChild(row);
                });
                section.appendChild(list);
                wrap.appendChild(section);
            });
            wrap.appendChild(el('p', 'awards-lead', 'Danke an alle, die abgestimmt haben, und natürlich an alle nominierten Acts. Auf ein tolles Konzertjahr!'));
            wrap.appendChild(buildFooter([button('Zurück', 'btn btn-ghost', back), button('Zur Startseite', 'btn btn-primary', close)]));
            return { node: wrap, focus: heading };
        };

        let currentFocus = null;

        function render() {
            const view = step === 0 ? renderIntro() : step === last ? renderSummary() : renderCategory(categories[step - 1]);
            body.innerHTML = '';
            body.appendChild(view.node);
            body.scrollTop = 0;
            currentFocus = view.focus;
            currentFocus.focus({ preventScroll: true });
        }

        window.bpModal.open(modal);
        render();
        // Das Modal fokussiert beim Öffnen zunächst den Schließen-Button; wir wollen die Überschrift
        window.requestAnimationFrame(() => currentFocus.focus({ preventScroll: true }));
    };

    fetch('awards.json')
        .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .then((data) => {
            const categories = parseCategories(data);
            if (categories.length) startShow(categories);
        })
        .catch(() => {});
})();
