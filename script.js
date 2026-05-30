const firebaseConfig = {

  apiKey: "AIzaSyBxG_fEEZ6_8ud3pvL5weoT-f3NxiWv95I",
  authDomain: "webbank-67ea3.firebaseapp.com",
  databaseURL: "https://webbank-67ea3-default-rtdb.firebaseio.com",
  projectId: "webbank-67ea3",
  storageBucket: "webbank-67ea3.firebasestorage.app",
  messagingSenderId: "498317448876",
  appId: "1:498317448876:web:d7d810f91cfb7c9a6c3109",
  measurementId: "G-1HDP2WGREB"
};

firebase.initializeApp(firebaseConfig);

const db = firebase.database();

let grafico = null;

let CDI = 0.00;

const PERCENTUAL_CDI = 1;
const USAR_IOF = false;

let dados = {

patrimonio:0,
investimentos:[],
historico:[],
ultimoDia:"",

config:{
casas:8,
velocidade:100,
mostrarGrafico:true,
animacoes:true
}

};

/* =========================
CARREGAR BANCO
========================= */

async function carregarBanco(){

try{

const snap =
await db.ref("dados").get();

if(snap.exists()){

dados = snap.val();

}

}catch(e){

console.log(e);

}

/* =========================
CORRIGE CAMPOS
========================= */

if(!dados){

dados = {};

}

if(typeof dados.patrimonio !== "number"){

dados.patrimonio = 0;

}

if(!Array.isArray(dados.investimentos)){

dados.investimentos = [];

}

if(!Array.isArray(dados.historico)){

dados.historico = [];

}

if(!dados.ultimoDia){

dados.ultimoDia = "";

}

if(!dados.config){

dados.config = {};

}

if(!dados.config.casas){

dados.config.casas = 8;

}

if(!dados.config.velocidade){

dados.config.velocidade = 100;

}

if(
dados.config.mostrarGrafico ===
undefined
){

dados.config.mostrarGrafico = true;

}

if(
dados.config.animacoes ===
undefined
){

dados.config.animacoes = true;

}

}

/* =========================
SALVAR
========================= */

function salvarBanco(){

db.ref("dados")
.set(dados);

}

/* =========================
CDI REAL
========================= */

async function atualizarCDI(){

try{

const req =
await fetch(
"https://brasilapi.com.br/api/taxas/v1/CDI"
);

const res =
await req.json();

CDI =
Number(res.valor);

}catch{}

document.getElementById(
"cdi"
).innerText =

CDI.toFixed(2)
+
"% a.a.";

}

/* =========================
FORMATAR
========================= */

function moeda(v){

return Number(v)
.toLocaleString(
"pt-BR",
{
style:"currency",
currency:"BRL",
minimumFractionDigits:2,
maximumFractionDigits:2
}
);

}

function ultra(v){

return Number(v)
.toFixed(
dados.config.casas
);

}

/* =========================
TAXA DIA
========================= */

function taxaDia(){

const taxaAnual =
(CDI/100)
*
PERCENTUAL_CDI;

return Math.pow(
1 + taxaAnual,
1/252
) - 1;

}

/* =========================
IR
========================= */

function calcularIR(dias){

if(dias <= 180){

return 22.5;

}

if(dias <= 360){

return 20;

}

if(dias <= 720){

return 17.5;

}

return 15;

}

/* =========================
IOF
========================= */

function calcularIOF(dias){

if(!USAR_IOF){

return 0;

}

if(dias >= 30){

return 0;

}

const tabela = [

96,93,90,86,83,
80,76,73,70,66,
63,60,56,53,50,
46,43,40,36,33,
30,26,23,20,16,
13,10,6,3,0

];

return tabela[dias-1] || 0;

}

/* =========================
DIAS ÚTEIS
========================= */

function diasUteis(inicio,fim){

let total = 0;

let atual =
new Date(inicio);

while(atual <= fim){

const dia =
atual.getDay();

if(
dia !== 0 &&
dia !== 6
){

total++;

}

atual.setDate(
atual.getDate()+1
);

}

return total;

}

/* =========================
RENDIMENTO OFFLINE
========================= */

