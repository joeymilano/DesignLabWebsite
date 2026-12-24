// Run with node scripts/validate-tools.mjs. Use the options in each language's HTML.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
function tool(name,lang) {
    const html = read((lang==='en'?'en/':'')+'tools/'+name+'.html');
    const opts = Array.from(html.matchAll(/class="options" data-step="\d+">([\s\S]*?)(?=<div class="step"|<div class="step )/g),
        m=>Array.from(m[1].matchAll(/data-value="([^"]+)"/g),x=>x[1]));
    const choices=opts.reduce((rows,options)=>rows.flatMap(row=>options.map(x=>[...row,x])),[[]]);
    const ctx=vm.createContext({document:{documentElement:{lang},querySelectorAll:()=>[]},window:{location:{hash:''}}});
    vm.runInContext(read('tools/'+name+'.js'),ctx);
    return {ctx,choices};
}
for(const lang of ['zh-CN','en']){
    const match=tool('school-matcher',lang);
    const schools=vm.runInContext('schools',match.ctx);
    let empty=0;
    assert.equal(match.choices.length,2160);
    for(const x of match.choices){
        const [major,budget,work,style,length,language]=x;
        const ranked=match.ctx.rankSchools(...x);
        const eligible=schools.filter(s=>s.majors.includes(major)&&s.budget.includes(budget));
        assert.equal(ranked.length,Math.min(3,eligible.length));
        if(!ranked.length) empty++;
        for(const s of ranked) {
            assert(eligible.some(t=>t.id===s.id));
            const score=50+15*s.work.includes(work)+15*s.style.includes(style)+10*s.length.includes(length)+10*s.lang.includes(language);
            assert.equal(s.score,score);
            assert(score<=100);
        }
    }
    const calc=tool('portfolio-calculator',lang);
    assert.equal(calc.choices.length,405);
    let warned=0;
    for(const x of calc.choices) {
        const estimate=calc.ctx.calculateEstimate(...x);
        assert.doesNotMatch(estimate.marketPrice+estimate.ourPrice,/NaN|undefined/);
        assert.equal(parseInt(estimate.time)===3 ? 3 : Number(estimate.timeline.at(-1).month.match(/\d+/)[0]),parseInt(estimate.time));
        if(x[2]==='zero' && x[3]==='normal') {
            assert(estimate.note.includes('4–6')&&estimate.note.includes('7'));
            warned++;
        }
    }
    assert.equal(warned,45);
    console.log(lang,match.choices.length,'school combinations,',empty,'empty,',calc.choices.length,'estimates,',warned,'deadline warnings');
}
