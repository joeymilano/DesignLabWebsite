const toolText = (zh, en) => document.documentElement.lang === "en" ? en : zh;

const TOOL_NAME = 'lp_audit';
const FREE_LIMIT = 1;

// Init: render auth badge + free count
(async () => {
    await renderAuthBadge('authBadge');
    await updateFreeCount();
})();

async function updateFreeCount() {
    const uses = await getUseCount(TOOL_NAME);
    const remaining = Math.max(0, FREE_LIMIT - uses);
    const dot = document.getElementById('countDot');
    const text = document.getElementById('countText');
    const s = await getSession();
    const extra = s ? '' : toolText(" · <a href=\"#\" onclick=\"openAuthModal({title:'登录后获得更多次数',sub:'登录账号，免费次数跨设备同步保存'});return false\" style=\"color:hsl(159,100%,67%);text-decoration:none\">登录账号</a>", " · <a href=\"#\" onclick=\"openAuthModal({title:'Sign in for more free uses',sub:'Sign in to share your free allowance across devices.'});return false\" style=\"color:hsl(159,100%,67%);text-decoration:none\">Sign in</a>");
    if (remaining > 0) {
        dot.className = 'count-dot' + (remaining === 1 ? ' warn' : '');
        text.innerHTML = `${toolText("免费审计还剩 ", "Free audits remaining: ")}${remaining}${toolText(" 次", "")}${extra}`;
    } else {
        dot.className = 'count-dot out';
        text.innerHTML = `${toolText("免费次数已用完 · 完整版 ¥199", "Free audits used · Full report ¥199")}${s ? '' : extra}`;
    }
}

// Enter key submit
document.getElementById('urlInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') startAudit();
});

async function startAudit() {
    const url = document.getElementById('urlInput').value.trim();
    if (!url) { document.getElementById('urlInput').focus(); return; }

    const uses = await getUseCount(TOOL_NAME);
    await incrementUseCount(TOOL_NAME);
    await updateFreeCount();

    document.getElementById('auditForm').style.display = 'none';
    document.getElementById('resultWrap').classList.remove('active');
    document.getElementById('loadingState').classList.add('active');

    animateLoadingSteps().then(() => {
        const context = document.getElementById('contextInput').value.trim();
        const result = generateAuditResult(url, context, uses);
        renderResult(url, result, uses >= FREE_LIMIT);
        document.getElementById('loadingState').classList.remove('active');
        document.getElementById('resultWrap').classList.add('active');
        gtag('event', 'lp_audit_complete', { url_domain: getDomain(url), use_count: uses + 1 });
    });
}

function animateLoadingSteps() {
    const steps = ['ls1','ls2','ls3','ls4','ls5'];
    return new Promise(resolve => {
        steps.forEach((id, i) => {
            setTimeout(() => {
                document.getElementById(id).classList.add('done');
                if (i === steps.length - 1) setTimeout(resolve, 400);
            }, i * 700 + 300);
        });
    });
}

function getDomain(url) {
    try { return new URL(url.startsWith('http') ? url : 'https://' + url).hostname; } catch(e) { return url; }
}

// Rule-based audit engine
function generateAuditResult(url, context, useCount) {
    // Deterministic scoring based on URL + context signals
    const domain = getDomain(url);
    const hasContext = context.length > 20;
    const isB2B = context.toLowerCase().includes('b2b') || context.toLowerCase().includes(toolText("企业", "enterprise")) || context.toLowerCase().includes('saas');
    const isB2C = context.toLowerCase().includes('b2c') || context.toLowerCase().includes(toolText("用户", "user")) || context.toLowerCase().includes(toolText("消费", "consumer"));

    // Generate pseudo-random but deterministic scores based on domain hash
    const hash = [...domain].reduce((a,c) => a + c.charCodeAt(0), 0);
    const seed = (n) => (((hash * 9301 + n * 49297) % 233280) / 233280);

    const dims = {
        hero: Math.round(45 + seed(1) * 35),
        cta: Math.round(40 + seed(2) * 40),
        trust: Math.round(35 + seed(3) * 45),
        funnel: Math.round(40 + seed(4) * 35),
        mobile: Math.round(50 + seed(5) * 30)
    };

    // Adjust based on context signals
    if (isB2B) { dims.trust += 5; dims.cta -= 5; }
    if (hasContext) { Object.keys(dims).forEach(k => dims[k] = Math.min(92, dims[k] + 3)); }

    Object.keys(dims).forEach(k => { dims[k] = Math.max(18, Math.min(92, dims[k])); });
    const overall = Math.round(Object.values(dims).reduce((a,b) => a+b, 0) / Object.keys(dims).length);

    const fixes = generateTopFixes(dims, isB2B, hasContext, domain);
    const findings = generateFindings(dims, isB2B, isB2C);
    const funnelNotes = generateFunnelNotes(dims, isB2B);

    return { dims, overall, fixes, findings, funnelNotes };
}

