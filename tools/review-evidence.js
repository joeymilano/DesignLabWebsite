// No file contents or free text leave this module. Return numbers and local messages.
(() => {
    const t = (zh, en) => document.documentElement.lang === 'en' ? en : zh;
    const supported = /^(image\/(png|jpeg|webp)|application\/pdf)$/;
    const vendor = '/tools/vendor/pdfjs-6.5.438/';
    function sample(canvas, longEdge) {
        // Ignore near-white or near-black outliers when looking for low contrast.
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const hist = new Uint32Array(256);
        for (let i = 0; i < data.length; i += 4) {
            const l = (data[i] * 54 + data[i+1] * 183 + data[i+2] * 19) >> 8;
            hist[l]++;
        }
        function quantile(fraction) {
            let remaining = canvas.width * canvas.height * fraction;
            for (let i = 0; i < 256; i++) if ((remaining -= hist[i]) <= 0) return i;
            return 255;
        }
        const range = quantile(.98) - quantile(.02);
        return {range, small: longEdge > 0 && longEdge < 720};
    }

    function surface(w,h) {
        if (!w || !h || !Number.isFinite(w+h)) throw new Error('dimensions');
        const scale = 320/Math.max(w,h);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w*scale));
        canvas.height = Math.max(1, Math.round(h*scale));
        return canvas;
    }

    async function readFile(file) {
        if (!supported.test(file.type)) throw new Error('type');
        if (file.type !== 'application/pdf') {
            const bitmap = await createImageBitmap(file);
            try {
                const {width, height} = bitmap;
                const canvas = surface(width, height);
                const ctx = canvas.getContext('2d', {willReadFrequently: true});
                ctx.fillStyle = '#fff';
                ctx.fillRect(0,0,canvas.width,canvas.height);
                ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
                return {label: width + ' × ' + height + ' px', pages:[sample(canvas,Math.max(width,height))], text:''};
            } finally { bitmap.close(); }
        }
        const pdf = await import(vendor+'pdf.min.mjs');
        pdf.GlobalWorkerOptions.workerSrc = vendor+'pdf.worker.min.mjs';
        const job = pdf.getDocument({data:await file.arrayBuffer(), maxImageSize:24000000,
            useWasm:false, useSystemFonts:true, isEvalSupported:false, stopAtErrors:true});
        const timeout = setTimeout(() => job.destroy().catch(()=>{}), 20000);
        try {
            const doc = await job.promise;
            const pages = [];
            let text = '';
            for (let i=1; i<=Math.min(3,doc.numPages); i++) {
                const page = await doc.getPage(i);
                const {width,height} = page.getViewport({scale:1});
                const canvas = surface(width,height);
                const viewport = page.getViewport({scale:320/Math.max(width,height)});
                const ctx = canvas.getContext('2d', {willReadFrequently:true});
                await page.render({canvasContext:ctx,canvas,viewport}).promise;
                pages.push(sample(canvas,0));
                const content = await page.getTextContent();
                text += ' ' + content.items.map(item=>item.str).join(' ').slice(0,12000);
                page.cleanup();
            }
            if (!pages.length) throw new Error('empty');
            return {label:t('PDF 前 '+pages.length+' 页，共 '+doc.numPages+' 页','PDF, first '+pages.length+' of '+doc.numPages+' pages'),pages,text};
        } finally {
            clearTimeout(timeout);
            await job.destroy().catch(()=>{});
        }
    }

    window.inspectPortfolio = async (files,description) => {
        const notes = [], pages = [];
        let text = description.trim().slice(0,6000);
        for (const [idx,file] of files.entries()) {
            try {
                const result = await readFile(file);
                pages.push(...result.pages);
                text += ' '+result.text;
                notes.push((idx+1)+'. '+result.label+t('，明暗跨度 ',' · tonal range ')+result.pages.map(p=>p.range).join(', ')+' / 255');
            } catch {
                notes.push(t('文件 '+(idx+1)+' 无法读取，未计分。请尝试导出 PNG 或未加密的 PDF。',
                    'File '+(idx+1)+' could not be read and was excluded. Try a PNG or unlocked PDF.'));
            }
        }
        const low = pages.filter(p=>p.range<48).length;
        const small = pages.filter(p=>p.small).length;
        const changes = {};
        if (pages.length) {
            if (small) {
                changes.technical = -12;
                notes.push(t('检测到长边不足 720 px 的图片。检查细节放大后是否清晰，技术项 −12。',
                    'An image is under 720 px on its longest edge. Check details at full size. Technical finish −12.'));
            }
            if (low) {
                changes.layout = -8;
                notes.push(t('有页面的明暗跨度低于 48。检查浅色文字、留白和背景，排版项 −8。','A page has a tonal range below 48. Check faint text, margins and backgrounds. Layout −8.'));
            }
            if (!low && !small) notes.push(t('抽样未发现低反差或小尺寸图片。','No low-contrast pages or small images were detected in the sample.'));
        }
        const signals = [
            ['research',/访谈|訪談|观察|觀察|问卷|問卷|田野|interviews?|survey|observation|fieldwork/i,t('调研','research')],
            ['process',/迭代|原型|草图|草圖|测试|測試|改版|iteration|prototype|sketch|test(ed|ing|s)?\b/i,t('过程','process')]
        ];
        if (text.trim()) {
            const found = [];
            for (const [key,pattern,label] of signals) if(pattern.test(text)) {
                changes[key]=4;
                found.push(label);
            }
            notes.push(found.length ? t('说明或 PDF 文字提到'+found.join('和')+'，对应项各 +4。请确认有过程图或数据佐证。',
                'Notes or PDF text mention '+found.join(' and ')+'. Each gets +4 for coverage. Check that evidence is shown.')
                : t('没有识别到访谈、观察或迭代等词。可用一张过程图说明哪次发现改变了设计。','No research or iteration terms detected. Show one finding that changed the design.'));
        }
        if (!text.trim() && !pages.length) notes.push(t('本次仅根据问卷估分。','Only questionnaire answers contributed to this score.'));
        return {changes,notes,metrics:{pages:pages.length,small,low,researchMention:!!changes.research,processMention:!!changes.process}};
    };
})();
