// Banner mit wichtigen Infos (Feiertagsgrüße, Abwesenheit, Hinweise für Leser und Crew)
// true = Banner anzeigen, false = Banner ausblenden
const BANNER_ENABLED = false;

// Text des Banners (reiner Text, kein HTML)
const BANNER_TEXT = 'Frohe Weihnachten wünscht die Crew der Binnenland-Piraten! 🎄';

(function () {
    'use strict';

    if (!BANNER_ENABLED || !BANNER_TEXT || !BANNER_TEXT.trim()) return;

    const root = document.documentElement;

    const banner = document.createElement('div');
    banner.className = 'site-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Hinweis');

    const text = document.createElement('p');
    text.className = 'site-banner-text';
    text.textContent = BANNER_TEXT;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'site-banner-close';
    close.setAttribute('aria-label', 'Hinweis schließen');
    close.innerHTML = '<span aria-hidden="true">&times;</span>';

    banner.appendChild(text);
    banner.appendChild(close);
    document.body.insertBefore(banner, document.body.firstChild);

    // Header und Inhalte rutschen um die Bannerhöhe nach unten
    const updateHeight = () => root.style.setProperty('--banner-height', `${banner.offsetHeight}px`);
    updateHeight();
    window.addEventListener('resize', updateHeight);
    if (window.ResizeObserver) new ResizeObserver(updateHeight).observe(banner);

    // Wegklicken gilt nur bis zum nächsten Seitenaufruf
    close.addEventListener('click', () => {
        window.removeEventListener('resize', updateHeight);
        banner.remove();
        root.style.removeProperty('--banner-height');
    });
})();
