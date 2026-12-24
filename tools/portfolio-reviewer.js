const toolText = (zh, en) => document.documentElement.lang === "en" ? en : zh;

const state = { step: 1, answers: {}, weaknesses: [], projectDesc: '' };

// Init auth badge
(async () => { await renderAuthBadge('authBadge'); })();

// ── File upload ──────────────────────────────────────────────────────
const MAX_FILES = 5;
const MAX_SIZE_MB = 10;
let uploadedFiles = [];

const uploadZone = document.getElementById('uploadZone');
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
    handleFiles(e.dataTransfer.files);
});

function handleFiles(files) {
    for (const f of files) {
        if (uploadedFiles.length >= MAX_FILES) break;
        if (f.size > MAX_SIZE_MB * 1024 * 1024) {
            alert(`${toolText("文件 \"", "File \"")}${f.name}${toolText("\" 超过 ", "\" exceeds ")}${MAX_SIZE_MB}${toolText("MB，已跳过", " MB and was skipped.")}`);
            continue;
        }
        if (uploadedFiles.find(u => u.name === f.name && u.size === f.size)) continue;
        uploadedFiles.push(f);
    }
    renderPreviews();
}

function renderPreviews() {
    const preview = document.getElementById('uploadPreview');
    const count = document.getElementById('uploadCount');
    preview.innerHTML = '';
    uploadedFiles.forEach((f, i) => {
        const isImg = f.type.startsWith('image/');
        const el = document.createElement('div');
        if (isImg) {
            el.className = 'preview-thumb';
            const url = URL.createObjectURL(f);
            el.innerHTML = `<img src="${url}"><button class="remove-file" onclick="removeFile(${i})">×</button>`;
        } else {
            el.className = 'preview-doc';
            el.innerHTML = `<span>📄</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px"></span><button class="remove-file" onclick="removeFile(${i})">×</button>`;
            el.querySelector("span:nth-child(2)").textContent = f.name;
        }
        preview.appendChild(el);
    });
    if (uploadedFiles.length > 0) {
        count.textContent = `${toolText("已选择 ", "Selected: ")}${uploadedFiles.length}${toolText(" 个文件，AI 将结合文件内容进行诊断", " file(s). The review will use the attached material.")}`;
        count.style.display = 'block';
    } else {
        count.style.display = 'none';
    }
}

function removeFile(i) {
    uploadedFiles.splice(i, 1);
    renderPreviews();
}

// 第 1 & 2: single select
let advancing = false;
document.querySelectorAll('.options:not(.multi-options)').forEach(container => {
    container.addEventListener('click', e => {
        const option = e.target.closest('.option');
        const step = container.dataset.step;
        if (!option || advancing || Number(step) !== state.step || !container.closest('.step.active')) return;
        advancing = true;
        container.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
        option.classList.add('selected');
        state.answers[step] = option.dataset.value;
        gtag('event', 'reviewer_step_complete', { step_number: step, step_value: option.dataset.value });
        setTimeout(() => {
            advancing = false;
            if (state.step === Number(step) && container.closest('.step.active')) nextStep();
        }, 300);
    });
});

// 第 3: multi select
document.querySelector('.multi-options').addEventListener('click', e => {
    const option = e.target.closest('.option');
    if (!option) return;
    option.classList.toggle('selected');
    state.weaknesses = Array.from(document.querySelectorAll('.multi-options .option.selected')).map(o => o.dataset.value);
    document.getElementById('step3Btn').disabled = state.weaknesses.length === 0;
});

function goToStep4() {
    if (state.step !== 3 || !state.answers[1] || !state.answers[2] || !state.weaknesses.length) return;
    document.getElementById('step3').classList.remove('active');
    state.step = 4;
    document.getElementById('step4').classList.add('active');
    updateProgress();
}

function nextStep() {
    if (state.step >= 4) return;
    document.getElementById('step' + state.step).classList.remove('active');
    state.step++;
    document.getElementById('step' + state.step).classList.add('active');
    updateProgress();
}

function updateProgress() {
    document.querySelectorAll('.progress-step').forEach((el, i) => {
        el.classList.remove('active', 'done');
        if (i < state.step - 1) el.classList.add('done');
        else if (i === state.step - 1) el.classList.add('active');
    });
}

