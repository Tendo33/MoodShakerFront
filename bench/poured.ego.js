const task = await useTaskSpace("ms-baseline-load"); const page = task.page("p2"); const BASE="http://127.0.0.1:3900";
const fs = await import("node:fs/promises"); const pause = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [vp,w,h,mobile] of [["desktop",1440,900,false],["mobile",390,844,true]]) {
 await page.cdp("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile});
 await page.goto(BASE+"/cn/questions?mood=unwind"); await page.click('button[type="submit"]'); await page.waitForURL(/\/drink\//,{timeout:8000});
 const t=Date.now(); const seen=[];
 for(let i=0;i<40;i++){ await pause(500); const s=await page.evaluate(()=>({h1:document.querySelector("h1")?.textContent,status:document.querySelector("[role=status]")?.textContent,busy:[...document.querySelectorAll("[aria-busy]")].map(e=>e.tagName+"."+String(e.className).slice(0,20)),alert:document.querySelector("[role=alert]")?.textContent})); const k=JSON.stringify(s); if(seen.at(-1)?.k!==k) seen.push({ms:Date.now()-t,k}); if(!s.busy.some(b=>/^(SECTION|DIV)/.test(b))&&s.h1) break; }
 console.log(vp, seen.map(x=>x.ms+" "+x.k).join("\n"));
 await pause(600); const {data}=await page.cdp("Page.captureScreenshot",{format:"webp",quality:82}); await fs.writeFile(`__OUT__/${vp}-poured.webp`,Buffer.from(data,"base64"));
}
await page.evaluate(()=>localStorage.clear());
