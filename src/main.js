import"@fontsource/barlow/latin-400.css";import"@fontsource/barlow/latin-500.css";import"@fontsource/barlow/latin-600.css";
import"@fontsource/barlow-condensed/latin-600.css";import"@fontsource/barlow-condensed/latin-700.css";
import{init}from"./store.js";
init().catch(e=>console.error(e)).then(()=>import("./app.js")).then(a=>a.ready());
