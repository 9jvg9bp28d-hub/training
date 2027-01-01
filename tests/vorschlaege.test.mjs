// Ausführung: node tests/vorschlaege.test.mjs [pfad/zu/index.html]
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const file=process.argv[2]||fileURLToPath(new URL('../index.html',import.meta.url));
const html=fs.readFileSync(file,'utf8');
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.ok(scripts.length,'Kein Skript gefunden');
for(const s of scripts)new vm.Script(s);

function section(a,b){
  const i=html.indexOf(a),j=html.indexOf(b,i+a.length);
  assert.ok(i>=0&&j>i,'Abschnitt fehlt: '+a);
  return html.slice(i,j);
}
const ctx=vm.createContext({console,masseFromDraft:()=>({}),localStorage:{getItem(){return null;},setItem(){}}});
vm.runInContext(
  section('const LS_KEY','/* ---------- Körpermaße ---------- */').replace('const $=s=>document.querySelector(s);','const $=()=>null;')+
  section('function newDraft(){','/* ---------- Anzeige ---------- */')+
  section('function lastText(x){','function pics(x){')+
  section('function entryFromDraft(){','async function copyNow(text){')+
  section('function buildPayload(entry,text){','function shortcutURL(payload){')+
  '\nglobalThis.api={EX,setHistory(h){decrypted=h;store.history=[];store.draft=null;},get store(){return store;},newDraft,refreshSuggestions,lastEntry,lastText,entryFromDraft,buildText,buildPayload};',
  ctx
);
// Die folgenden Hilfen setzen den Tag des Entwurfs unabhängig vom aktuellen Datum.
vm.runInContext('globalThis.openDay=function(d,h){decrypted=JSON.parse(JSON.stringify(h));store={history:[],draft:{date:d,comment:"",ex:{}}};store.draft=newDraft();return store.draft;};',ctx);

const api=ctx.api;
const plain=x=>JSON.parse(JSON.stringify(x));
const set=(w,r)=>({w,r});
const ex=(...sets)=>({sets,note:''});
const empty=()=>ex(set(null,null),set(null,null));
const values=(d,id)=>plain(d.ex[id].sets.map(s=>[s.w,s.r]));
const X=id=>api.EX.find(x=>x.id===id);
function open(d,h){return ctx.openDay(d,h);}
function checkAll(d){for(const e of Object.values(d.ex))for(const s of e.sets){s.done=true;s.touched=true;}}
let count=0;
function test(name,fn){fn();count++;console.log('ok - '+name);}

const base=[
 {date:'2026-01-01',comment:'',ex:{
   A1:ex(set(12,10),set(12,10)),
   A2:ex(set(null,10),set(null,9)),
   C1:ex(set(30,10),set(28,9)),
   B2:ex(set(30,10),set(30,10)),
   FW:ex(set(30,40),set(30,40)),
   RU:ex(set(8,null))
 }},
 {date:'2026-01-03',comment:'',ex:{
   A1:ex(set(null,10),set(null,10)),
   A2:ex(set(null,11),set(null,10)),
   B2:ex(set(31,8),set(31,8)),
   FW:ex(set(30,null),set(30,null))
 }}
];

