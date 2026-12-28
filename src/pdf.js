// PDF text reader. Loaded only when needed, and cached for offline use.
export async function readPdf(file,say){
  const[pdfjs,w]=await Promise.all([import("pdfjs-dist/legacy/build/pdf.min.mjs"),import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc=w.default;
  const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise,out=[];
  try{for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i),c=await pg.getTextContent(),t=c.items.map(x=>x.str+(x.hasEOL?"\n":" ")).join("").replace(/[ \t]+/g," ").trim();if(t)out.push({p:i,t});pg.cleanup();if(i%5===0||i===pdf.numPages)say(`Reading page ${i} of ${pdf.numPages}`)}
    return{pages:out,total:pdf.numPages}}finally{pdf.destroy()}}