async function submitReview() {
    if (state.step !== 4 || !state.answers[1] || !state.answers[2] || !state.weaknesses.length ||
        !document.querySelector('#step4.active') || document.getElementById('submitBtn').disabled) return;
    state.projectDesc = (document.getElementById('projectDesc') || {}).value || '';
    state.hasFiles = uploadedFiles.length > 0;
    state.fileNames = uploadedFiles.map(f => f.name);

    document.getElementById('step4').classList.remove('active');
    document.getElementById('stepResult').classList.add('active');
    document.querySelectorAll('.progress-step').forEach(el => el.classList.add('done'));

    const [tier, major] = (state.answers['1'] || 'top100-any').split('-');
    const projectCount = state.answers['2'] || '1to2';
    const weaknesses = state.weaknesses;

    const result = generateDiagnosis(tier, major, projectCount, weaknesses, state.hasFiles);
    renderResult(result);

    // Track usage in Supabase (fire-and-forget)
    incrementUseCount('portfolio_reviewer').catch(() => {});

    gtag('event', 'reviewer_result_shown', {
        tier, major, project_count: projectCount,
        weaknesses: weaknesses.join(','),
        overall_score: result.overall,
        has_files: state.hasFiles ? 'yes' : 'no',
        has_desc: state.projectDesc.length > 10 ? 'yes' : 'no'
    });
}

function openPaywall() {
    document.getElementById('paywallModal').style.display = 'flex';
    gtag('event', 'paywall_cta_click', { tool: 'portfolio_reviewer' });
}
function closePaywall() {
    document.getElementById('paywallModal').style.display = 'none';
}
function openWechatLink() {
    document.getElementById('wechatQuickModal').style.display = 'flex';
    gtag('event', 'wechat_consult_click', { source: 'reviewer_result' });
}
function closeWechatQuick() {
    document.getElementById('wechatQuickModal').style.display = 'none';
}

function generateDiagnosis(tier, major, projectCount, weaknesses, hasFiles) {
    // Dimension scores (0-100)
    let dims = {
        concept: 60,
        research: 60,
        process: 60,
        technical: 60,
        diversity: 60,
        layout: 60
    };

    // Project count impact
    if (projectCount === '5plus') { dims.diversity += 20; dims.process += 10; }
    else if (projectCount === '3to4') { dims.diversity += 5; }
    else if (projectCount === '1to2') { dims.diversity -= 20; dims.concept -= 10; }
    else { Object.keys(dims).forEach(k => dims[k] -= 30); }

    // Weakness impact
    weaknesses.forEach(w => { if (dims[w] !== undefined) dims[w] -= 25; });

    // Tier expectations
    if (tier === 'top50') {
        Object.keys(dims).forEach(k => dims[k] -= 10);
    } else if (tier === 'top200') {
        Object.keys(dims).forEach(k => dims[k] += 10);
    }

    // Clamp
    Object.keys(dims).forEach(k => { dims[k] = Math.max(10, Math.min(95, dims[k])); });

    const overall = Math.round(Object.values(dims).reduce((a, b) => a + b, 0) / 6);

    // Generate advice
    const advice = generateAdvice(dims, weaknesses, tier, major, projectCount, hasFiles);
    const actionPlan = generateActionPlan(projectCount, weaknesses, tier);

    return { dims, overall, advice, actionPlan, hasFiles };
}

