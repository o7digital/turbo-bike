// Build the homepage from the new layout and the existing store.
// Run "node build.mjs" and serve dist/ to preview locally.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const store = readFileSync('index.html', 'utf8');
const layout = readFileSync('home/index.html', 'utf8');
const sections = {
    seo: ['    <!-- Google tag', '    <link href="https://fonts.googleapis.com'],
    styles: ['        .filter-group {', '            .container {'],
    featured: ['            <div class="static-products"', '    <section class="component-section" id="motores"'],
    guide: ['    <section class="seo-section" id="guia-bicicletas-electricas"', '    <footer'],
    store: ['    <div class="overlay" id="overlay"', '                let currentHeroSlide ='],
    helpers: ['                let toastTimer =', '                function mapWooProduct('],
    dialogs: ['                function setCartOpen(', '                function scrollToSection('],
    checkout: ['                function addToCart(']
};

const html = layout.replace(/<!-- include:(\w+) -->\r?\n/g, (_, key) => {
    const [from, to] = sections[key];
    const start = store.indexOf(from);
    const end = to ? store.indexOf(to, start) : store.length;
    if (start < 0 || end <= start) throw new Error('Missing store section: ' + key);
    const part = store.slice(start, end);
    return key === 'styles' ? part.replaceAll("'Exo 2'", "'Inter'") : part;
});

mkdirSync('dist', { recursive: true });
for (const path of [
    'about', 'assets', 'productos', 'robots.txt', 'sitemap.xml', 'og-image.jpg',
    'bicicletas-electricas', 'bicicletas-electricas-montana', 'bicicletas-electricas-urbanas',
    'baterias-bicicletas-electricas', 'motores-bicicletas-electricas'
]) {
    cpSync(path, 'dist/' + path, { recursive: true });
}
writeFileSync('dist/index.html', html);
