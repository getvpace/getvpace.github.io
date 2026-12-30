"use strict";
const $ = s => document.querySelector(s);
const speed = $("#speed");
const presets = [...document.querySelectorAll(".presets button")];
function calculate(){
  const rate = Number(speed.value);
  const minutes = Math.round(600/rate)/10;
  $("#rate").textContent = rate + "×";
  $("#duration").textContent = minutes + " 分钟";
  $("#diff").textContent = rate === 1 ? "原速播放" : (rate > 1 ? "节省 " : "增加 ") + Math.round(Math.abs(60-minutes)*10)/10 + " 分钟";
  presets.forEach(btn=>btn.setAttribute("aria-pressed",parseFloat(btn.textContent)===rate));
}
speed.addEventListener("input",calculate);
presets.forEach(btn=>btn.onclick=()=>{speed.value=parseFloat(btn.textContent);calculate()});
const modes=[...document.querySelectorAll("#modes button")];
function selectMode(i){
  modes.forEach((btn,j)=>btn.setAttribute("aria-pressed",i===j));
  [...$("#instructions").children].forEach((p,j)=>p.hidden=j!==i);
}
modes.forEach((btn,i)=>btn.onclick=()=>selectMode(i));
selectMode(0);
function privacy(){ if(location.hash==="#privacy") $("#privacy").open=true }
window.addEventListener("hashchange",privacy);
privacy();
