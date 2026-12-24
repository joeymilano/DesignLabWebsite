// Explicitly opt in. Only send derived metrics. Never forward a URL, file, name or free text.
(() => {
    // The same metrics can support specific next steps even when the AI service is offline.
    function localNotes(m, en) {
        const ideas = [];
        const add = (when, zh, english) => { if (when) ideas.push(en ? english : zh); };
        if ('headings' in m) {
            add(!m.viewport, '先让网页宽度适配设备，再用窄屏检查导航和首个按钮。', 'Set the viewport to device width, then check navigation and the first button on a narrow screen.');
            add(m.headings!==1 || !m.headingLength, '在主标题里写出给谁提供什么服务，检查 HTML 中只保留一个清晰的 H1。', 'Use a single descriptive H1 that names your audience and offer.');
            add(!m.contact && !m.form, '让服务说明直接连到可用的表单或联系方式，实际走一次提交过程。', 'Link the offer to a working contact route and test the submission.');
            add(!m.earlyAction, '开头没有识别到明确的行动入口。尝试把下一步放到主标题下面。', 'No early action was detected. Try placing the next step just below the headline.');
            add(m.actions>6, '检测到 '+m.actions+' 个行动入口。检查手机菜单和正文，合并指向相同目标的重复按钮。', 'We found '+m.actions+' action controls. Review duplicate buttons in navigation and body copy.');
            add(!m.proof, '检查用户最关心的一条承诺附近，能否看到有日期、有出处的案例。', 'Check whether your main promise has a dated, verifiable example beside it.');
            add(!m.policy, '如需收集联系方式，在提交按钮附近解释信息用途，并链接隐私说明。', 'If you collect contact details, explain their use and link to your privacy notice beside the form.');
            add(m.fields>3, '检查每个输入框，首次沟通只保留回复访客必需的信息。', 'Review each form field and keep only what you need for a first reply.');
            add(true, '从手机打开页面，记录从看到标题到完成主要操作需要点几次。', 'Count the taps needed to complete the main action on a phone.');
            add(true, '分别统计点击和成功提交，检查访客最常在哪一步离开。', 'Track action clicks and successful submissions separately to find where people leave.');
        } else {
            add(m.small>0, '将小图换成从源文件导出的高分辨率图片。放大到 100% 后检查尺寸标注能否读清。', 'Re-export small images from the source. Check dimensions and captions at 100% zoom.');
            add(m.low>0, '把明暗跨度较小的页面转成灰度预览，确认小字和图纸线条仍能与背景分开。', 'Preview low-contrast pages in grayscale and check that small type and linework remain distinct.');
            const steps = {
                research:['选一条访谈或观察记录，把原话、发现和由此改动的设计放在一起。','Pair an observation or interview excerpt with the design decision it changed.'],
                process:['把第一版和最后一版并排，标出哪一次测试促成了修改。','Place the first and last prototypes side by side and mark the test that prompted the revision.'],
                concept:['用一句话说明谁遇到了什么问题，再用一张图说明设计如何回应。','Name the user and problem in one sentence, then show the response in one image.'],
                technical:['导出一页 PDF，放大检查图纸线宽、文字和模型边缘。','Export one PDF page and inspect labels, line weights and model edges at full size.'],
                layout:['把三页缩到同一尺寸，对齐标题、图注和页边距。','View three pages at the same scale and align headings, captions and margins.'],
                diversity:['列出每个项目的研究方法和产出，找出重复最多的一组。','List each project’s methods and outputs and identify the most repetitive pair.']
            };
            for (const key of Object.keys(steps).sort((a,b)=>m[a]-m[b])) add(true,...steps[key]);
        }
        return (en ? 'AI unavailable · suggestions from the checklist' : 'AI 暂不可用 · 以下建议来自检测规则')+
            '\n'+ideas.slice(0,2).map((idea,i)=>(i+1)+'. '+idea).join('\n');
    }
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
            const timer=setTimeout(()=>controller.abort(),14000);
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
                    output.textContent=localNotes(metrics,en);
                    button.disabled=false;
                }
            } finally {clearTimeout(timer);}
        };
    };
})();