function aplicarRendimentosOffline(){

if(
!dados.investimentos.length
){

return;

}

const hoje =
new Date();

const hojeString =
hoje.toDateString();

if(
dados.ultimoDia ===
hojeString
){

return;

}

let totalLucro = 0;

dados.investimentos.forEach(inv=>{

const ultima =
new Date(
dados.ultimoDia || inv.data
);

const uteis =
diasUteis(
ultima,
hoje
);

for(
let i = 0;
i < uteis;
i++
){

const rendimento =
inv.valor *
taxaDia();

const diasCorridos =
Math.floor(
(
hoje -
new Date(inv.data)
)
/86400000
);

const ir =
calcularIR(
diasCorridos
);

const imposto =
rendimento *
(ir/100);

const liquido =
rendimento - imposto;

inv.valor += rendimento;

totalLucro += rendimento;

}

});

dados.patrimonio +=
totalLucro;

dados.ultimoDia =
hojeString;

salvarBanco();

}

/* =========================
NOVO INVESTIMENTO
========================= */

function novoInvestimento(){

const valor =
parseFloat(
document.getElementById(
"valor"
).value
);

const data =
document.getElementById(
"data"
).value;

const tipo =
document.getElementById(
"tipo"
).value;

if(!valor || !data){

return;

}

if(tipo === "deposito"){

let valorAtual =
valor;

const hoje =
new Date();

const inicio =
new Date(data);

inicio.setHours(
0,0,0,0
);

hoje.setHours(
0,0,0,0
);

const uteis =
diasUteis(
inicio,
hoje
);

let rendimentoBruto = 0;

for(
let i = 0;
i < uteis;
i++
){

const rendimento =
valorAtual *
taxaDia();

valorAtual +=
rendimento;

rendimentoBruto +=
rendimento;

}

const diasCorridos =
Math.floor(
(
hoje - inicio
)
/86400000
);

const ir =
calcularIR(
diasCorridos
);

const iof =
calcularIOF(
diasCorridos
);

const impostoIR =
rendimentoBruto *
(ir/100);

const impostoIOF =
rendimentoBruto *
(iof/100);

valorAtual -=
(
impostoIR +
impostoIOF
);

dados.patrimonio +=
valorAtual;

dados.investimentos.push({

valor:valorAtual,
data

});

dados.historico.unshift({

tipo:"+",
valor,
valorFinal:valorAtual,
data

});

}else{

dados.patrimonio -=
valor;

dados.historico.unshift({

tipo:"-",
valor,
data

});

}

salvarBanco();

render();

}

/* =========================
RENDIMENTO DIÁRIO
========================= */

function aplicarRendimentoDiario(){

const hoje =
new Date();

const hojeString =
hoje.toDateString();

if(
dados.ultimoDia ===
hojeString
){

return;

}

let totalHoje = 0;

dados.investimentos.forEach(inv=>{

const rendimento =
inv.valor *
taxaDia();

const dias =
Math.floor(
(
hoje -
new Date(inv.data)
)
/86400000
);

const ir =
calcularIR(
dias
);

const imposto =
rendimento *
(ir/100);

const liquido =
rendimento - imposto;

inv.valor += rendimento;

totalHoje += rendimento;

});

dados.patrimonio +=
totalHoje;

dados.ultimoDia =
hojeString;

salvarBanco();

}

/* =========================
DELETAR
========================= */

function deletarHistorico(index){

const item =
dados.historico[index];

if(!item){

return;

}

if(
!confirm(
"Deletar item?"
)
){

return;

}

if(item.tipo === "+"){

dados.patrimonio -=
(item.valorFinal || item.valor);

const investimentoIndex =
dados.investimentos.findIndex(inv=>

inv.data === item.data

);

if(
investimentoIndex !== -1
){

dados.investimentos.splice(
investimentoIndex,
1
);

}

}else{

dados.patrimonio +=
item.valor;

}

dados.historico.splice(
index,
1
);

salvarBanco();

render();

}

/* =========================
ATUALIZAR
========================= */

