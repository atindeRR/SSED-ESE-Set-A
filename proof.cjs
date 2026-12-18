// Screenshot original UTF-8 command output in Chrome without changing the text.
const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1420,height:500}})
 for(const name of ['publish','cluster','database','post-test']){
  const base=path.resolve('evidence/audit',name)
  await p.goto(pathToFileURL(base+'.txt').href)
  await p.addStyleTag({content:'body{margin:24px}pre{font:20px/1.35 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}'})
  await p.screenshot({path:base+'.png',fullPage:true})
 }
 }finally{await b.close()}
})()
