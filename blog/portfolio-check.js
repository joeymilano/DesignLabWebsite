// Compare the counts against the linked undergraduate brief, entirely in the page.
document.querySelectorAll('.count-check').forEach(panel => {
    const en = document.documentElement.lang === 'en';
    const inputs = Array.from(panel.querySelectorAll('input'));
    const result = panel.querySelector('output');
    function check() {
        const numbers = inputs.map(input => input.valueAsNumber);
        const issues = [];
        let total = '';
        if (numbers.some(n => !Number.isSafeInteger(n) || n < 0 || n > 9999)) {
            issues.push(en ? 'Enter a whole number from 0 to 9,999 in each box.' : '请在每一栏填入 0 到 9999 之间的整数。');
        } else if (panel.dataset.school === 'risd') {
            const [examples, prep, composite] = numbers;
            if (examples < 12 || examples > 20) issues.push(en ? 'Choose 12–20 recent examples.' : '请选 12–20 件近期作品。');
            if (prep > 3) issues.push(en ? 'Keep research or prep to three slides or fewer in total.' : '研究或准备材料合计最多占 3 个上传项。');
            if (composite > 3) issues.push(en ? 'Limit each composite to three images.' : '每张拼图最多放 3 幅图。');
        } else {
            const [images, ...words] = numbers;
            const sum = words.reduce((a, b) => a + b, 0);
            total = en ? sum + ' / 450 words. ' : '共 ' + sum + ' / 450 个英文词。';
            if (images < 10 || images > 12) issues.push(en ? 'Select 10–12 images.' : '请选 10–12 幅图。');
            if (words.includes(0)) issues.push(en ? 'Cover all four topics.' : '请写到全部四个主题。');
            if (sum !== 450) {
                const gap = Math.abs(450 - sum);
                issues.push(en ? (sum > 450 ? 'Cut ' : 'Add ') + gap + (gap === 1 ? ' word.' : ' words.') :
                    (sum > 450 ? '请删去 ' : '还需补充 ') + gap + ' 个词。');
            }
        }
        result.dataset.ok = String(!issues.length);
        result.textContent = total + (issues.length ? issues.join(en ? ' ' : '') :
            (en ? 'These counts fit the brief. Check the work and files separately.' : '这几项数量符合要求。请另行核对内容和文件。'));
    }
    panel.addEventListener('input', check);
    check();
});
