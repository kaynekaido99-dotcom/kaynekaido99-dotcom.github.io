/*!
 * theme.js — System / Light / Dark mode.
 * Stored choice: localStorage 'portfolio-theme' = 'system' | 'light' | 'dark'.
 * Sets  <html data-theme="light|dark">  (+ the "dark" class for Tailwind) and
 * <html data-theme-pref="system|light|dark"> for the buttons.
 */
(function () {
    'use strict';
    var KEY = 'portfolio-theme';
    var root = document.documentElement;
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var revealId = 0;

    function getPref() {
        try { var v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark' || v === 'system') return v; } catch (e) { }
        return 'system';
    }
    function resolve(pref) { return pref === 'system' ? (mq.matches ? 'dark' : 'light') : pref; }

    function apply(pref) {
        var theme = resolve(pref);
        root.setAttribute('data-theme', theme);
        root.setAttribute('data-theme-pref', pref);
        root.classList.toggle('dark', theme === 'dark');
        root.style.colorScheme = theme;
        var meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
        meta.content = theme === 'dark' ? '#09090b' : '#f4f4f5';
        document.querySelectorAll('.theme-btn').forEach(function (b) {
            b.setAttribute('aria-pressed', b.getAttribute('data-theme-set') === pref ? 'true' : 'false');
        });
        window.dispatchEvent(new CustomEvent('themechange', { detail: { pref: pref, theme: theme } }));
    }

    function set(pref, button) {
        try { localStorage.setItem(KEY, pref); } catch (e) { }
        var theme = resolve(pref);
        if (!button || typeof document.startViewTransition !== 'function' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
            root.getAttribute('data-theme') === theme) {
            apply(pref);
            return;
        }

        var icon = button.querySelector('svg') || button;
        var rect = icon.getBoundingClientRect();
        if (!rect.width || !rect.height) {
            apply(pref);
            return;
        }

        var x = rect.left + rect.width / 2;
        var y = rect.top + rect.height / 2;
        var radius = Math.max(
            Math.hypot(x, y),
            Math.hypot(window.innerWidth - x, y),
            Math.hypot(x, window.innerHeight - y),
            Math.hypot(window.innerWidth - x, window.innerHeight - y)
        );
        root.style.setProperty('--theme-reveal-x', x + 'px');
        root.style.setProperty('--theme-reveal-y', y + 'px');
        root.style.setProperty('--theme-reveal-radius', radius + 'px');
        root.classList.add('theme-reveal-active');

        var id = ++revealId;
        var transition = document.startViewTransition(function () { apply(pref); });
        function clearReveal() {
            if (id !== revealId) return;
            root.classList.remove('theme-reveal-active');
            root.style.removeProperty('--theme-reveal-x');
            root.style.removeProperty('--theme-reveal-y');
            root.style.removeProperty('--theme-reveal-radius');
        }
        transition.finished.then(clearReveal, clearReveal);
    }

    apply(getPref()); // runs in <head>: no flash of the wrong theme

    var onSys = function () { if (getPref() === 'system') apply('system'); };
    if (mq.addEventListener) mq.addEventListener('change', onSys); else if (mq.addListener) mq.addListener(onSys);

    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.theme-btn');
        if (b) set(b.getAttribute('data-theme-set'), b);
    });
    document.addEventListener('keydown', function (e) { // arrow keys move through the group
        var b = e.target.closest && e.target.closest('.theme-btn');
        if (!b || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        var all = Array.prototype.slice.call(document.querySelectorAll('.theme-btn'));
        var n = all[(all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
        n.focus(); n.click(); e.preventDefault();
    });
    document.addEventListener('DOMContentLoaded', function () { apply(getPref()); });
    window.addEventListener('storage', function (e) { if (e.key === KEY) apply(getPref()); });

    window.PortfolioTheme = { set: set, get: getPref };
})();