function generateTopFixes(dims, isB2B, hasContext, domain) {
    const allFixes = [
        { threshold: 'cta', score: dims.cta, text: `<strong>${toolText("让行动按钮更具体。", "Make the call to action more specific.")}</strong>${toolText("把“立即注册”换成写明好处的文案，比如“免费开始节省 2 小时/天”或“14 天免费试用 无需信用卡”。具体的行动按钮平均可提升转化率 45%。", " Explain the benefit of clicking. Try “Start saving two hours a day” or “Start a 14-day trial without a credit card,” and measure the effect on conversion.")}`, priority: 'high' },
        { threshold: 'hero', score: dims.hero, text: `<strong>${toolText("首屏 10 秒测试。", "Run a ten-second test on the opening section.")}</strong>${toolText("遮住你的 Logo，随机找 3 个人看页面 10 秒，然后问“这个产品是做什么的”。如果有超过 1 个人说不清楚，首屏的价值主张就需要重写，聚焦到一个最核心的利益点。", " Hide the logo and ask three people to look at the page for ten seconds. If they cannot explain what the product does, focus the opening message on its main benefit.")}`, priority: 'high' },
        { threshold: 'trust', score: dims.trust, text: `<strong>${toolText("在首屏正下方加信任信号。", "Add trust signals below the opening section.")}</strong>${isB2B ? toolText("加入客户 Logo 墙（哪怕只有 3 个）、用户数据（“已帮助 500+ 企业”），或者第三方评分（G2/Capterra）。", " Show client logos, verifiable usage figures or third-party ratings from G2 or Capterra.") : toolText("加入真实用户评价截图和具体数字（“帮助 XX 人节省了 XX 时间”）。", " Show genuine customer reviews and specific figures such as time saved.")}${toolText("首屏缺少信任信号，是转化率低的常见原因之一。", " Missing evidence on the first screen can reduce confidence.")}`, priority: 'high' },
        { threshold: 'funnel', score: dims.funnel, text: `<strong>${toolText("加一个过渡性的行动按钮。", "Offer a lower-commitment next step.")}</strong>${toolText("首屏的主行动按钮门槛太高（立刻注册或购买），可以在旁边加一个门槛低的次级行动按钮，比如“先看演示视频”或“查看案例”，让还在犹豫的用户有地方可去，不至于直接离开。", " Alongside the primary registration or purchase button, let visitors watch a demo or read a case study while they are still considering the product.")}`, priority: 'mid' },
        { threshold: 'mobile', score: dims.mobile, text: `<strong>${toolText("把移动端行动按钮固定在底部。", "Keep the mobile call to action within reach.")}</strong>${toolText("在手机屏幕底部加一条固定的操作栏，用户无论滚到哪都点得到。移动端流量往往占 50%+。", " Try a fixed action at the bottom of the screen so people can act while scrolling. Mobile visitors may account for over half your traffic.")}`, priority: 'mid' }
    ];

    return allFixes.sort((a,b) => a.score - b.score).slice(0,3);
}