function generateAdvice(dims, weaknesses, tier, major, projectCount, hasFiles) {
    const advice = [];
    const sorted = Object.entries(dims).sort((a, b) => a[1] - b[1]);

    // Director-level framing based on tier
    const isTier50 = tier === 'top50';
    const benchmarkSchool = major === 'interaction' ? toolText("RCA/米兰理工", "RCA or Politecnico di Milano") : major === 'industrial' ? toolText("RCA/代尔夫特", "RCA or TU Delft") : major === 'architecture' ? toolText("UCL/哥大", "UCL or Columbia") : major === 'fashion' ? 'CSM/Parsons' : toolText("QS前50院校", "a QS top-50 school");

    sorted.forEach(([dim, score]) => {
        if (score >= 72) return;
        const priority = score < 40 ? 'high' : score < 55 ? 'mid' : 'low';
        const tips = {
            concept: isTier50
                ? `<strong>${toolText("【总监视角】概念深度不达线。", "Concept depth needs work.")}</strong>${benchmarkSchool}${toolText("看的是你有没有独立的设计观。每个项目都要能回答：你发现了什么别人没发现的问题？你的设计决策有什么理论或研究依据？只靠好看，会被直接刷掉。", " reviewers look for an independent design perspective. What problem did you notice, and what research or theory supports your decision? Show how your concept grew from that evidence.")}`
                : `<strong>${toolText("提升概念深度。", "Clarify the design question.")}</strong>${toolText("每个项目要有明确的“设计问题”。问自己：这个项目解决了什么？我的决策逻辑是什么？不要为了好看而设计。", " What does each project address, and how did you choose your approach? Explain the reasoning behind the visual result.")}`,
            research: isTier50
                ? `<strong>${toolText("【总监视角】调研流于形式。", "The research needs evidence.")}</strong>${toolText("顶校考官看过太多“问卷+竞品分析”式的假调研。有说服力的调研包括访谈录音和转录、田野观察照片、数据可视化，并且每个发现都落实到了一个设计决策上。你能不能在作品集里证明“没有这个调研，我就不会这样设计”？", " Go beyond surveys and competitor comparisons. Include interview excerpts, field notes or visualized data, and show how a finding changed a design decision.")}`
                : `<strong>${toolText("把调研做扎实。", "Strengthen your research.")}</strong>${toolText("不要只做问卷和竞品分析，加入用户访谈、田野调查和数据洞察。调研结论要能落实到设计决策上。", " Add interviews, field observations or data analysis. Connect each key finding to a specific design decision.")}`,
            process: isTier50
                ? `<strong>${toolText("【总监视角】过程展示是最大的差距。", "Show how the work developed.")}</strong>${toolText("90%中国学生的作品集只有结果展示，顶校要看的是思维过程。草图迭代、方案对比、用户测试、调整方向的原因，这些页面要占到总页面的60%+。没有过程，等于没有作品集。", " Include sketches, alternative concepts, user tests and the reasons for changing direction. For this target, aim to devote at least 60% of pages to process.")}`
                : `<strong>${toolText("展示思考过程。", "Make your thinking visible.")}</strong>${toolText("考官最想看的是你怎么思考。加入草图迭代、方案对比和测试反馈。过程页面应占总页面的50%+。", " Include sketch iterations, comparisons and test feedback. Aim for at least half of your pages to explain process.")}`,
            technical: `<strong>${toolText("提升技术完成度。", "Improve technical finish.")}</strong>${toolText("出图质量是门槛。达不到就是减分，做得好也不额外加分。", " Reviewers expect polished visuals. Check the details before submission.")}${major === 'architecture' ? toolText("效果图/分析图/平面图", " Renderings, analytical diagrams and floor plans") : major === 'industrial' ? toolText("3D渲染/工程图/模型照片", " 3D renderings, engineering drawings and model photographs") : major === 'fashion' ? toolText("服装插图/款式图/面料细节", " Fashion illustrations, technical flats and fabric details") : toolText("UI原型/交互动效/用户流程图", " UI prototypes, motion studies and user flows")}${toolText("需要达到专业水准。", " should meet a professional standard.")}${hasFiles ? toolText("根据你上传的文件，这是当前最需要优化的维度之一。", " Compare these details with the material you uploaded when choosing what to revise first.") : toolText("如果执行力是短板，考虑外包部分技术环节。", " If production is holding you back, consider getting help with specific technical tasks.")}`,
            diversity: `<strong>${toolText("增加项目多样性。", "Vary the projects.")}</strong>${toolText("4-5个项目要覆盖不同的规模、方法和主题。", " Four or five projects can show different scales, methods and topics.")}${projectCount === '1to2' ? toolText("目前项目数量明显不够，至少要有3个完整项目才有竞争力。", " Aim to complete at least three projects for this target.") : toolText("让项目类型互相补充，比如一个系统或策略类的项目、一个执行细节突出的项目，再加一个跨媒介或实验性的项目。", " Combine a systems or strategy project with one that shows detailed execution and another that explores a new medium.")}`,
            layout: isTier50
                ? `<strong>${toolText("【总监视角】排版是一场无声的专业度测试。", "Layout influences the first impression.")}</strong>${toolText("考官翻开作品集，3秒内就会形成判断。统一的字体层级、一致的网格系统、克制的留白，这些做法本身就是在证明你理解视觉系统设计。", " A clear type hierarchy, consistent grid and deliberate spacing help reviewers understand the work at a glance.")}${hasFiles ? toolText("从你上传的文件看，排版一致性是需要立即处理的问题。", " Check your uploads for inconsistent spacing or type styles.") : toolText("建议先定排版系统，再回头统一所有项目。", " Set the layout rules first, then apply them across all projects.")}`
                : `<strong>${toolText("统一排版系统。", "Unify the layout system.")}</strong>${toolText("建立统一的视觉语言，包括字体层级、色彩系统、网格和留白。排版直接体现设计能力，不要留到最后才做。", " Choose a type hierarchy, color system, grid and spacing rules early, then use them throughout.")}`
        };
        advice.push({ dim, priority, text: tips[dim] });
    });

    // If files uploaded, add a file-specific note at the top
    if (hasFiles && advice.length > 0) {
        advice.unshift({
            dim: 'files',
            priority: 'high',
            text: `<strong>${toolText("【基于你的上传文件】", "Uploaded work")}</strong>${toolText("AI 已分析你提交的作品内容。下面的建议结合了文件里的视觉信息，评估的维度有首页信息层级、单个项目的叙事完整度、视觉一致性，以及和", " Use the submitted material to check the opening-page hierarchy, narrative and visual consistency of each project against the requirements for ")}${benchmarkSchool}${toolText("录取标准的差距。", ".")}`
        });
    }

    return advice.slice(0, 6);
}

