const toolText = (zh, en) => document.documentElement.lang === "en" ? en : zh;

const state = { step: 1, answers: {} };
const totalSteps = 5;

let advancing = false;
document.querySelectorAll('.options').forEach(container => {
    container.addEventListener('click', e => {
        const option = e.target.closest('.option');
        const step = container.dataset.step;
        if (!option || advancing || Number(step) !== state.step || !container.closest('.step.active')) return;
        advancing = true;
        container.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
        option.classList.add('selected');
        state.answers[step] = option.dataset.value;

        gtag('event', 'calculator_step_complete', {
            step_number: step,
            step_value: option.dataset.value
        });

        setTimeout(() => {
            advancing = false;
            if (state.step === Number(step) && container.closest('.step.active')) nextStep();
        }, 300);
    });
});

function nextStep() {
    if (state.step >= totalSteps) {
        showResult();
        return;
    }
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

function showResult() {
    // Do not calculate, track or share a result with a missing answer.
    for (let i = 1; i <= totalSteps; i++) {
        if (!state.answers[i]) {
            document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
            state.step = i;
            document.getElementById('step' + i).classList.add('active');
            updateProgress();
            return;
        }
    }
    document.getElementById('step' + state.step).classList.remove('active');
    document.getElementById('stepResult').classList.add('active');
    document.querySelectorAll('.progress-step').forEach(el => el.classList.add('done'));

    const { 1: tier, 2: major, 3: level, 4: timeline, 5: service } = state.answers;

    const calc = calculateEstimate(tier, major, level, timeline, service);
    const label = document.getElementById('resultService');
    label.textContent = document.querySelector('#step5 [data-value="' + service + '"] .option-title').textContent;
    label.toggleAttribute('data-production', service === 'hybrid' || service === 'full');

    document.getElementById('resultMarketPrice').innerHTML = calc.marketPrice;
    document.getElementById('resultOurPrice').innerHTML = calc.ourPrice;
    document.getElementById('resultProjects').innerHTML = calc.projects + toolText(" <small>个</small>", " <small>projects</small>");
    document.getElementById('resultTime').innerHTML = calc.time;
    document.getElementById('resultDifficulty').innerHTML = calc.difficulty;
    document.getElementById('resultNote').textContent = calc.note;
    document.getElementById('resultTimeline').innerHTML = calc.timeline.map(t =>
        `<div class="timeline-item"><span class="timeline-month">${t.month}</span><span class="timeline-task">${t.task}</span></div>`
    ).join('');

    const casesHtml = calc.cases.length > 0 ? `<h4>${toolText("同类成功案例", "Related case studies")}</h4>${calc.cases.map(c =>
        `<a href="${c.url}" class="case-link">${c.title}</a>`
    ).join('')}` : '';
    document.getElementById('resultCases').innerHTML = casesHtml;

    // Update URL hash for shareability
    const params = Object.values(state.answers).join('-');
    history.replaceState(null, '', '#' + params);
    document.querySelectorAll('.lang a').forEach(link => { link.hash = params; });

    gtag('event', 'calculator_result_shown', {
        tier, major, level, timeline, service,
        market_price: calc.marketPriceRaw,
        our_price: calc.ourPriceRaw
    });
}

function calculateEstimate(tier, major, level, timeline, service) {
    // Base price matrix (market average, in RMB thousands)
    let baseMin = 15, baseMax = 40;

    // Tier multiplier
    const tierMult = { top50: 1.4, top100: 1.0, top200: 0.7 };
    // Major multiplier
    const majorMult = { interaction: 1.0, industrial: 1.15, architecture: 1.3, fashion: 1.1, visual: 0.85 };
    // Level multiplier
    const levelMult = { strong: 0.7, some: 1.0, zero: 1.3 };
    // Service multiplier
    const serviceMult = { guidance: 0.6, hybrid: 1.0, full: 1.6 };
    // Timeline urgency
    const timelineMult = { urgent: 1.2, normal: 1.0, relaxed: 0.9 };

    const mult = tierMult[tier] * majorMult[major] * levelMult[level] * serviceMult[service] * timelineMult[timeline];
    let marketMin = Math.round(baseMin * mult);
    let marketMax = Math.round(baseMax * mult);

    // Our price — competitive but not cheap; per-project min ¥4-5k
    let ourMin = Math.max(5, Math.round(marketMin * 0.4));
    let ourMax = Math.round(marketMax * 0.5);

    // Project count
    let projects = 4;
    if (tier === 'top50') projects = 5;
    if (tier === 'top200') projects = 3;
    if (level === 'zero') projects = Math.min(projects, 4);
    if (timeline === 'urgent') projects = Math.max(3, projects - 1);

    // Time estimate
    let timeMonths;
    if (level === 'strong') timeMonths = timeline === 'urgent' ? 3 : 4;
    else if (level === 'some') timeMonths = timeline === 'urgent' ? 3 : 5;
    else timeMonths = timeline === 'urgent' ? 3 : 7;

    // Difficulty
    let diffScore = 0;
    if (tier === 'top50') diffScore += 2;
    else if (tier === 'top100') diffScore += 1;
    if (level === 'zero') diffScore += 2;
    else if (level === 'some') diffScore += 1;
    if (timeline === 'urgent') diffScore += 1;
    if (major === 'architecture') diffScore += 1;

    let difficulty, diffColor;
    if (diffScore <= 2) { difficulty = toolText("适中", "Moderate"); diffColor = '#57ffc3'; }
    else if (diffScore <= 4) { difficulty = toolText("较高", "High"); diffColor = '#ffd700'; }
    else { difficulty = toolText("很高", "Very high"); diffColor = '#ff6b6b'; }

    // Note
    let note = '';
    if (timeline === 'urgent' && level === 'zero' && service !== 'full') {
        note = toolText("时间很紧加上零基础，难度很高，建议找有经验的导师带。项目要做取舍，3个做扎实的项目好过5个平庸的。", "Starting from scratch on a tight schedule is demanding. Ask an experienced mentor for help choosing a manageable scope. Aim to finish three strong projects.");
    } else if (tier === 'top50' && service === 'guidance') {
        note = toolText("申请排名前 50 的院校，建议带上课程要求和项目草稿参加评审，给自己留足修改时间。", "Bring the course criteria and a draft to your review. Leave time for revisions.");
    } else if (service === 'full') {
        note = toolText("整套全包可从策划做到成品交付。请发来用途、项目数量、已有素材和截止时间，方便确认制作排期、修改轮次和交付文件。", "For full production, share the brief, number of projects, available material and deadline. We can then confirm the schedule, revision rounds and final files.");
    } else {
        note = toolText("比较按小时计费的辅导时，先扣除制作、材料等费用。每小时辅导费＝辅导总费用 ÷ 一对一辅导总小时数。", "For hourly mentoring, exclude production and material costs first. Divide the total fee by the number of one-to-one mentoring hours to compare hourly costs.");
    }

    if (timeline === 'normal' && level === 'zero') {
        note = toolText(
            '你选的是 4–6 个月。零基础按 7 个月估算，比可用时间多 1–3 个月。请先确认硬性截止日期，再决定项目数量和交付范围。',
            'You selected 4–6 months. Starting from scratch takes an estimated 7 months, 1–3 months beyond your window. Confirm the deadline and adjust the number of projects or scope. '
        ) + note;
    }

    // Timeline plan
    let timelinePlan = [];
    if (timeMonths <= 3) {
        timelinePlan = [
            { month: toolText("第1周", "Week 1"), task: toolText("确定选校和项目方向，开始第1个项目", "Choose schools and project directions, then start project one.") },
            { month: toolText("第2-4周", "Weeks 2–4"), task: toolText("完成核心项目1", "Complete the first core project.") },
            { month: toolText("第5-7周", "Weeks 5–7"), task: toolText("完成核心项目2，启动项目3", "Finish the second core project and start project three.") },
            { month: toolText("第8-10周", "Weeks 8–10"), task: toolText("完成项目3，有时间再加一个快项目4", "Finish project three and add a short fourth project if time permits.") },
            { month: toolText("第11-12周", "Weeks 11–12"), task: toolText("统一排版并定稿，提交", "Finalize the layout, proofread and submit.") }
        ];
    } else if (timeMonths === 4) {
        timelinePlan = [
            { month: toolText("第1月", "Month 1"), task: toolText("核对课程要求，选出能继续打磨的项目", "Check course requirements and shortlist existing work.") },
            { month: toolText("第2月", "Month 2"), task: toolText("修改核心项目，补拍模型和测试过程", "Revise the main projects and document models and tests.") },
            { month: toolText("第3月", "Month 3"), task: toolText("补齐其余项目，整理过程图，完成排版初稿", "Finish the remaining work, edit process images and draft the layout.") },
            { month: toolText("第4月", "Month 4"), task: toolText("排版定稿、校对并提交，留出上传时间", "Finalise the layout, proofread and submit with time to spare.") }
        ];
    } else if (timeMonths === 5) {
        timelinePlan = [
            { month: toolText("第1月", "Month 1"), task: toolText("做完选校分析和项目规划，盘点手头素材", "Research schools, plan projects and review existing material.") },
            { month: toolText("第2月", "Month 2"), task: toolText("完成核心项目1", "Complete the first core project.") },
            { month: toolText("第3月", "Month 3"), task: toolText("完成核心项目2", "Complete the second core project.") },
            { month: toolText("第4月", "Month 4"), task: toolText("补充项目3-4，开始排版", "Develop projects three and four and begin the layout.") },
            { month: toolText("第5月", "Month 5"), task: toolText("排版定稿，提交（留出缓冲时间）", "Finalize the layout and leave time for submission checks.") }
        ];
    } else {
        timelinePlan = [
            { month: toolText("第1月", "Month 1"), task: toolText("研究选校，确定方向并规划项目", "Research schools, choose a direction and plan your projects.") },
            { month: toolText("第2-3月", "Months 2–3"), task: toolText("完成2个核心大项目", "Complete two major projects.") },
            { month: toolText("第4-5月", "Months 4–5"), task: toolText("补充2-3个项目，修改打磨", "Add two or three projects and refine the work.") },
            { month: toolText("第6月", "Month 6"), task: toolText("统一排版风格，导出", "Unify the layout and export your portfolio.") },
            { month: toolText("第7月", "Month 7"), task: toolText("检查终稿，准备不同版本并提交", "Check the final files, prepare school-specific versions and submit.") }
        ];
    }

    // Related cases
    let cases = [];
    if (major === 'interaction') {
        cases = [{ title: toolText("L同学：二本→米兰理工+代尔夫特 交互设计", "L: Interaction design offers from Politecnico di Milano and TU Delft"), url: '../cases/interaction-design-milano' }];
    } else if (major === 'industrial') {
        cases = [{ title: toolText("C同学：零基础→皇艺RCA 工业设计", "C: From a new field to industrial design at the RCA"), url: '../cases/industrial-design-rca' }];
    } else if (major === 'architecture') {
        cases = [
            { title: toolText("W同学：二本→UCL 建筑设计", "W: An architecture offer from UCL"), url: '../cases/architecture-ucl' },
            { title: toolText("H同学：考研转留学3个月→哥大+宾大", "H: Three months from a change of plans to offers from Columbia and Penn"), url: '../cases/architecture-columbia-upenn' }
        ];
    } else if (major === 'fashion') {
        cases = [{ title: toolText("品牌LOGO+VI设计案例", "Logo and visual identity case study"), url: '../cases/branding-fashion' }];
    }

    return {
        marketPrice: `¥${marketMin},000 - ${marketMax},000`,
        marketPriceRaw: `${marketMin}k-${marketMax}k`,
        ourPrice: `¥${ourMin},000 - ${ourMax},000`,
        ourPriceRaw: `${ourMin}k-${ourMax}k`,
        projects,
        time: `${timeMonths}${toolText("个月", " months")}`,
        difficulty: `<span style="color:${diffColor}">${difficulty}</span>`,
        note,
        timeline: timelinePlan,
        cases
    };
}

function resetCalculator() {
    state.step = 1;
    state.answers = {};
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.getElementById('step1').classList.add('active');
    document.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
    updateProgress();
    history.replaceState(null, '', window.location.pathname);
    document.querySelectorAll('.lang a').forEach(link => { link.hash = ''; });
    gtag('event', 'calculator_reset');
}

// Load from hash if present
(function() {
    const hash = window.location.hash.slice(1);
    if (hash && hash.split('-').length === 5) {
        const [tier, major, level, timeline, service] = hash.split('-');
        const valid = ['top50','top100','top200'].includes(tier) &&
                      ['interaction','industrial','architecture','fashion','visual'].includes(major) &&
                      ['strong','some','zero'].includes(level) &&
                      ['urgent','normal','relaxed'].includes(timeline) &&
                      ['guidance','hybrid','full'].includes(service);
        if (valid) {
            state.answers = { 1: tier, 2: major, 3: level, 4: timeline, 5: service };
            state.step = 5;
            document.getElementById('step1').classList.remove('active');
            showResult();
        }
    }
})();
