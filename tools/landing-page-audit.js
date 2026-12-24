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
    const button = document.getElementById('auditBtn');
    if (button.disabled) return;
    const warning = document.getElementById('auditError');
    warning.hidden = true;
    const input = document.getElementById('urlInput');
    const raw = input.value.trim();
    if (!raw) { input.focus(); return; }
    let url;
    try {
        url = new URL(raw.includes('://') ? raw : 'https://' + raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.')) throw Error();
        url.hash='';
    } catch {
        warning.textContent=toolText('请填写公开的 HTTPS 网页地址。','Enter a public HTTPS page URL.');
        warning.hidden=false;
        return;
    }
    const form = document.getElementById('auditForm');
    const loader = document.getElementById('loadingState');
    const wrap = document.getElementById('resultWrap');
    const context = document.getElementById('contextInput').value.trim();
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),15000);
    button.disabled=true;
    form.style.display='none';
    loader.classList.add('active');
    wrap.classList.remove('active');
    let reason=toolText('无法读取网页。请检查公开地址，或使用跳转后的最终网址。','Page unavailable. Check the public URL or use the final destination after redirects.');
    try {
        const response = await fetch('/api/landing-audit',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({url:url.href}),signal:ctrl.signal
        });
        if(response.status===429) reason=toolText('请求较多，请稍后再试。','Too many requests. Try again shortly.');
        if(response.status===400) reason=toolText('请使用不含密钥的公开 HTTPS 网页地址。','Use a public HTTPS page without credentials or private tokens.');
        if(!response.ok) throw Error();
        const {metrics}=await response.json();
        if(!metrics || !Number.isInteger(metrics.headings)) throw Error();
        const result=generateAuditResult(metrics,context);
        const uses=await getUseCount(TOOL_NAME);
        renderResult(url.href,result,uses>=FREE_LIMIT);
        document.getElementById('auditEvidence').textContent=result.evidence;
        setScoreNotes('Landing page HTML checks, scores out of 100',{...metrics,...result.dims});
        wrap.classList.add('active');
        incrementUseCount(TOOL_NAME).then(updateFreeCount).catch(()=>{});
        gtag('event','lp_audit_complete',{url_domain:url.hostname,use_count:uses+1});
    } catch {
        form.style.display='block';
        warning.textContent=reason+toolText(' 本次不扣免费次数。',' Your free allowance is unchanged.');
        warning.hidden=false;
    } finally {
        clearTimeout(timer);
        button.disabled=false;
        loader.classList.remove('active');
    }
}