test('Ausgelassene Übung übernimmt ihre letzten vorhandenen Werte je Satz',()=>{
 const d=open('2026-01-05',base);
 assert.deepEqual(values(d,'C1'),[[30,10],[28,9]]);
 assert.match(api.lastText(X('C1')),/Vorschlag von 01\.01\./);
});
test('Normale Übungen und absichtlich leere Einzelwerte bleiben unverändert',()=>{
 const d=open('2026-01-05',base);
 assert.deepEqual(values(d,'B2'),[[31,8],[31,8]]);
 assert.deepEqual(values(d,'A1'),[[null,10],[null,10]]);
 assert.deepEqual(values(d,'A2'),[[null,11],[null,10]]);
 assert.deepEqual(values(d,'FW'),[[30,null],[30,null]]);
 assert.deepEqual(values(d,'RU'),[[8,null]]);
});
test('Wiederholt gespeicherte leere Sätze verdecken ältere Werte nicht',()=>{
 const h=plain(base);
 h.push({date:'2026-01-05',ex:{C1:empty()}},{date:'2026-01-07',ex:{C1:empty()}});
 const d=open('2026-01-09',h);
 assert.deepEqual(values(d,'C1'),[[30,10],[28,9]]);
 assert.match(api.lastText(X('C1')),/keine Werte.*01\.01\./);
 d.ex.C1.note='anstrengend';
 checkAll(d);
 const {entry}=api.entryFromDraft();
 const text=api.buildText(entry);
 assert.ok(text.split("\n").includes('RDL 10 (30 kg)/9 (28 kg) -> anstrengend'),text);
 assert.deepEqual(plain(api.buildPayload(entry,text).x.find(x=>x[0]==='C1')),['C1',[[30,10],[28,9]],'anstrengend']);
 assert.deepEqual(plain(h[3].ex.C1),empty());
});
test('Gleichmäßige Werte ergeben die übliche Protokollzeile',()=>{
 const h=[{date:'2026-01-01',ex:{C1:ex(set(30,10),set(30,10))}},{date:'2026-01-03',ex:{C1:empty()}}];
 const d=open('2026-01-05',h);checkAll(d);d.ex.C1.note='anstrengend';
 assert.match(api.buildText(api.entryFromDraft().entry),/^RDL 10\/10, 30 -> anstrengend$/m);
});
test('Einzelner leerer Satz und Nullwerte',()=>{
 const d=open('2026-01-05',[
  {date:'2026-01-01',ex:{C1:ex(set(30,10),set(28,9)),A1:ex(set(10,10),set(10,10))}},
  {date:'2026-01-03',ex:{C1:ex(set(null,null),set(27,8)),A1:ex(set(0,null),set(0,0))}}
 ]);
 assert.deepEqual(values(d,'C1'),[[30,10],[27,8]]);
 assert.deepEqual(values(d,'A1'),[[0,null],[0,0]]);
});
test('Zusätzlicher Satz übernimmt vorhandenen Wert, wenn frühere Einheit weniger Sätze hatte',()=>{
 const d=open('2026-01-05',[
  {date:'2026-01-01',ex:{C1:ex(set(20,12))}},
  {date:'2026-01-03',ex:{C1:empty()}}
 ]);
 assert.deepEqual(values(d,'C1'),[[20,12],[20,12]]);
});
test('Kein Verlauf bleibt leer; ausgewähltes älteres Protokoll nutzt nichts Späteres',()=>{
 let d=open('2026-01-05',[]);
 assert.deepEqual(values(d,'C1'),[[null,null],[null,null]]);
 const h=plain(base);
 h.push({date:'2026-01-05',ex:{C1:ex(set(40,5),set(40,5))}});
 d=open('2026-01-09',h);
 assert.deepEqual(values(d,'C1'),[[40,5],[40,5]]);
 d.srcDate='2026-01-03';api.refreshSuggestions(true);
 assert.deepEqual(values(api.store.draft,'C1'),[[30,10],[28,9]]);
});
test('Bestehender Entwurf wird aktualisiert, manuelle Eingaben bleiben',()=>{
 const h=plain(base);h.push({date:'2026-01-05',ex:{C1:empty()}});
 const d=open('2026-01-07',h);
 d.ex.C1={sets:[{w:null,r:null,done:false,touched:false},{w:null,r:null,done:false,touched:false}],note:'Testnotiz',noteTouched:true,noteV:2};
 d.ex.B2.sets[0]={w:25,r:7,done:true,touched:true};
 api.refreshSuggestions();
 assert.deepEqual(values(api.store.draft,'C1'),[[30,10],[28,9]]);
 assert.equal(api.store.draft.ex.C1.note,'Testnotiz');
 assert.deepEqual(values(api.store.draft,'B2')[0],[25,7]);
});
console.log(count+' Tests erfolgreich');