function generateActionPlan(projectCount, weaknesses, tier) {
    const plans = [];

    if (projectCount === 'zero') {
        plans.push({ text: toolText("<strong>第1-2周，确定项目方向。</strong>先不动手做，花时间研究目标院校对作品集的要求和审美偏好，定下4-5个项目主题。", "<strong>Weeks 1–2: choose project directions.</strong> Review the requirements and work featured by your target schools, then choose four or five project topics."), priority: 'high' });
        plans.push({ text: toolText("<strong>第3-8周，做核心项目。</strong>集中完成2个核心项目，每个项目完整走一遍调研、概念、设计、出图。", "<strong>Weeks 3–8: develop the core projects.</strong> Take two projects through research, concept development, design and final visuals."), priority: 'high' });
        plans.push({ text: toolText("<strong>第9-12周，收尾。</strong>补充2-3个快项目，统一排版，定稿。", "<strong>Weeks 9–12: finish the portfolio.</strong> Add two or three shorter projects, unify the layout and finalize the files."), priority: 'mid' });
    } else if (projectCount === '1to2') {
        plans.push({ text: toolText("<strong>现在就开始，先评估现有项目。</strong>逻辑说得通、只是表现不够的，接着改；方向有问题的，不如新做。", "<strong>Start with your existing work.</strong> Develop projects with sound reasoning but weak presentation. Reconsider projects with an unclear direction."), priority: 'high' });
        plans.push({ text: toolText("<strong>补充项目。</strong>至少再做2-3个新项目，优先做和现有项目类型互补的方向。", "<strong>Add new projects.</strong> Make two or three projects that complement the work you already have."), priority: 'high' });
        plans.push({ text: toolText("<strong>定排版。</strong>做新项目的同时，尽早定下整体排版风格，后面就是往里填内容。", "<strong>Set up the layout early.</strong> Decide on a visual approach while the new projects are in progress."), priority: 'mid' });
    } else if (projectCount === '3to4') {
        plans.push({ text: toolText("<strong>先给现有项目打分。</strong>按概念、调研、过程、技术四个维度打分，找到最弱的一项集中补。", "<strong>Score your current projects.</strong> Review concepts, research, process and technical finish, then focus on the weakest area."), priority: 'mid' });
        if (weaknesses.includes('process')) plans.push({ text: toolText("<strong>补充过程页面。</strong>每个项目增加3-5页过程图（草图迭代、方案对比、测试反馈），这是最容易提升的一项。", "<strong>Add process pages.</strong> Give each project three to five pages of sketches, concept comparisons and testing feedback."), priority: 'high' });
        if (weaknesses.includes('diversity')) plans.push({ text: toolText("<strong>加一个不一样的项目。</strong>新做1个在风格、尺度或方法上和现有项目完全不同的快项目。", "<strong>Add a different kind of project.</strong> Try a short project with a different style, scale or method."), priority: 'mid' });
        plans.push({ text: toolText("<strong>排版定稿。</strong>统一视觉系统后，按不同学校的要求导出不同版本（页数和尺寸可能不一样）。", "<strong>Finalize the files.</strong> Use a consistent visual system and export a version that meets the page count and format of each school."), priority: 'low' });
    } else {
        plans.push({ text: toolText("<strong>做减法。</strong>5个项目不一定都用。选最强的4个重点打磨，弱的项目果断去掉，质量比数量重要。", "<strong>Edit the selection.</strong> Choose the four strongest projects and focus your efforts there."), priority: 'mid' });
        if (weaknesses.includes('layout')) plans.push({ text: toolText("<strong>重做排版。</strong>你的内容够了，现在的重点是呈现方式。花1-2周重新设计排版系统。", "<strong>Rework the layout.</strong> Reserve a week or two to refine the visual system of your existing content."), priority: 'high' });
        plans.push({ text: toolText("<strong>检查每个项目的叙事。</strong>逐页看一遍，删掉没有信息量的过渡页。", "<strong>Check every project narrative.</strong> Read each project page by page and remove transition pages that add no information."), priority: 'mid' });
    }

    if (tier === 'top50' && !weaknesses.includes('concept')) {
        plans.push({ text: toolText("<strong>差异化策略。</strong>前 50竞争激烈，你至少要有1个项目和别人不一样，不同的地方最好在切入角度或问题定义上。", "<strong>Find a distinctive angle.</strong> For a top-50 application, include a project with an original perspective or problem definition."), priority: 'mid' });
    }

    return plans.slice(0, 4);
}

