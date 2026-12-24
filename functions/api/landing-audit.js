// Public HTML only. Never forward request headers, cookies or page content.
// Read a small bounded response in a Worker and return aggregate checks.
const hits = new Map();
const MAX_BYTES = 1500000;
const owned = new Set(['1-design-lab.com','www.1-design-lab.com']);
const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

function publicPage(input) {
    const url = new URL(input);
    const host = url.hostname;
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ||
        /(^|\.)(local|localhost|lan|arpa|test|invalid|internal|onion|home|private|example|localdomain)$/.test(host) ||
        /(^|\.)(nip\.io|sslip\.io|localtest\.me)$/.test(host) ||
        /(?:token|password|secret|signature|api[_-]?key|session|auth|code)=/i.test(url.search) ||
        /^\/(?:api|cdn-cgi|scripts|functions)(?:\/|$)/i.test(url.pathname) && owned.has(host)) {
        throw new Error('public url required');
    }
    url.hash='';
    return url;
}

async function measure(response) {
    if (!response.ok || !response.body || !/^text\/html\b/i.test(response.headers.get('content-type')||'') ||
        Number(response.headers.get('content-length'))>MAX_BYTES) throw new Error('html required');
    const reader=response.body.getReader();
    const bytes=[];
    let size=0;
    try {
        while(true) {
            const {value,done}=await reader.read();
            if (done) break;
            size+=value.byteLength;
            if(size>MAX_BYTES) throw new Error('too large');
            bytes.push(value);
        }
    } finally { await reader.cancel().catch(()=>{}); }

    const m={headings:0,headingLength:0,title:false,description:false,viewport:false,lang:false,
        actions:0,earlyAction:false,contact:false,form:false,fields:0,images:0,alt:0,responsive:0,
        proof:false,policy:false,pricing:false,sections:0};
    let heading='', copy='',title='',skip=0,inHeading=0,inTitle=0,control=null;
    const isAction=/咨询|询价|预约|註冊|注册|订阅|联系|获取|体验|开始|下載|下载|购买|試用|试用|下单|報價|聯絡|聊聊|\b(try|book|buy|start|register|download|subscribe|apply|contact|request|join|sign up|get started|order|ask|schedule)\b/i;
    const rewriter=new HTMLRewriter().on('*',{element(e) {
        const tag=e.tagName;
        const attr=k=>e.getAttribute(k)||'';
        if (['script','style','noscript','template','svg','dialog'].includes(tag)) {
            skip++;
            e.onEndTag(()=>skip--);
            return;
        }
        if (skip) return;
        if(tag==='html') m.lang=!!attr('lang');
        if(tag==='meta'){
            const key=attr('name').toLowerCase(), content=attr('content').trim();
            if(key==='description' && content.length>0) m.description=true;
            if(key==='viewport' && /width\s*=\s*device-width/i.test(content)) m.viewport=true;
        }
        if(tag==='title') {inTitle++;e.onEndTag(()=>inTitle--);}
        if(tag==='h1') {
            m.headings++;
            if(m.headings===1){inHeading++;e.onEndTag(()=>inHeading--);}
        }
        if(tag==='h2')m.sections++;
        if(tag==='form')m.form=true;
        if(['input','textarea','select'].includes(tag) && !['hidden','submit','button'].includes(attr('type')))m.fields++;
        if(tag==='img'){
            m.images++;
            if(e.hasAttribute('alt'))m.alt++;
            if(attr('srcset') || attr('sizes'))m.responsive++;
        }
        if(tag==='a' || tag==='button'){
            const href=attr('href');
            const record={label:attr('aria-label'),early:copy.length<650};
            control=record;
            const consult=e.hasAttribute('data-consult');
            if(consult || /^(mailto:|tel:)|\b(contact|book|support|consult|demo)\b/i.test(href))m.contact=true;
            if(/privacy|terms|refund/i.test(href))m.policy=true;
            e.onEndTag(()=>{
                if(consult || isAction.test(record.label)){
                    m.actions++;
                    if(record.early)m.earlyAction=true;
                }
                control=null;
            });
        }
    }}).onDocument({text(part) {
        if(skip)return;
        if(inTitle){ title+=part.text.slice(0,160);return; }
        if(inHeading && heading.length<350)heading+=part.text.slice(0,350);
        if(control && control.label.length<300)control.label+=part.text.slice(0,300);
        if(copy.length<90000)copy+=part.text.replace(/\s+/g,' ')+(part.lastInTextNode?' ':'');
    }});
    await rewriter.transform(new Response(new Blob(bytes),{headers:{'Content-Type':'text/html;charset=UTF-8'}})).arrayBuffer();
    copy=copy.replace(/\s+/g,' ').trim();
    if(copy.length<40 || /just a moment|attention required|captcha|access denied/i.test(title)) throw new Error('no page content');
    m.title=!!title.trim();
    m.headingLength=heading.trim().replace(/\s+/g,' ').length;
    m.proof=/客户|评价|案例|学员|合作伙伴|客户反馈|testimonial|case stud|trusted by|our customers|our clients|reviews/i.test(copy);
    m.pricing=/价格|费用|报价|收費|收费|pricing|per month|\bfree trial\b|[¥$£€]\s*\d/i.test(copy);
    return m;
}

export async function onRequestPost({request,env}) {
    const origin=new URL(request.url);
    const local=['localhost','127.0.0.1'].includes(origin.hostname);
    if ((!owned.has(origin.hostname) && !local) || request.headers.get('Origin')!==origin.origin ||
        !request.headers.get('content-type')?.startsWith('application/json'))return reply({error:'origin'},403);
    const length=Number(request.headers.get('Content-Length'));
    if (!length || length>4096) return reply({error:'size'},400);
    const ip=request.headers.get('CF-Connecting-IP')||'local';
    const minute=Math.floor(Date.now()/60000);
    const bucket=hits.get(ip);
    if(bucket?.minute===minute && bucket.count>=12)return reply({error:'wait'},429);
    if(hits.size>4000)hits.clear();
    hits.set(ip,{minute,count:bucket?.minute===minute?bucket.count+1:1});
    let target;
    try {
        const {url}=await request.json();
        if(typeof url!=='string' || url.length>2048)throw new Error('invalid');
        target=publicPage(url);
    } catch {return reply({error:'url'},400);}
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),9000);
    try {
        for(let n=0;n<4;n++){
            const same=owned.has(target.hostname);
            if(local && !same && target.hostname!=='joeyzhao.cc') throw new Error('local preview');
            const options={method:'GET',headers:{Accept:'text/html'},redirect:'manual',signal:controller.signal};
            const res=same ? await env.ASSETS.fetch(new Request(origin.origin+target.pathname+target.search,options)) :
                await fetch(target.href,options);
            if([301,302,303,307,308].includes(res.status) && res.headers.has('location')){
                const next=publicPage(new URL(res.headers.get('location'),target).href);
                if(next.hostname.replace(/^www\./,'')!==target.hostname.replace(/^www\./,''))throw new Error('use final url');
                await res.body?.cancel();
                target=next;
                continue;
            }
            return reply({metrics:await measure(res)});
        }
    } catch {return reply({error:'unreadable'},422);}
    finally {clearTimeout(timer);}
    return reply({error:'redirect'},422);
}
