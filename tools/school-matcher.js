const toolText = (zh, en) => document.documentElement.lang === "en" ? en : zh;

const state = { step: 1, answers: {} };
const totalSteps = 6;

// School database
const schools = [
    { id:'rca', name:toolText("英国皇家艺术学院（RCA）", "Royal College of Art (RCA)"), country:toolText("英国", "UK"), city:toolText("伦敦", "London"), qs:toolText("#1 艺术与设计", "#1 Art & Design"), fee:toolText("£29,000/年", "£29,000/yr"), duration:toolText("1-2年", "1-2yr"), deadline:toolText("1月", "January"), majors:['industrial','interaction','fashion','visual'], budget:['mid','high','any'], work:['china','europe','flexible'], style:['experimental','academic'], length:['short','either'], lang:['english','any_lang'] },
    { id:'csm', name:toolText("中央圣马丁艺术与设计学院（UAL）", "Central Saint Martins (UAL)"), country:toolText("英国", "UK"), city:toolText("伦敦", "London"), qs:toolText("#2 艺术与设计", "#2 Art & Design"), fee:toolText("£23,000/年", "£23,000/yr"), duration:toolText("1-2年", "1-2yr"), deadline:toolText("1月", "January"), majors:['fashion','visual','industrial'], budget:['mid','high','any'], work:['china','europe','flexible'], style:['experimental'], length:['short','either'], lang:['english','any_lang'] },
    { id:'polimi', name:toolText("米兰理工大学", "Politecnico di Milano"), country:toolText("意大利", "Italy"), city:toolText("米兰", "Milan"), qs:toolText("#5 艺术与设计", "#5 Art & Design"), fee:toolText("€3,800/年", "€3,800/yr"), duration:toolText("2年", "2yr"), deadline:toolText("3月", "March"), majors:['interaction','industrial','architecture','visual'], budget:['low','mid','high','any'], work:['china','europe','flexible'], style:['commercial','academic'], length:['long','either'], lang:['english','italian','any_lang'] },
    { id:'cmu', name:toolText("卡内基梅隆大学", "Carnegie Mellon University"), country:toolText("美国", "US"), city:toolText("匹兹堡", "Pittsburgh"), qs:toolText("前 10 人机交互", "Top 10 HCI"), fee:toolText("$55,000/年", "$55,000/yr"), duration:toolText("2-3年", "2-3yr"), deadline:toolText("1月", "January"), majors:['interaction'], budget:['high','any'], work:['us','china','flexible'], style:['academic','commercial'], length:['long','either'], lang:['english','any_lang'] },
    { id:'delft', name:toolText("代尔夫特理工大学", "TU Delft"), country:toolText("荷兰", "Netherlands"), city:toolText("代尔夫特", "Delft"), qs:toolText("#2 设计 （荷兰）", "#2 Design (NL)"), fee:toolText("€18,000/年", "€18,000/yr"), duration:toolText("2年", "2yr"), deadline:toolText("1月", "January"), majors:['interaction','industrial','architecture'], budget:['mid','high','any'], work:['europe','china','flexible'], style:['academic','commercial'], length:['long','either'], lang:['english','any_lang'] },
    { id:'ucl', name:toolText("伦敦大学学院巴特莱特建筑学院", "UCL Bartlett"), country:toolText("英国", "UK"), city:toolText("伦敦", "London"), qs:toolText("#22 建筑", "#22 Architecture"), fee:toolText("£32,000/年", "£32,000/yr"), duration:toolText("1年", "1yr"), deadline:toolText("1月", "January"), majors:['architecture'], budget:['mid','high','any'], work:['china','europe','flexible'], style:['experimental','academic'], length:['short','either'], lang:['english','any_lang'] },
    { id:'columbia', name:toolText("哥伦比亚大学建筑学院", "Columbia University GSAPP"), country:toolText("美国", "US"), city:toolText("纽约", "New York"), qs:toolText("前 10 建筑", "Top 10 Arch"), fee:toolText("$60,000/年", "$60,000/yr"), duration:toolText("3年", "3yr"), deadline:toolText("1月", "January"), majors:['architecture'], budget:['high','any'], work:['us','china','flexible'], style:['academic','experimental'], length:['long','either'], lang:['english','any_lang'] },
    { id:'upenn', name:toolText("宾夕法尼亚大学韦茨曼设计学院", "UPenn Weitzman"), country:toolText("美国", "US"), city:toolText("费城", "Philadelphia"), qs:toolText("前 15 建筑", "Top 15 Arch"), fee:toolText("$55,000/年", "$55,000/yr"), duration:toolText("2-3年", "2-3yr"), deadline:toolText("1月", "January"), majors:['architecture'], budget:['high','any'], work:['us','china','flexible'], style:['academic','commercial'], length:['long','either'], lang:['english','any_lang'] },
    { id:'parsons', name:toolText("帕森斯设计学院", "Parsons School of Design"), country:toolText("美国", "US"), city:toolText("纽约", "New York"), qs:toolText("前 5 艺术与设计", "Top 5 Art & Design"), fee:toolText("$52,000/年", "$52,000/yr"), duration:toolText("2年", "2yr"), deadline:toolText("1月", "January"), majors:['fashion','visual','interaction'], budget:['high','any'], work:['us','china','flexible'], style:['commercial','experimental'], length:['long','either'], lang:['english','any_lang'] },
    { id:'risd', name:toolText("罗德岛设计学院", "Rhode Island School of Design"), country:toolText("美国", "US"), city:toolText("普罗维登斯", "Providence"), qs:toolText("前 5 艺术与设计", "Top 5 Art & Design"), fee:toolText("$55,000/年", "$55,000/yr"), duration:toolText("2年", "2yr"), deadline:toolText("1月", "January"), majors:['industrial','visual'], budget:['high','any'], work:['us','china','flexible'], style:['experimental','academic'], length:['long','either'], lang:['english','any_lang'] },
    { id:'gsa', name:toolText("格拉斯哥艺术学院", "Glasgow School of Art"), country:toolText("英国", "UK"), city:toolText("格拉斯哥", "Glasgow"), qs:toolText("艺术前 100 名", "Top 100 Art"), fee:toolText("£19,000/年", "£19,000/yr"), duration:toolText("1年", "1yr"), deadline:toolText("2月", "February"), majors:['interaction','visual','industrial'], budget:['mid','high','any'], work:['china','europe','flexible'], style:['academic','experimental'], length:['short','either'], lang:['english','any_lang'] },
    { id:'tue', name:toolText("埃因霍温理工大学", "TU Eindhoven"), country:toolText("荷兰", "Netherlands"), city:toolText("埃因霍温", "Eindhoven"), qs:toolText("前 100 设计", "Top 100 Design"), fee:toolText("€16,000/年", "€16,000/yr"), duration:toolText("2年", "2yr"), deadline:toolText("4月", "April"), majors:['interaction','industrial'], budget:['mid','high','any'], work:['europe','china','flexible'], style:['academic'], length:['long','either'], lang:['english','any_lang'] },
    { id:'aalto', name:toolText("阿尔托大学", "Aalto University"), country:toolText("芬兰", "Finland"), city:toolText("赫尔辛基", "Helsinki"), qs:toolText("前 10 艺术与设计", "Top 10 Art & Design"), fee:toolText("€15,000/年", "€15,000/yr"), duration:toolText("2年", "2yr"), deadline:toolText("1月", "January"), majors:['interaction','industrial','architecture','visual'], budget:['mid','high','any'], work:['europe','china','flexible'], style:['academic','commercial'], length:['long','either'], lang:['english','any_lang'] },
    { id:'polito', name:toolText("都灵理工大学", "Politecnico di Torino"), country:toolText("意大利", "Italy"), city:toolText("都灵", "Turin"), qs:toolText("前 50 建筑", "Top 50 Arch"), fee:toolText("€2,800/年", "€2,800/yr"), duration:toolText("2年", "2yr"), deadline:toolText("3月", "March"), majors:['architecture','industrial'], budget:['low','mid','high','any'], work:['china','europe','flexible'], style:['academic','commercial'], length:['long','either'], lang:['english','italian','any_lang'] },
    { id:'artcenter', name:toolText("艺术中心设计学院", "ArtCenter College of Design"), country:toolText("美国", "US"), city:toolText("洛杉矶", "Los Angeles"), qs:toolText("前 10 工业设计", "Top 10 ID"), fee:toolText("$50,000/年", "$50,000/yr"), duration:toolText("2年", "2yr"), deadline:toolText("1月", "January"), majors:['industrial','visual'], budget:['high','any'], work:['us','china','flexible'], style:['commercial'], length:['long','either'], lang:['english','any_lang'] }
];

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
        gtag('event', 'matcher_step_complete', { step_number: step, step_value: option.dataset.value });
        setTimeout(() => {
            advancing = false;
            if (state.step === Number(step) && container.closest('.step.active')) nextStep();
        }, 300);
    });
});