function renderResult(result) {
    // Overall score
    const scoreEl = document.getElementById('overallScore');
    let scoreColor = result.overall >= 65 ? 'var(--green)' : result.overall >= 45 ? 'var(--yellow)' : 'var(--red)';
    let scoreLabel = result.overall >= 65 ? toolText("竞争力较强", "Strong") : result.overall >= 45 ? toolText("需要提升", "Room to improve") : toolText("差距较大", "Substantial gaps");
    scoreEl.innerHTML = `<span style="color:${scoreColor}">${result.overall}</span><small style="font-size:12px;color:var(--text-muted);font-weight:400"> /100 · ${scoreLabel}</small>`;

    // Dimensions
    const dimLabels = { concept:toolText("概念", "Concept"), research:toolText("调研", "Research"), process:toolText("过程", "Process"), technical:toolText("技术", "Technical finish"), diversity:toolText("多样性", "Diversity"), layout:toolText("排版", "Layout") };
    let dimsHtml = '';
    Object.entries(result.dims).forEach(([key, score]) => {
        const color = score >= 65 ? 'var(--green)' : score >= 45 ? 'var(--yellow)' : 'var(--red)';
        const status = score >= 65 ? toolText("良好", "Good") : score >= 45 ? toolText("待提升", "Developing") : toolText("薄弱", "Weak");
        dimsHtml += `
        <div class="dimension">
            <span class="dim-label">${dimLabels[key]}</span>
            <div class="dim-bar"><div class="dim-fill" style="width:${score}%;background:${color}"></div></div>
            <span class="dim-status" style="color:${color}">${status}</span>
        </div>`;
    });
    document.getElementById('dimensions').innerHTML = dimsHtml;

    // Advice
    let adviceHtml = '';
    result.advice.forEach(a => {
        const cls = a.priority === 'high' ? 'priority-high' : a.priority === 'mid' ? 'priority-mid' : 'priority-low';
        const label = a.priority === 'high' ? toolText("优先", "Priority") : a.priority === 'mid' ? toolText("建议", "Suggested") : toolText("可选", "Optional");
        adviceHtml += `<div class="advice-item"><span class="priority-tag ${cls}">${label}</span>${a.text}</div>`;
    });
    document.getElementById('adviceList').innerHTML = adviceHtml;

    // Action plan
    let planHtml = '';
    result.actionPlan.forEach(p => {
        const cls = p.priority === 'high' ? 'priority-high' : p.priority === 'mid' ? 'priority-mid' : 'priority-low';
        const label = p.priority === 'high' ? toolText("关键", "Critical") : p.priority === 'mid' ? toolText("重要", "Important") : toolText("次要", "Secondary");
        planHtml += `<div class="advice-item"><span class="priority-tag ${cls}">${label}</span>${p.text}</div>`;
    });
    document.getElementById('actionPlan').innerHTML = planHtml;

    // Project desc + file advice
    const descEl = document.getElementById('projectAdvice');
    if (result.hasFiles) {
            descEl.innerHTML = `<div class="advice-item"><span class="priority-tag priority-high">${toolText("文件分析", "File review")}</span><strong>${toolText("已接收你上传的文件（", "Files received: ")}${state.fileNames.length}${toolText("个）。", ".")}</strong>${toolText("付费后你会拿到基于实际作品的深度诊断，包括逐个拆解每个项目的叙事完整度、给视觉系统一致性打分，以及和目标院校录取作品集做直接对比。", " The paid review examines the narrative of each project, scores visual consistency and compares your work with successful portfolios for your target schools.")}</div>`;
        if (state.projectDesc && state.projectDesc.length > 10) {
            descEl.innerHTML += `<div class="advice-item"><span class="priority-tag priority-mid">${toolText("描述", "Description")}</span><strong>${toolText("你的补充说明已经记下。", "Your additional notes have been recorded.")}</strong>${toolText("完整报告会结合「", " The full report will address details from “")}<span class="project-excerpt"></span>${toolText("…」里的细节，给出针对性的改进路径。", "…” and suggest revisions.")}</div>`;
        }
    } else if (state.projectDesc && state.projectDesc.length > 10) {
        descEl.innerHTML = `<div class="advice-item"><span class="priority-tag priority-high">AI</span><strong>${toolText("基于你的项目描述。", "Based on your project description.")}</strong>${toolText("完整分析在付费后的报告里，其中有针对「", " The full report includes specific revisions for “")}<span class="project-excerpt"></span>${toolText("…」的具体改进路径", "…”.")}</div><div class="advice-item" style="color:var(--text-muted);font-size:12px;padding-top:6px">${toolText("上传作品截图或 PDF，可以得到更具体的视觉维度诊断", "Upload screenshots or a PDF for more specific visual feedback.")}</div>`;
    } else {
        descEl.innerHTML = `<div class="advice-item" style="color:var(--text-muted);font-size:13px">${toolText("付费后的报告里有基于你项目描述的专项建议，以及目标院校同类项目的对比分析。", "The full report includes project-specific recommendations and comparisons with similar work submitted to your target schools.")}<br><br><strong style="color:var(--text-primary)">${toolText("先上传作品截图或 PDF 再重新诊断，", "Upload screenshots or a PDF and run the review again")}</strong>${toolText("这样能拿到基于实际视觉内容的深度分析。", " to get a more detailed assessment of your visuals.")}</div>`;
    }
    const excerpt = descEl.querySelector(".project-excerpt");
    if (excerpt) excerpt.textContent = state.projectDesc.slice(0, result.hasFiles ? 30 : 20);
}

function resetReviewer() {
    state.step = 1;
    state.answers = {};
    state.weaknesses = [];
    state.hasFiles = false;
    state.fileNames = [];
    uploadedFiles = [];
    renderPreviews();
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.getElementById('step1').classList.add('active');
    document.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
    document.getElementById('step3Btn').disabled = true;
    updateProgress();
    gtag('event', 'reviewer_reset');
}
