{
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const CURTO=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const DEF_MSG="Oi, {nome}! Tudo bem?\n\nPassando pra lembrar da mensalidade do site (hospedagem e manutenção) de {mes}: {valor}, com vencimento em {vencimento}.\n\nChave Pix: {pix}\n{recebedor}\n\nQualquer coisa é só me chamar. Obrigado!";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl=v=>"R$ "+Number(v||0).toLocaleString("pt-BR",{minimumFractionDigits:Number(v)%1?2:0,maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,"0");
const cap=s=>s[0].toUpperCase()+s.slice(1);
const ddmm=k=>k.split("-").reverse().slice(0,2).join("/");
const now=new Date(),Y=now.getFullYear(),M=now.getMonth();
const todayKey=`${Y}-${pad(M+1)}-${pad(now.getDate())}`;
let view={y:Y,m:M};
let clientes=[],cfg={pix:"",nome:"",mensagem:DEF_MSG},editing=null,delArm=false,loaded=false;

// ---------- servidor ----------
const lerSenha=()=>{try{return localStorage.getItem("senha")||""}catch(e){return ""}};
let senha=lerSenha();
async function api(method,path,body){
  const r=await fetch(path,{method,headers:{"x-senha":senha,"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
  if(r.status===401){mostrarLogin(true);throw new Error("401")}
  if(!r.ok)throw new Error(await r.text());
  return r.json();
}
let fila=Promise.resolve();
function salvar(){
  const estado={clientes,config:cfg};
  fila=fila.then(()=>api("PUT","/api/dados",estado)).then(()=>setStatus("")).catch(e=>{if(e.message!=="401")setStatus("Não deu para salvar agora. Verifique a internet e tente de novo.")});
  return fila;
}
async function carregar(){
  try{
    const d=await api("GET","/api/dados");
    clientes=d.clientes||[];cfg={...cfg,...(d.config||{})};loaded=true;
    $("login").hidden=true;$("app").hidden=false;
    fillCfg();route();render();
  }catch(e){if(e.message!=="401"){$("login").hidden=true;$("app").hidden=false;setStatus("Não foi possível carregar os dados. Verifique a internet.")}}
}
function mostrarLogin(erro){$("app").hidden=true;$("login").hidden=false;$("loginErr").hidden=!erro;$("senha").focus()}
$("loginForm").addEventListener("submit",e=>{e.preventDefault();senha=$("senha").value;try{localStorage.setItem("senha",senha)}catch(_){}carregar()});
$("sair").addEventListener("click",e=>{e.preventDefault();try{localStorage.removeItem("senha")}catch(_){}senha="";mostrarLogin(false)});

// ---------- regras ----------
const mk=(y,m)=>`${y}-${pad(m+1)}`;
const last=(y,m)=>new Date(y,m+1,0).getDate();
const dueDay=(c,y,m)=>c.dia?Math.min(Number(c.dia),last(y,m)):null;
function status(c,y,m){
  const k=mk(y,m);
  if(c.pagos&&c.pagos[k])return{k:"paid",t:"Pago em "+ddmm(c.pagos[k].em)};
  const d=dueDay(c,y,m);
  if(!d)return{k:"none",t:"Sem dia definido"};
  const diff=Math.round((new Date(y,m,d)-new Date(Y,M,now.getDate()))/864e5);
  if(diff===0)return{k:"today",t:"Vence hoje"};
  if(diff<0)return{k:"late",t:`Atrasado ${-diff} ${-diff===1?"dia":"dias"}`};
  return{k:"open",t:`Vence em ${diff} ${diff===1?"dia":"dias"}`};
}
function fill(c,y,m){
  const d=dueDay(c,y,m);
  const map={nome:(c.nome||"").split(" ")[0],valor:brl(c.valor),vencimento:d?`${pad(d)}/${pad(m+1)}`:"—",mes:MESES[m],pix:cfg.pix||"(sua chave Pix)",recebedor:cfg.nome?"Em nome de "+cfg.nome:""};
  return (cfg.mensagem||DEF_MSG).replace(/\{(nome|valor|vencimento|mes|pix|recebedor)\}/g,(_,k)=>map[k]).replace(/\n{3,}/g,"\n\n");
}
function waLink(c,y,m){
  let n=String(c.telefone||"").replace(/\D/g,"");
  if(!n)return null;
  if(n.length<=11)n="55"+n;
  return `https://wa.me/${n}?text=${encodeURIComponent(fill(c,y,m))}`;
}
const paidIn=(y,m)=>clientes.reduce((s,c)=>s+(c.pagos&&c.pagos[mk(y,m)]?Number(c.valor||0):0),0);

// ---------- telas ----------
function renderPainel(){
  $("pSub").textContent=`${cap(MESES[M])} de ${Y} · ${clientes.length} ${clientes.length===1?"cliente":"clientes"}`;
  let pend=0,nPend=0,late=0,lateV=0,nPaid=0;
  clientes.forEach(c=>{const s=status(c,Y,M);if(s.k==="paid")nPaid++;else{pend+=Number(c.valor||0);nPend++}if(s.k==="late"){late++;lateV+=Number(c.valor||0)}});
  let ano=0;for(let m=0;m<12;m++)ano+=paidIn(Y,m);
  const mensal=clientes.reduce((s,c)=>s+Number(c.valor||0),0);
  $("kMes").textContent=brl(paidIn(Y,M));$("kMesSub").textContent=`${nPaid} de ${clientes.length} pagaram`;
  $("kPend").textContent=brl(pend);$("kPendSub").textContent=`${nPend} em aberto`;
  $("kAno").textContent=brl(ano);$("kAnoSub").textContent=`Previsão do ano: ${brl(mensal*12)}`;
  $("kLate").textContent=late;$("kLateSub").textContent=late?brl(lateV)+" em atraso":"Nenhum atraso";
  const vals=[...Array(12)].map((_,m)=>paidIn(Y,m)),max=Math.max(...vals,mensal,1);
  $("chartTitle").textContent=`Recebido por mês em ${Y}`;
  $("chart").innerHTML=vals.map((v,m)=>`<div class="col${m===M?" cur":""}"><div class="bar${m>M?" fut":m===M?" cur":""}" style="height:${Math.max(1,v/max*100)}%">${v?`<b>${esc(brl(v))}</b>`:""}</div><span>${CURTO[m]}</span></div>`).join("");
  const n=last(Y,M),byDay={};
  clientes.forEach(c=>{const d=dueDay(c,Y,M);if(d)(byDay[d]=byDay[d]||[]).push(c)});
  let h="";
  for(let d=1;d<=n;d++){const wd=new Date(Y,M,d).getDay();
    h+=`<div class="day${wd===0||wd===6?" wk":""}${d===now.getDate()?" now":""}">${(byDay[d]||[]).map((c,i)=>`<span class="pin ${status(c,Y,M).k}" style="top:${4+i*22}px" title="${esc(c.nome)}">${esc((c.nome||"?")[0].toUpperCase())}</span>`).join("")}${d}</div>`}
  $("days").style.setProperty("--n",n);$("days").innerHTML=h;
  const ag=clientes.map(c=>({c,s:status(c,Y,M)})).filter(x=>x.s.k==="today"||x.s.k==="late"||(x.s.k==="open"&&dueDay(x.c,Y,M)-now.getDate()<=3));
  $("agora").innerHTML=ag.length?ag.map(({c,s})=>`<li><span>${esc(c.nome)}</span><span class="t" style="color:${s.k==="late"?"var(--late)":s.k==="today"?"#8a5a00":"var(--lead)"}">${esc(s.t)}</span></li>`).join(""):`<li class="empty" style="padding:8px 0">Nada para cobrar nos próximos 3 dias.</li>`;
  const b=$("navBadge"),cnt=clientes.filter(c=>["late","today"].includes(status(c,Y,M).k)).length;b.hidden=!cnt;b.textContent=cnt;
}
function renderCobrancas(){
  const {y,m}=view;
  $("mlabel").textContent=cap(MESES[m])+" "+y;
  let rec=0,ab=0;clientes.forEach(c=>{status(c,y,m).k==="paid"?rec+=Number(c.valor||0):ab+=Number(c.valor||0)});
  $("sumline").innerHTML=`<span>Recebido <b>${esc(brl(rec))}</b></span><span>Em aberto <b>${esc(brl(ab))}</b></span>`;
  const order={today:0,late:1,open:2,none:3,paid:4};
  const sorted=[...clientes].sort((a,b)=>order[status(a,y,m).k]-order[status(b,y,m).k]||(dueDay(a,y,m)||99)-(dueDay(b,y,m)||99));
  $("list").innerHTML=!sorted.length?`<p class="empty">Nenhum cliente cadastrado ainda.</p>`:sorted.map(c=>{
    const s=status(c,y,m),d=dueDay(c,y,m),link=waLink(c,y,m),cob=c.cobrados&&c.cobrados[mk(y,m)],paid=s.k==="paid";
    return `<div class="row" data-id="${esc(c.id)}"><div class="who"><b>${esc(c.nome)}</b><span class="tag ${s.k==="open"||paid?"":s.k}">${esc(s.t)}</span>
      <div class="meta"><span>${esc(brl(c.valor))}</span><span>${d?"Vence dia "+pad(d):"Defina o dia"}</span>${cob?`<span>Cobrado em ${esc(ddmm(cob))}</span>`:""}</div></div>
      <div class="acts">${paid?"":link?`<a class="btn wa" href="${esc(link)}" target="_blank" rel="noopener" data-act="cobrar">Cobrar no WhatsApp</a>`:`<button data-act="edit">Adicionar WhatsApp</button>`}
      <button data-act="pago" class="${paid?"":"primary"}">${paid?"Desfazer":"Marcar pago"}</button></div></div>`}).join("");
}
function renderClientes(){
  const tot=clientes.reduce((s,c)=>s+Number(c.valor||0),0);
  $("cliSub").textContent=`${clientes.length} ${clientes.length===1?"cliente":"clientes"} · ${brl(tot)} por mês`;
  const s=[...clientes].sort((a,b)=>(a.nome||"").localeCompare(b.nome||"","pt-BR"));
  $("cliBody").innerHTML=s.length?s.map(c=>`<tr data-id="${esc(c.id)}"><td><b>${esc(c.nome)}</b>${c.site?`<div class="hint" style="margin:0">${esc(c.site)}</div>`:""}</td><td class="hm num">${c.telefone?esc(c.telefone):`<span class="hint">—</span>`}</td><td class="num">${c.dia?pad(c.dia):"—"}</td><td class="num">${esc(brl(c.valor))}</td><td style="text-align:right"><button data-act="edit">Editar</button></td></tr>`).join(""):`<tr><td colspan="5" class="empty">Nenhum cliente ainda.</td></tr>`;
}
function render(){
  renderPainel();renderCobrancas();renderClientes();
  const smp=clientes.find(c=>status(c,Y,M).k!=="paid")||clientes[0]||{nome:"Cliente",valor:40,dia:10};
  $("preview").textContent=fill(smp,Y,M);
}
const PAGES=["painel","cobrancas","clientes","pix"];
function route(){const p=PAGES.includes(location.hash.slice(1))?location.hash.slice(1):"painel";
  PAGES.forEach(x=>{$("p-"+x).hidden=x!==p});document.querySelectorAll("nav a[data-p]").forEach(a=>a.classList.toggle("on",a.dataset.p===p));window.scrollTo(0,0)}
addEventListener("hashchange",route);
function setStatus(msg){$("status").innerHTML=msg?`<div class="note">${esc(msg)}</div>`:""}

// ---------- clientes ----------
function openEditor(c){
  editing=c||null;delArm=false;
  $("edTitle").textContent=c?"Editar "+c.nome:"Novo cliente";
  $("fNome").value=c?.nome||"";$("fTel").value=c?.telefone||"";$("fDia").value=c?.dia||"";$("fValor").value=c?.valor??40;$("fSite").value=c?.site||"";
  $("edDel").hidden=!c;$("edDel").textContent="Excluir cliente";
  if(location.hash!=="#clientes")location.hash="#clientes";
  $("editor").hidden=false;$("fNome").focus();
}
const closeEditor=()=>{$("editor").hidden=true;editing=null};
$("addBtn").onclick=()=>openEditor(null);
$("edCancel").onclick=closeEditor;
$("edDel").onclick=()=>{if(!editing)return;
  if(!delArm){delArm=true;$("edDel").textContent="Toque de novo para excluir";return}
  clientes=clientes.filter(c=>c.id!==editing.id);closeEditor();render();salvar()};
$("edForm").addEventListener("submit",e=>{
  e.preventDefault();
  const dia=$("fDia").value?Math.max(1,Math.min(31,parseInt($("fDia").value))):null;
  const body={nome:$("fNome").value.trim(),telefone:$("fTel").value.trim(),dia,valor:Number($("fValor").value||0),site:$("fSite").value.trim()};
  if(!body.nome)return;
  if(editing)clientes=clientes.map(c=>c.id===editing.id?{...c,...body}:c);
  else clientes=[...clientes,{id:"c"+Date.now().toString(36),...body,pagos:{},cobrados:{},criadoEm:todayKey}];
  closeEditor();render();salvar();
});
$("cliBody").addEventListener("click",e=>{const b=e.target.closest("[data-act=edit]");if(!b)return;openEditor(clientes.find(c=>c.id===b.closest("tr").dataset.id))});
$("list").addEventListener("click",e=>{
  const b=e.target.closest("[data-act]");if(!b)return;
  const c=clientes.find(x=>x.id===b.closest(".row").dataset.id);if(!c)return;
  const act=b.dataset.act,k=mk(view.y,view.m);
  if(act==="edit")return openEditor(c);
  if(act==="cobrar"){clientes=clientes.map(x=>x.id===c.id?{...x,cobrados:{...(x.cobrados||{}),[k]:todayKey}}:x);setTimeout(()=>{render();salvar()},50);return}
  if(act==="pago"){const pagos={...(c.pagos||{})};if(pagos[k])delete pagos[k];else pagos[k]={em:todayKey};
    clientes=clientes.map(x=>x.id===c.id?{...x,pagos}:x);render();salvar()}
});
$("prev").onclick=()=>{view.m--;if(view.m<0){view.m=11;view.y--}renderCobrancas()};
$("next").onclick=()=>{view.m++;if(view.m>11){view.m=0;view.y++}renderCobrancas()};

// ---------- Pix ----------
["cPix","cNome","cMsg"].forEach(id=>$(id).addEventListener("input",()=>{cfg={...cfg,pix:$("cPix").value,nome:$("cNome").value,mensagem:$("cMsg").value};render()}));
$("cReset").onclick=()=>{$("cMsg").value=DEF_MSG;cfg={...cfg,mensagem:DEF_MSG};render()};
$("cfgForm").addEventListener("submit",async e=>{e.preventDefault();
  cfg={pix:$("cPix").value.trim(),nome:$("cNome").value.trim(),mensagem:$("cMsg").value||DEF_MSG};
  await salvar();$("cfgSaved").hidden=false;setTimeout(()=>$("cfgSaved").hidden=true,2000)});
const fillCfg=()=>{$("cPix").value=cfg.pix||"";$("cNome").value=cfg.nome||"";$("cMsg").value=cfg.mensagem||DEF_MSG};

// ---------- notificações ----------
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
const instalado=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
if(ios&&!instalado)$("iosHint").hidden=false;
const nMsg=t=>$("nStatus").textContent=t;
const b64=s=>{const p="=".repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from([...r].map(ch=>ch.charCodeAt(0)))};
let reg=null;
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").then(r=>{reg=r;return r.pushManager&&r.pushManager.getSubscription()}).then(s=>{if(s)nMsg("Notificações ativas neste aparelho.")}).catch(()=>{});
$("nAtivar").onclick=async()=>{
  if(!("serviceWorker" in navigator)||!("PushManager" in window)){nMsg(ios?"No iPhone, primeiro adicione o app à Tela de Início e abra por lá.":"Este navegador não aceita notificações.");return}
  try{
    const perm=await Notification.requestPermission();
    if(perm!=="granted"){nMsg("Você não permitiu as notificações. Libere nas configurações do navegador.");return}
    reg=reg||await navigator.serviceWorker.ready;
    const {publicKey}=await api("GET","/api/notificacoes");
    const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(publicKey)});
    await api("POST","/api/notificacoes",sub.toJSON());
    nMsg("Pronto! Notificações ativas neste aparelho.");
  }catch(e){nMsg("Não deu para ativar: "+(e.message||"erro desconhecido"))}
};
$("nTeste").onclick=async()=>{try{const r=await api("POST","/api/notificacoes?teste=1");nMsg(r.enviados?`Teste enviado para ${r.enviados} aparelho(s).`:"Nenhum aparelho ativado ainda.")}catch(e){nMsg("Não deu para enviar o teste.")}};

// ---------- início ----------
if(senha)carregar();else mostrarLogin(false);
}