function atualizar(){

aplicarRendimentoDiario();

const agora =
new Date();

const meiaNoite =
new Date(
agora.getFullYear(),
agora.getMonth(),
agora.getDate()
);

const segundosHoje =

(
agora - meiaNoite
)
/1000;

const totalAplicado =

dados.historico
.filter(h=>h.tipo === "+")
.reduce(
(t,h)=> t + h.valor,
0
);

const rendimentoDia =

totalAplicado *
taxaDia();

const rendimentoSegundo =

rendimentoDia / 86400;

const rendimentoTempoReal =

rendimentoSegundo *
segundosHoje;

const lucroReal =

dados.patrimonio
-
totalAplicado;

document.getElementById(
"patrimonio"
).innerText =

moeda(
dados.patrimonio
);

document.getElementById(
"total"
).innerText =

moeda(
lucroReal
);

document.getElementById(
"tempoReal"
).innerText =

"R$ " +
ultra(
rendimentoTempoReal
);

document.getElementById(
"jurosTotalReal"
).innerText =

"R$ " +
ultra(
lucroReal +
rendimentoTempoReal
);

document.getElementById(
"segundo"
).innerText =

"R$ " +
ultra(
rendimentoSegundo
);

document.getElementById(
"minuto"
).innerText =

"R$ " +
ultra(
rendimentoSegundo*60
);

document.getElementById(
"hora"
).innerText =

"R$ " +
ultra(
rendimentoSegundo*3600
);

document.getElementById(
"dia"
).innerText =

"R$ " +
ultra(
rendimentoDia
);

document.getElementById(
"semana"
).innerText =

"R$ " +
ultra(
rendimentoDia*5
);

document.getElementById(
"mes"
).innerText =

"R$ " +
ultra(
rendimentoDia*21
);

document.getElementById(
"ano"
).innerText =

"R$ " +
ultra(
rendimentoDia*252
);

const horas =
23 - agora.getHours();

const minutos =
59 - agora.getMinutes();

const segundos =
59 - agora.getSeconds();

document.getElementById(
"proxima"
).innerText =

`Próxima atualização:
${horas}h ${minutos}m ${segundos}s`;

document.getElementById(
"barra"
).style.width =

(
segundosHoje / 86400
)
*
100 + "%";

}

/* =========================
HISTÓRICO
========================= */

function renderHistorico(){

const div =
document.getElementById(
"historico"
);

div.innerHTML = "";

dados.historico.forEach((h,index)=>{

div.innerHTML += `

<div class="item">

<div class="historico-topo">

<div>

<h3 style="
color:
${h.tipo === "+"
? "#4ade80"
: "#f87171"}
">

${h.tipo}
${moeda(h.valor)}

</h3>

<p>

${new Date(h.data)
.toLocaleString("pt-BR")}

</p>

</div>

<button
class="delete-btn"
onclick="
deletarHistorico(${index})
"
>

🗑

</button>

</div>

</div>

`;

});

}

/* =========================
CONFIG
========================= */

function salvarConfiguracoes(){

dados.config.casas =

parseInt(
document.getElementById(
"casas"
).value
);

dados.config.velocidade =

parseInt(
document.getElementById(
"velocidade"
).value
);

dados.config.mostrarGrafico =

document.getElementById(
"mostrarGrafico"
).value === "true";

dados.config.animacoes =

document.getElementById(
"animacoes"
).value === "true";

salvarBanco();

location.reload();

}

/* =========================
LIMPAR
========================= */

async function limparTudo(){

if(
confirm(
"Apagar tudo?"
)
){

await db.ref("dados")
.remove();

dados = {

patrimonio:0,
investimentos:[],
historico:[],
ultimoDia:"",

config:{
casas:8,
velocidade:100,
mostrarGrafico:true,
animacoes:true
}

};

location.reload();

}

}

/* =========================
BOTÕES
========================= */

document.getElementById(
"configBtn"
).onclick = ()=>{

const box =
document.getElementById(
"configBox"
);

box.style.display =

box.style.display ===
"block"
?
"none"
:
"block";

};

document.getElementById(
"toggleJuros"
).onclick = ()=>{

const extra =
document.getElementById(
"jurosExtras"
);

extra.style.display =

extra.style.display ===
"none"
?
"block"
:
"none";

};

/* =========================
GRÁFICO
========================= */

function criarGrafico(){

if(
!dados.config.mostrarGrafico
){

document.getElementById(
"graficoCard"
).style.display =
"none";

return;

}

const ctx =
document.getElementById(
"grafico"
);

if(grafico){

grafico.destroy();

}

grafico = new Chart(ctx,{

type:"line",

data:{

labels:[
"Inicial",
"Atual"
],

datasets:[{

label:"Patrimônio",

data:[
0,
dados.patrimonio
],

borderColor:"#4ade80",

backgroundColor:"#4ade8033",

tension:.4,

fill:true

}]

}

});

}

/* =========================
RENDER
========================= */

function render(){

renderHistorico();

atualizar();

criarGrafico();

}

/* =========================
INICIAR
========================= */

async function iniciar(){

await carregarBanco();

await atualizarCDI();

aplicarRendimentosOffline();

render();

setInterval(
atualizar,
dados.config.velocidade
);

}

iniciar();