// A checklist for initial HTML only. The optional brief selects advice, never the score.
function generateAuditResult(m,context) {
    const t=toolText;
    const one=m.headings===1 && m.headingLength>0;
    const dims={
        hero:25*Number(m.title)+20*Number(m.description)+35*Number(one)+20*Number(one && m.headingLength>=8 && m.headingLength<=70),
        cta:45*Number(m.actions>0)+35*Number(m.earlyAction)+20*Number(m.actions>=1 && m.actions<=6),
        trust:35*Number(m.proof)+25*Number(m.policy)+20*Number(m.contact)+20*Number(m.pricing),
        funnel:40*Number(m.contact || m.form)+25*Number(m.actions>0)+15*Number(m.sections>0)+20*Number((m.form||m.contact) && m.fields<=5),
        mobile:50*Number(m.viewport)+15*Number(m.lang)+15*Number(m.images===m.alt)+20*Number(!m.images || m.responsive>0)
    };
    const overall=Math.round(Object.values(dims).reduce((a,b)=>a+b,0)/5);
    const findings=[];
    function check(ok,area,text,priority='mid') {
        if(!ok) findings.push({area,priority,text});
    }
    const title=t('标题','Heading'), action=t('行动按钮','Actions'), trust=t('信任','Trust'), mobile=t('移动端','Mobile');
    check(one,title,t('设置一个清楚的 H1，写明服务对象和能解决的问题。','Use one H1 that names the audience and the problem you solve.'),'high');
    check(m.viewport,mobile,t('加入适配设备宽度的 viewport 设置，再用手机打开检查。','Add a device-width viewport and test on a phone.'),'high');
    check(m.actions,action,t('在产品介绍附近放一个明确的操作入口，例如预约演示或获取报价。','Add a specific action near the offer, such as booking a demo or asking for a quote.'),'high');
    check(m.contact||m.form,action,t('检查访客是否能从页面直接联系团队或提交需求。','Check that visitors can reach you or submit a request from the page.'),'high');
    if(one)check(m.headingLength>=8 && m.headingLength<=70,title,t('试读主标题，比较一个更具体、能一眼读完的版本。','Test a specific heading visitors can scan quickly.'));
    check(m.title&&m.description,title,t('补全标题和页面摘要，让搜索访客能预判点开后的内容。','Make sure the page has a title and description that match the offer.'));
    if(m.actions)check(m.earlyAction && m.actions<=6,action,t('检查页面开头能否找到主要按钮，减少重复或互相竞争的入口。','Check for a clear action near the start and reduce competing or repeated actions.'));
    check(m.proof,trust,t('在承诺旁加入一项可核查的客户案例，说明使用前后有什么变化。','Put a verifiable case study next to the promise and describe what changed.'));
    check(m.pricing,trust,t('说明如何定价或获取报价，避免访客点开后才发现额外要求。','Explain how pricing or quotes work before visitors commit.'));
    check(m.policy,trust,t('核对收集联系信息的地方是否有清楚的隐私说明。','Check for a clear privacy notice wherever contact details are collected.'));
    check(m.fields<=5,action,t('检查首次联系时能否少填几项，把可选问题留到后续沟通。','Check whether optional questions can wait until after first contact.'));
    check(!m.images||m.responsive,mobile,t('检查大图在窄屏的下载尺寸，按需设置 srcset 或 sizes。','Review image sizes for narrow screens and add srcset or sizes where appropriate.'));
    check(m.alt===m.images,mobile,t('补充图片 alt 属性，装饰图片可使用空值。','Add missing alt attributes. Use empty alt text for purely decorative images.'));
    check(m.lang,mobile,t('在 HTML 根节点标明语言。','Declare the document language on the HTML element.'));
    const fixes=[...findings];
    const extra=/企业|演示|b2b|demo/i.test(context) ?
        t('走一遍预约演示流程，确认提交后能看到具体的回复时间。','Walk through booking a demo and check the confirmation gives a reply time.') :
        t('请新访客试用一次主要操作，记录在哪一步犹豫。','Observe a new visitor trying the primary action and note any hesitation.');
    fixes.push({text:extra},{text:t('在手机上实测按钮和输入框，确认键盘没有挡住下一步。','Check that the phone keyboard does not hide the next action.')},
        {text:t('分别记录点击和成功提交次数，验证修改前后的差异。','Compare clicks and successful submissions before and after the change.')});
    if(context && fixes.length>3) fixes.splice(2,0,fixes.splice(findings.length,1)[0]);
    const funnelNotes=[
        {status:one?'ok':'warn',stage:title,text:t('H1 数量 ','H1 count ')+m.headings},
        {status:m.earlyAction?'ok':'warn',stage:action,text:t('按按钮文字和咨询标记识别的入口数 ','Action labels or contact controls detected ')+m.actions},
        {status:m.form||m.contact?'ok':'warn',stage:t('联系路径','Contact path'),text:m.form||m.contact?t('检测到联系入口或表单，请实测提交过程。','Contact or form found. Test actual submission.'):t('未识别到联系入口或表单。','No contact or form detected.')}
    ];
    const evidence=t('HTML 检查 · H1 '+m.headings+' 个，行动入口 '+m.actions+' 个，图片 '+m.images+' 张，含 alt 属性 '+m.alt+' 张。分数反映检查项覆盖情况，无法预测实际转化率。',
        'HTML checks · '+m.headings+' H1, '+m.actions+' action controls, '+m.images+(m.images===1?' image, ':' images, ')+m.alt+' with alt attributes. This checklist cannot predict conversion rates.');
    return {overall,dims,findings,fixes:fixes.slice(0,3),funnelNotes,evidence};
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
    const grade = overall >= 70 ? toolText("多数检查项通过", "Most checks passed") : overall >= 50 ? toolText("有明显改进空间", "Clear room for improvement") : toolText("多项未检测到", "Several signals missing");
    const desc = overall >= 70 ? toolText("继续优化细节", "Refine the details") : overall >= 50 ? toolText("重点修复高优先问题", "Prioritize the most important issues") : toolText("请核对实际页面", "Review the actual page");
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
    setScoreNotes('',{});
    document.getElementById('urlInput').value = '';
    document.getElementById('contextInput').value = '';
    await updateFreeCount();
}
