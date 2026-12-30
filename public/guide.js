const query=document.getElementById('query');
const statusLine=document.getElementById('matches');
const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const topics=Array.from(document.querySelectorAll('.guide nav a'),link=>{
 const section=document.getElementById(link.hash.slice(1)).closest('section');
 return {section,link,text:normalize(link.textContent+' '+section.textContent)};
});
function filterGuide(){
 const words=normalize(query.value).split(/\s+/);
 let count=0;
 for(const {section,link,text} of topics){
  const show=words.every(word=>text.includes(word));
  section.hidden=link.hidden=!show;
  if(show)count++;
 }
 statusLine.textContent=!query.value.trim()?'':count===0?'Sin resultados. Prueba con otra palabra.':count===1?'1 tema encontrado':count+' temas encontrados';
}
document.getElementById('finder').hidden=false;
query.addEventListener('input',filterGuide);
window.addEventListener('hashchange',()=>{
 const heading=document.getElementById(location.hash.slice(1));
 if(heading?.closest('section')?.hidden){query.value='';filterGuide();heading.scrollIntoView()}
});
filterGuide();
