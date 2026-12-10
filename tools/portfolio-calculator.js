const toolText = (zh, en) => document.documentElement.lang === "en" ? en : zh;

const state = { step: 1, answers: {} };
const totalSteps = 5;

document.querySelectorAll('.options').forEach(container => {
    container.addEventListener('click', e => {
        const option = e.target.closest('.option');
        if (!option) return;
        const step = container.dataset.step;
        container.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
        option.classList.add('selected');
        state.answers[step] = option.dataset.value;

        gtag('event', 'calculator_step_complete', {
            step_number: step,
            step_value: option.dataset.value
        });

        setTimeout(() => nextStep(), 300);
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
    document.getElementById('step' + state.step).classList.remove('active');
    document.getElementById('stepResult').classList.add('active');
    document.querySelectorAll('.progress-step').forEach(el => el.classList.add('done'));

    const { 1: tier, 2: major, 3: level, 4: timeline, 5: service } = state.answers;

    const calc = calculateEstimate(tier, major, level, timeline, service);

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
    if (timeline === 'urgent' && level === 'zero') {
        note = toolText("时间很紧加上零基础，难度很高，建议找有经验的导师带。项目要做取舍，3个做扎实的项目好过5个平庸的。", "Starting from scratch on a tight schedule is demanding. Ask an experienced mentor for help choosing a manageable scope. Aim to finish three strong projects.");
    } else if (tier === 'top50' && service === 'guidance') {
        note = toolText("冲前 50院校只报纯辅导也有机会，前提是你执行力够，每周能投入20+小时。", "Coaching alone can work for a top-50 application if you can spend over 20 hours a week on your projects.");
    } else if (service === 'full') {
        note = toolText("全包服务适合时间紧迫的情况。但好的作品集需要有你自己的思考，完全代做的部分在面试环节可能被看出来。", "Full support can help on a tight schedule. Keep a record of your own reasoning so that you can explain your decisions in an interview.");
    } else {
        note = toolText("费用仅供参考，实际取决于你选的具体机构/导师。判断报价时算一下导师1对1小时数 ÷ 总费用，看每小时的实际费用。", "Fees vary by mentor or studio. Divide the total fee by the number of one-to-one mentoring hours to compare hourly costs.");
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
    } else if (timeMonths <= 5) {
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
