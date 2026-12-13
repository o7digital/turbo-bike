// DivertiBici adaptation of the Suitesmine Bot O7Widget.
(() => {
    if (document.querySelector('diverti-olivia')) return;
    const host = document.createElement('diverti-olivia');
    document.body.append(host);
    const root = host.attachShadow({mode:'open'});
    const svg = path => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
    const close = svg('M6 6l12 12M18 6 6 18');
    const chat = svg('M4 17a9.5 9.5 0 1 1 4 4l-6 1z');
    root.innerHTML = `
        <link rel="stylesheet" href="/assets/olivia.css">
        <section id="panel" role="dialog" aria-label="Olivia IA DivertiBici" hidden>
            <header>
                <span class="badge">${svg('M10 3q0 9 9 10-9 0-9 9 0-9-8-9 8-1 8-10ZM19 2v6m-3-3h6')}</span>
                <div><strong>Olivia IA · DivertiBici</strong><div class="status" role="status">Conectando…</div></div>
                <button class="close" aria-label="Cerrar chat">${close}</button>
            </header>
            <main>
                <div role="log" aria-label="Conversación" aria-live="polite">
                    <p>¡Hola! Soy Olivia, tu asesora de DivertiBici. ¿Qué tipo de bici buscas y cuánto te gustaría invertir?</p>
                </div>
                <div class="suggestions">
                    <button>Eléctricas</button><button>Montaña</button><button>Hasta $10,000</button>
                </div>
                <a href="/#catalogo" class="catalog">Explorar catálogo ↗</a>
            </main>
            <footer>
                <div class="consent">
                    <input type="checkbox" id="consent">
                    <div><label for="consent">Acepto el tratamiento de mis datos para esta conversación.</label>
                    <button class="privacy">Aviso de privacidad</button></div>
                </div>
                <form>
                    <input maxlength="800" type="text" autocomplete="off" aria-label="Mensaje para Olivia" placeholder="Escribe tu pregunta…" required>
                    <button type="submit" aria-label="Enviar mensaje">${svg('M21 3 3 10l8 3 3 8zM11 13 21 3')}</button>
                </form>
            </footer>
        </section>
        <button class="toggle" aria-controls="panel" aria-expanded="false" aria-label="Abrir chat con Olivia">${chat}</button>`;
    const $ = selector => root.querySelector(selector);
    const panel = $('#panel'), toggle = $('.toggle'), status = $('.status');
    const field = $('form input'), consent = $('#consent'), log = $('[role=log]');
    let busy = false, checked = false;
    const history = [];
    const setStatus = mode => {
        status.dataset.mode = mode;
        status.textContent = {ai:'En línea',catalog:'Solo catálogo',ready:'Asistente de compras',offline:'Sin conexión'}[mode];
    };
    function show(open) {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded',String(open));
        toggle.setAttribute('aria-label',open ? 'Cerrar chat de Olivia' : 'Abrir chat con Olivia');
        toggle.innerHTML = open ? close : chat;
        if (!open) return toggle.focus({preventScroll:true});
        if (!checked) {
            checked = true;
            fetch('/api/olivia',{cache:'no-store'}).then(r => r.json()).then(data => {
                if (!history.length) setStatus(data.configured ? 'ready' : 'catalog');
            }).catch(() => setStatus('offline'));
        }
        (consent.checked ? field : consent).focus({preventScroll:true});
    }
    toggle.onclick = () => show(panel.hidden);
    $('.close').onclick = () => show(false);
    root.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !panel.hidden) show(false);
    });
    $('.privacy').onclick = () => {
        if (window.turboBikeApp?.openPrivacyModal) {
            show(false);
            window.turboBikeApp.openPrivacyModal();
        } else window.open('/#privacyModal','_blank','noopener,noreferrer');
    };
    if (location.hash === '#privacyModal') {
        window.addEventListener('DOMContentLoaded', () => window.turboBikeApp?.openPrivacyModal(), {once:true});
    }
    $('.catalog').onclick = () => show(false);
    function controls() {
        field.disabled = busy || !consent.checked;
        $('form button').disabled = field.disabled || !field.value.trim();
        root.querySelectorAll('.suggestions button').forEach(b => { b.disabled = busy; });
    }
    field.oninput = controls;
    consent.onchange = () => {
        controls();
        if (!consent.checked) {
            field.value = '';
            history.length = 0;
            log.replaceChildren(log.firstElementChild);
        }
    };
    controls();
    function bubble(text,role) {
        const el = document.createElement('p');
        el.className = role;
        el.textContent = text;
        log.append(el);
        $('main').scrollTop = $('main').scrollHeight;
        return el;
    }
    async function send() {
        if (busy || !field.value.trim()) return;
        if (!consent.checked) {
            consent.focus();
            consent.reportValidity();
            return;
        }
        const message = field.value.trim();
        field.value = '';
        busy = true;
        consent.disabled = true;
        controls();
        bubble(message,'user');
        const pending = bubble('Consultando…','pending');
        try {
            const res = await fetch('/api/olivia',{
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({message,consent:true,history:history.slice(-4)}),
                signal:AbortSignal.timeout(28000)
            });
            if (res.status === 429) {
                pending.textContent = 'Espera un minuto antes de enviar otra pregunta.';
                return;
            }
            if (!res.ok) throw Error();
            const data = await res.json();
            if (!data.answer) throw Error();
            setStatus(data.mode);
            pending.className = 'assistant';
            pending.textContent = data.answer;
            history.push({role:'user',text:message},{role:'assistant',text:data.answer});
            if (history.length > 4) history.splice(0,2);
            for (const card of data.cards) {
                if (!card.url.startsWith('https://tienda.divertibici.com.mx/producto/')) continue;
                const a = document.createElement('a');
                a.href = card.url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.textContent = card.name + ' · ' + card.price.toLocaleString('es-MX',{style:'currency',currency:'MXN'}) + ' MXN ↗';
                pending.append(a);
            }
        } catch {
            pending.textContent = 'No pude conectarme. Intenta de nuevo o consulta el catálogo.';
            setStatus('offline');
        } finally {
            busy = false;
            consent.disabled = false;
            controls();
            $('main').scrollTop = $('main').scrollHeight;
            if (!panel.hidden && !matchMedia('(pointer:coarse)').matches) field.focus({preventScroll:true});
        }
    }
    consent.required = true;
    consent.setCustomValidity('Acepta el aviso de privacidad para continuar.');
    consent.addEventListener('change', () => consent.setCustomValidity(consent.checked ? '' : 'Acepta el aviso de privacidad para continuar.'));
    $('form').onsubmit = event => { event.preventDefault(); send(); };
    root.querySelectorAll('.suggestions button').forEach(button => {
        button.onclick = () => { field.value = button.textContent; controls(); send(); };
    });
})();