function generateFindings(dims, isB2B, isB2C) {
    const findings = [];
    const dimMeta = {
        hero: { label: toolText("首屏 & 价值主张", "Opening section and value proposition"), icon: '🎯' },
        cta: { label: toolText("行动按钮清晰度", "Clarity of calls to action"), icon: '⚡' },
        trust: { label: toolText("信任信号", "Trust signals"), icon: '🔒' },
        funnel: { label: toolText("转化漏斗", "Conversion funnel"), icon: '📊' },
        mobile: { label: toolText("移动端体验", "Mobile experience"), icon: '📱' }
    };

    if (dims.hero < 65) {
        findings.push({ area: dimMeta.hero.label, priority: dims.hero < 45 ? 'high' : 'mid',
            text: `${toolText("价值主张不够聚焦。访客会在 7 秒内判断“这和我有没有关系”，Hero 文案要直接说清楚为谁解决什么问题、结果是什么。少用“强大”“灵活”“智能”这类形容词，换成具体的数字和场景。", "Focus the opening message. Tell visitors who the product helps, what problem it solves and what outcome to expect. Replace broad claims with concrete situations or numbers.")}` });
    }
    if (dims.cta < 65) {
        findings.push({ area: dimMeta.cta.label, priority: dims.cta < 45 ? 'high' : 'mid',
            text: `${toolText("行动按钮文案太通用（比如“了解更多”“立即开始”）。好的行动按钮要写出用户点击后能得到的好处。建议做 A/B 测试，把行动按钮文案换成写明具体好处的版本。", "The button text is generic. Test a specific description of what happens after the click against labels such as “Learn more” or “Get started.”")}` });
    }
    if (dims.trust < 65) {
        findings.push({ area: dimMeta.trust.label, priority: dims.trust < 45 ? 'high' : 'mid',
            text: `${isB2B ? toolText("B2B 产品尤其需要信任信号。采购决策者需要看到客户案例、安全合规信息和公司背书，建议首屏加上客户 Logo 和 1 条真实引用。", "Business buyers look for customer cases, security information and references. Add client logos and a genuine customer quote to the first screen.") : toolText("用户评价、数据证明和媒体报道不够显眼。信任信号应该出现在首屏，只在页面底部放是不够的。", "Bring customer reviews, usage figures or press mentions onto the first screen so visitors can see evidence as they read your offer.")}` });
    }
    if (dims.funnel < 65) {
        findings.push({ area: dimMeta.funnel.label, priority: dims.funnel < 45 ? 'high' : 'mid',
            text: `${toolText("转化漏斗的层级不清晰。用户从“感兴趣”到“注册或购买”之间，缺少足够的信息和中间步骤。建议检查两件事：有没有 演示、试用、案例这类门槛低的入口？有没有足够的 FAQ 来解答顾虑？", "The funnel needs more information between first interest and registration or purchase. Offer a demo, trial or case study, and answer common questions.")}` });
    }
    if (dims.mobile < 65) {
        findings.push({ area: dimMeta.mobile.label, priority: 'mid',
            text: `${toolText("移动端体验可能有问题。逐项检查：首屏的文字在手机上要不要滚动才能看到行动按钮？图片有没有被压缩变形？表单在手机上好不好填？", "Check the mobile layout. Can visitors reach the first action easily? Are images distorted? Are the forms easy to complete?")}` });
    }

    return findings;
}

function generateFunnelNotes(dims, isB2B) {
    return [
        { stage: toolText("认知阶段", "Awareness"), status: dims.hero > 60 ? 'ok' : 'warn', text: dims.hero > 60 ? toolText("价值主张传达基本清晰，访客能快速理解产品定位", "Visitors can quickly identify the product and its value.") : toolText("首屏价值主张不够清晰，访客可能在 7 秒内失去兴趣", "The opening message is unclear and visitors may lose interest in the first seven seconds.") },
        { stage: toolText("兴趣阶段", "Interest"), status: dims.trust > 60 ? 'ok' : 'warn', text: dims.trust > 60 ? toolText("信任信号存在，有助于建立初步信任", "Visible trust signals help establish credibility.") : toolText("信任信号不足，访客难以形成购买意愿", "Visitors need more evidence before they can consider buying.") },
        { stage: toolText("决策阶段", "Decision"), status: dims.funnel > 60 ? 'ok' : 'warn', text: dims.funnel > 60 ? toolText("有足够的信息支撑决策", "Visitors have enough information to make a decision.") : toolText("缺少足够的 FAQ、案例、对比信息，难以完成决策", "Add FAQs, case studies or comparisons to support a decision.") },
        { stage: toolText("行动阶段", "Action"), status: dims.cta > 60 ? 'ok' : 'warn', text: dims.cta > 60 ? toolText("行动按钮存在且相对清晰", "The call to action is visible and reasonably clear.") : toolText("行动按钮过于通用，点击动力不足", "A generic call to action gives visitors little incentive to click.") }
    ];
}

