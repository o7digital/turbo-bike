const { test } = require('node:test');
const assert = require('node:assert/strict');
const api = require('../api/olivia.js');
const { select } = require('../lib/olivia.cjs');

const products = [
    {name:'Rodada 20',group:'Bicicletas eléctricas', price:78000},
    {name:'Monk montaña',group:'Monk',price:6700},
    {name:'Chopper motor 80cc',group:'Bicicletas con motor',price:11000},
];
test('Electric bikes, Mexican budget formats and unmatched requests', () => {
    assert.deepEqual(select(products,'bicicletas eléctricas'),[products[0]]);
    assert.deepEqual(select(products,'eléctricas hasta 10 mil'),[]);
    assert.deepEqual(select(products,'Hasta $10,000'),[products[1]]);
    assert.deepEqual(select(products,'Montaña'),[products[1]]);
    assert.equal(select(products,'hola'),null);
});
function request(body,origin='https://dev.test') {
    const res = { setHeader(){},end(text){ this.data=JSON.parse(text); } };
    return api({method:'POST',headers:{origin,host:'dev.test','content-type':'application/json'},body},res).then(()=>res);
}
test('Consent, origin, size and production boundaries', async t => {
    const previous = process.env.VERCEL_ENV;
    t.after(()=>{ if(previous) process.env.VERCEL_ENV=previous; else delete process.env.VERCEL_ENV; });
    process.env.VERCEL_ENV='preview';
    assert.equal((await request({message:'hola'})).statusCode,400);
    assert.equal((await request({message:'hola',consent:true},'https://other.test')).statusCode,403);
    assert.equal((await request({message:'a'.repeat(801),consent:true})).statusCode,400);
    process.env.VERCEL_ENV='production';
    assert.equal((await request({message:'hola',consent:true})).statusCode,404);
});
test('Catalogue fallback and V3.5 tenant binding with simulated provider', async t => {
    const original = {...process.env};
    t.after(()=>{ process.env=original; });
    for (const k of Object.keys(process.env)) if (k.startsWith('OLIVIA_V35_')) delete process.env[k];
    process.env.VERCEL_ENV='preview';
    const calls = [];
    t.mock.method(global,'fetch',async (url,opts)=>{
        if(url.startsWith('https://tienda.divertibici.com.mx/')) return Response.json([{
            name:'Modelo eléctrico',categories:[{name:'Eléctricas'}],is_in_stock:true,
            prices:{price:'1200000',currency_minor_unit:2,currency_code:'MXN'},
            permalink:'https://tienda.divertibici.com.mx/producto/test/'
        }]);
        calls.push({url,opts,body:JSON.parse(opts.body)});
        if(url.endsWith('/login')) return Response.json({access_token:'mock-session'});
        if(calls.length===2) return new Response(null,{status:401});
        return Response.json({answer:'Respuesta simulada',engine:'openai'});
    });
    const body = {message:'Eléctricas',consent:true,tenant:'otro',conversation_id:'other'};
    const fallback = (await request(body)).data;
    assert.equal(fallback.mode,'catalog');
    assert.equal(fallback.cards[0].price,12000);
    Object.assign(process.env,{OLIVIA_V35_TENANT:'divertibici-dev',OLIVIA_V35_URL:'https://private.test',
        OLIVIA_V35_EMAIL:'test@example.invalid',OLIVIA_V35_PASSWORD:'test-only'});
    const result = (await request(body)).data;
    assert.equal(result.mode,'ai');
    assert.equal(calls.length,4);
    assert.equal(calls[3].url,'https://private.test/v1/chat');
    assert.equal(calls[3].opts.headers['X-Tenant-ID'],'divertibici-dev');
    assert.equal(calls[3].opts.headers.Authorization,'Bearer mock-session');
    assert.match(calls[3].body.message,/12000/);
    assert.equal(calls[3].body.conversation_id,undefined);
    assert.doesNotMatch(JSON.stringify(result),/mock-session|test-only/);
});
