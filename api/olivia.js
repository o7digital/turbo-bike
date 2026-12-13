const { answer, config } = require('../lib/olivia.cjs');
const limits = new Map();

module.exports = async (req,res) => {
    res.setHeader('Cache-Control','private, no-store');
    const send = (code,data) => {
        res.statusCode = code;
        res.setHeader('Content-Type','application/json; charset=utf-8');
        res.end(JSON.stringify(data));
    };
    if (process.env.VERCEL_ENV === 'production') return send(404,{});
    if (req.method === 'GET') return send(200,{configured:Boolean(config())});
    if (req.method !== 'POST') return send(405,{});
    if (req.headers.origin !== 'https://' + req.headers.host ||
        !/^application\/json\b/i.test(req.headers['content-type'] || '')) return send(403,{});
    const {message, history, consent} = req.body || {};
    if (consent !== true || typeof message !== 'string' || !message.trim() || message.length>800)
        return send(400,{});
    const ip = req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress;
    const now = Date.now();
    for (const [key,entry] of limits) if (entry.until < now) limits.delete(key);
    if (!limits.has(ip)) limits.set(ip,{count:0, until:now+60000});
    if (++limits.get(ip).count > 12) return send(429,{});
    const previous = Array.isArray(history) ? history.slice(-4).filter(turn =>
        ['user','assistant'].includes(turn?.role) && typeof turn.text === 'string'
    ).map(turn => ({role:turn.role,text:turn.text.slice(0,500)})) : [];
    try { return send(200,await answer(message.trim(),previous)); }
    catch { return send(503,{}); }
};
