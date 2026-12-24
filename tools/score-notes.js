// Explicitly opt in. Only send derived metrics. Never forward a URL, file, name or free text.
(() => {
    let current;
    window.setScoreNotes = (kind, metrics) => {
        const root = document.getElementById('scoreNotes');
        const button = root.querySelector('button');
        const output = root.querySelector('[role=status]');
        const en = document.documentElement.lang === 'en';
        current?.abort();
        current = null;
        button.disabled=false;
        output.textContent='';
        button.onclick = async () => {
            if (button.disabled) return;
            const controller = new AbortController();
            current = controller;
            button.disabled=true;
            const timer=setTimeout(()=>controller.abort(),25000);
            output.textContent=en?'Preparing suggestions…':'正在整理建议…';
            try {
                const instruction = en
                    ? 'Suggest two concrete next steps in English in 65 words. Use only these metrics. You have not seen the files or site. Do not infer admissions or conversion outcomes. Plain text.'
                    : '只按这些检测指标给两条具体改进建议，共120字以内，使用纯文本。你没有看过原文件或页面，不推断录取或转化结果。';
                const resp = await fetch('/api/chat',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
                    body:JSON.stringify({model:'glm-4.7-flash',messages:[{role:'system',content:instruction},{role:'user',content:kind+' '+JSON.stringify(metrics)}]})});
                if (!resp.ok || !resp.body) throw new Error('offline');
                const reader=resp.body.getReader();
                const decoder=new TextDecoder();
                let buffer='',answer='';
                while(true) {
                    const {done,value}=await reader.read();
                    buffer+=decoder.decode(value,{stream:!done});
                    const lines=buffer.split(/\r?\n/);
                    buffer=done?'':lines.pop();
                    for(const line of lines) {
                        if(!line.startsWith('data:')) continue;
                        const chunk=line.slice(5).trim();
                        if(!chunk || chunk==='[DONE]') continue;
                        const part=JSON.parse(chunk).choices?.[0]?.delta?.content;
                        if(typeof part==='string') answer+=part;
                    }
                    if (done) break;
                }
                if (!answer.trim()) throw new Error('empty');
                if(current===controller) output.textContent=answer.trim();
            } catch {
                if(current===controller) {
                    output.textContent=en?'AI suggestions are unavailable. Your checks are still shown above.':'AI 建议暂时不可用，以上检测结果仍可查看。';
                    button.disabled=false;
                }
            } finally {clearTimeout(timer);}
        };
    };
})();