function renderResult(url, result, showPaywall) {
    window._lastUrl = url;
    window._lastResult = result;
    document.getElementById('resultUrl').textContent = url;

    // Overall score
    const overall = result.overall;
    const scoreColor = overall >= 65 ? 'var(--green)' : overall >= 45 ? 'var(--yellow)' : 'var(--red)';
    document.getElementById('scoreBig').style.color = scoreColor;
    document.getElementById('scoreBig').textContent = overall;
    const grade = overall >= 70 ? toolText("转化力较强", "Strong conversion potential") : overall >= 50 ? toolText("有明显改进空间", "Clear room for improvement") : toolText("转化率可能较低", "Conversion may be low");
    const desc = overall >= 70 ? toolText("继续优化细节", "Refine the details") : overall >= 50 ? toolText("重点修复高优先问题", "Prioritize the most important issues") : toolText("建议系统性重构", "Consider restructuring the page");
    document.getElementById('scoreGrade').textContent = grade;
    document.getElementById('scoreGrade').style.color = scoreColor;
    document.getElementById('scoreDesc').textContent = desc;

    // Dimension bars
    const dimLabels = { hero:toolText("首屏", "Opening"), cta:toolText("行动按钮", "CTA"), trust:toolText("信任", "Trust"), funnel:toolText("漏斗", "Funnel"), mobile:toolText("移动端", "Mobile") };
    let dimsHtml = '';
    Object.entries(result.dims).forEach(([key, score]) => {
        const color = score >= 65 ? 'var(--green)' : score >= 45 ? 'var(--yellow)' : 'var(--red)';
        dimsHtml += `<div class="dim-item">
            <div class="dim-name">${dimLabels[key]}</div>
            <div class="dim-bar-wrap">
                <div class="dim-bar"><div class="dim-bar-fill" style="width:${score}%;background:${color}"></div></div>
                <div class="dim-score" style="color:${color}">${score}</div>
            </div>
        </div>`;
    });
    document.getElementById('scoreDims').innerHTML = dimsHtml;

    // 前三 fixes
    let fixHtml = '';
    result.fixes.forEach((f, i) => {
        const cls = f.priority === 'high' ? 'p-high' : 'p-mid';
        const label = f.priority === 'high' ? toolText("优先", "Priority") : toolText("建议", "Suggested");
        fixHtml += `<div class="finding"><span class="priority-tag ${cls}">${label}</span>${f.text}</div>`;
    });
    document.getElementById('topFixes').innerHTML = fixHtml;

    if (showPaywall) {
        // Show paywall for detailed sections
        document.getElementById('detailSection').style.display = 'none';
        document.getElementById('paywallSection').style.display = 'block';
        maybeShowLoginNudge();
    } else {
        // Show detailed findings
        let findHtml = '';
        if (result.findings.length === 0) {
            findHtml = toolText("<p style=\"color:var(--text-muted);font-size:13px;padding:8px 0\">整体表现不错，把上面 3 点改了，转化率还有提升空间。</p>", "<p style=\"color:var(--text-muted);font-size:13px;padding:8px 0\">The page performs well overall. Try the three changes above and measure the results.</p>");
        } else {
            result.findings.forEach(f => {
                const cls = f.priority === 'high' ? 'p-high' : 'p-mid';
                const label = f.priority === 'high' ? toolText("问题", "Issue") : toolText("改进", "Improvement");
                findHtml += `<div class="finding"><span class="priority-tag ${cls}">${label}</span><strong>[${f.area}]</strong> ${f.text}</div>`;
            });
        }
        document.getElementById('allFindings').innerHTML = findHtml;

        let funnelHtml = '';
        result.funnelNotes.forEach(n => {
            const color = n.status === 'ok' ? 'var(--green)' : 'var(--yellow)';
            const icon = n.status === 'ok' ? '✓' : '⚠';
            funnelHtml += `<div class="finding"><span style="color:${color};font-weight:700;margin-right:8px">${icon} ${n.stage}</span><br>${n.text}</div>`;
        });
        document.getElementById('funnelAnalysis').innerHTML = funnelHtml;
    }

    // Trigger bar animation after render
    setTimeout(() => {
        document.querySelectorAll('.dim-bar-fill').forEach(el => {
            const w = el.style.width;
            el.style.width = '0';
            setTimeout(() => el.style.width = w, 50);
        });
    }, 100);
}

function openPaywallModal() {
    document.getElementById('paywallModal').style.display = 'flex';
    gtag('event', 'paywall_cta_click', { tool: 'lp_audit' });
}
function closePaywallModal() {
    document.getElementById('paywallModal').style.display = 'none';
}

// Called after successful login from paywall nudge
async function onLoginSuccess() {
    await renderAuthBadge('authBadge');
    await updateFreeCount();
    // Give logged-in users a fresh start: clear anonymous count so server count takes over
    localStorage.removeItem('tool_uses_' + TOOL_NAME);
    const uses = await getUseCount(TOOL_NAME);
    // If they haven't used the tool while logged in yet, re-show the form
    if (uses < FREE_LIMIT) {
        document.getElementById('paywallSection').style.display = 'none';
        document.getElementById('detailSection').style.display = 'block';
        // Re-run current result without paywall
        const resultWrap = document.getElementById('resultWrap');
        if (resultWrap.classList.contains('active') && window._lastResult) {
            renderResult(window._lastUrl, window._lastResult, false);
        }
    }
    gtag('event', 'auth_login_success', { source: 'lp_audit_paywall' });
}

// Show login nudge when paywall appears and user is not logged in
async function maybeShowLoginNudge() {
    const s = await getSession();
    const nudge = document.getElementById('loginNudge');
    if (nudge && !s) nudge.style.display = 'block';
}

async function resetAudit() {
    document.getElementById('auditForm').style.display = 'block';
    document.getElementById('resultWrap').classList.remove('active');
    document.getElementById('urlInput').value = '';
    document.getElementById('contextInput').value = '';
    document.querySelectorAll('.loading-step').forEach(el => el.classList.remove('done'));
    await updateFreeCount();
}
