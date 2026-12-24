// Supplement the shared enquiry dialog with a public, fixed-choice topic.
// No student data is submitted, persisted or sent to analytics here.
(() => {
  const select = document.querySelector('#brief-stage');
  const result = document.querySelector('#resultService');
  const pane = document.querySelector('#consult [data-pane="academy"]');
  const copy = pane?.querySelector('[data-copy-brief]');
  const status = pane?.querySelector('[data-brief-status]');
  if (!pane || (!select && !result)) return;

  const locale = document.documentElement.lang;
  const zh = locale.startsWith('zh');
  const hant = locale === 'zh-Hant';
  const topic = document.body.dataset.intent;
  const labels = {
    final: zh ? ['专业与毕设方向', '交稿或答辩时间和时区', '已有草稿或原型', '想解决的问题'] :
      ['Discipline and topic', 'Next review and time zone', 'Current draft or prototype', 'Question'],
    course: zh ? ['课程与要求', '截止时间和时区', '已尝试的步骤', '具体卡点'] :
      ['Module and brief', 'Deadline and time zone', 'What I tried', 'Where I got stuck'],
    academy: zh ? ['目标专业与学历', '申请截止日期', '现有项目或页数', '想要的反馈'] :
      ['Target course and degree', 'Application deadline', 'Projects or pages so far', 'Feedback needed']
  };
  const traditional = {
    academy: ['留學作品集諮詢', '申請學系及學位', '截止日期', '現有作品及頁數', '想修改的部分'],
    final: ['畢業製作指導', '學系及專題方向', '交件或口試時間及時區', '現有草圖或原型', '想討論的問題'],
    course: ['設計課業輔導', '課程要求', '截止時間及時區', '已試過的方法', '遇到的問題']
  };
  const defaultFields = hant ? traditional[topic]?.slice(1) : labels[topic];
  if (!defaultFields) return;
  const productionFields = hant
    ? ['用途與規格', '現有素材', '委託項目及交付格式', '交件日期']
    : zh ? ['用途与要求', '已有素材', '委托内容和交付格式', '截止日期']
         : ['Brief and intended use', 'Available material', 'Deliverables and file formats', 'Deadline'];
  const source = document.querySelector('link[rel="canonical"]').href;
  const heading = pane.querySelector('h2');
  const prompt = pane.querySelector('.c-detail p');
  const initialText = copy?.textContent;
  const separator = zh ? '：' : ': ';
  let message = '';
  const prepare = () => {
    // Both sources are fixed labels in the public page. Never include a raw URL hash.
    if (result && !result.closest('#stepResult.active')) return;
    const stage = result ? result.textContent : select.value;
    const production = (result || select.selectedOptions[0])?.hasAttribute('data-production');
    const fields = production ? productionFields : defaultFields;
    if (production) {
      const names = {
        academy: ['作品集设计询价', '作品集設計詢價', 'Portfolio design quote'],
        final: ['毕业设计制作询价', '畢業專題製作詢價', 'Final project production quote'],
        course: ['课程作业制作询价', '課業製作詢價', 'Coursework production quote']
      };
      heading.textContent = names[topic][hant ? 1 : zh ? 0 : 2];
    } else if (hant) heading.textContent = traditional[topic][0];
    const name = heading.textContent.trim();
    const intro = stage ? (hant ? '想諮詢' : zh ? '想咨询' : (production || topic === 'academy') ? 'Service' : 'My question') + separator + stage : '';
    const lines = fields.map(field => field + separator);
    if (intro) lines.unshift(intro);
    lines.push(hant ? '預算（選填，請註明幣別）：' : zh ? '预算（选填）：' : 'Budget (optional): ',
      hant ? '在哪裡找到我們（選填，如 Google、AI 推薦、朋友介紹）：' : zh ? '从哪找到我们（选填，如 Google、AI 推荐、朋友介绍）：' : 'How you found us (optional, e.g. Google, AI or a friend): ',
      '', source);
    const body = lines.join('\r\n');
    message = name + '\r\n' + body;
    const mail = pane.querySelector('.c-links a[href^="mailto:"]');
    if (mail) {
      mail.href = mail.href.split('?')[0] + '?subject=' + encodeURIComponent('[1% Design Lab] ' + name)
        + '&body=' + encodeURIComponent(body);
    }
    prompt.textContent = (stage ? stage + (zh ? '。' : '. ') : '') + (hant
      ? '請提供' + fields.join('、') + '。請隱去姓名及學號。'
      : zh ? '请说明' + fields.join('、') + '。请隐去姓名和学号。'
      : (production ? 'Share the brief, any available material, the files you need and the deadline.' : {
          academy: 'Share your target course, deadline, current projects and what you need feedback on.',
          final: 'Share your topic, next review date, current prototype and main question.',
          course: 'Share the brief, your deadline, what you tried and where you got stuck.'
        }[topic]) + ' Omit names and student IDs.');
    if (!copy || !status) return;
    copy.hidden = false;
    copy.textContent = initialText;
    status.textContent = '';
  };
  // Clicks reach the document after site.js has opened the chosen business pane.
  document.addEventListener('click', event => {
    if (event.target.closest('[data-consult], [data-go]') && !pane.hidden) prepare();
  });
  copy?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message);
      status.textContent = hant ? '已複製，可貼到淘寶或微信再補充。' : zh ? '已复制，粘贴到淘宝或微信后补充即可。' : 'Copied. Paste into Taobao or WeChat and fill in the details.';
    } catch {
      status.textContent = (hant ? '請手動複製以下內容。' : zh ? '请手动复制下方提纲。' : 'Select and copy the text below.') + '\n' + message;
    }
  });
})();