function nextStep() {
    if (state.step >= totalSteps) { showResult(); return; }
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

// Eligibility is independent of preference weights. A higher score cannot override budget.
function rankSchools(major, budget, work, style, length, lang) {
    return schools.filter(s => s.majors.includes(major) && s.budget.includes(budget))
        .map(s => ({ ...s, score: 30 + 20 +
            (s.work.includes(work) ? 15 : 0) + (s.style.includes(style) ? 15 : 0) +
            (s.length.includes(length) ? 10 : 0) + (s.lang.includes(lang) ? 10 : 0) }))
        .sort((a,b) => b.score - a.score).slice(0,3);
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

    const { 1: major, 2: budget, 3: work, 4: style, 5: length, 6: lang } = state.answers;

    const scored = rankSchools(major, budget, work, style, length, lang);
    const summary = document.getElementById('matchSummary');
    summary.textContent = scored.length ? toolText(
        '先按专业和总预算筛选，再比较就业方向、课程风格、学制和语言。分数按满分 100 计算，表示偏好符合程度，不代表录取概率。请按目标课程核对最新费用和截止日期。',
        'Filtered by subject and overall budget. Scores out of 100 reflect preferences, not admission odds. Check costs and dates with each programme.') :
        toolText('当前学校库中，没有同时符合该专业与总预算的学校。可以保留预算，咨询其他课程，或重新选择条件。',
                 'No schools in this list match both your subject and budget. Ask about other programmes within budget or update your choices.');
    const table = document.getElementById('compareTable');
    table.hidden = scored.length < 2;
    table.innerHTML = '';
    document.getElementById('reviewNext').hidden = !scored.length;
    document.getElementById('reviewNext').style.display = scored.length ? 'flex' : 'none';

    let cardsHtml = '';
    scored.forEach((s, i) => {
        const pct = s.score;
        const reasons = getMatchReasons(s, major, budget, work, style);
        cardsHtml += `
        <div class="school-card">
            <div class="school-rank">#${i + 1}${toolText(" · ", " · ")}${pct}${toolText("% 匹配", "% match")}</div>
            <div class="school-name">${s.name}</div>
            <div class="school-program">${s.country} · ${s.city}</div>
            <div class="school-meta">
                <div class="school-meta-item"><strong>${s.qs}</strong>${toolText("QS排名", "QS ranking")}</div>
                <div class="school-meta-item"><strong>${s.fee}</strong>${toolText("学费", "Tuition")}</div>
                <div class="school-meta-item"><strong>${s.duration}</strong>${toolText("学制", "Duration")}</div>
                <div class="school-meta-item"><strong>${s.deadline}</strong>${toolText("截止", "Deadline")}</div>
            </div>
            <div class="school-match">${reasons}
                <div class="match-bar"><div class="match-fill" style="width:${pct}%"></div></div>
            </div>
        </div>`;
    });
    document.getElementById('schoolCards').innerHTML = cardsHtml;

    // Comparison table
    if (scored.length >= 2) {
        let tableHtml = '<table><tr><th></th>';
        scored.forEach(s => { tableHtml += `<th>${s.name}</th>`; });
        tableHtml += '</tr>';
        const rows = [[toolText("国家", "Country"), s => s.country], [toolText("学费", "Tuition"), s => s.fee], [toolText("学制", "Duration"), s => s.duration], [toolText("申请截止", "Application deadline"), s => s.deadline], [toolText("QS排名", "QS ranking"), s => s.qs]];
        rows.forEach(([label, fn]) => {
            tableHtml += `<tr><td style="color:var(--text-muted)">${label}</td>`;
            scored.forEach(s => { tableHtml += `<td>${fn(s)}</td>`; });
            tableHtml += '</tr>';
        });
        tableHtml += '</table>';
        document.getElementById('compareTable').innerHTML = tableHtml;
    }

    gtag('event', 'matcher_result_shown', { major, budget, work, style, top_school: scored[0]?.id || 'none' });
}

function getMatchReasons(school, major, budget, work, style) {
    const reasons = [];
    if (budget !== 'any') reasons.push(toolText('符合所选预算档', 'Matches the selected budget band'));
    if (school.work.includes('us') && work === 'us') reasons.push(toolText("适合留美工作", "Fits your plans to work in the US"));
    if (school.work.includes('europe') && work === 'europe') reasons.push(toolText("适合留在欧洲工作", "Fits your plans to work in Europe"));
    if (school.style.includes('experimental') && style === 'experimental') reasons.push(toolText("偏实验探索", "Experimental approach"));
    if (school.style.includes('commercial') && style === 'commercial') reasons.push(toolText("偏商业实践", "Industry focus"));
    if (school.style.includes('academic') && style === 'academic') reasons.push(toolText("偏学术研究", "Research focus"));
    if (school.country === toolText('英国', 'UK')) reasons.push(toolText("有1年制", "One-year option"));
    if (school.country === toolText('意大利', 'Italy')) reasons.push(toolText("学费低", "Lower tuition"));
    return reasons.length > 0 ? reasons.slice(0, 2).join(' · ') : toolText("符合专业方向", "Offered in your field");
}

function resetMatcher() {
    state.step = 1;
    state.answers = {};
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.getElementById('step1').classList.add('active');
    document.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
    updateProgress();
    gtag('event', 'matcher_reset');
}
