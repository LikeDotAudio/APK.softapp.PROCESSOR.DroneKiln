// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
(function(){
"use strict";

/* The DSP core lives in kiln-dsp.js (a classic script, so the page still runs from disk; the tests load the same file). */
var FFT=KilnDSP.FFT, Stretcher=KilnDSP.Stretcher, keyOf=KilnDSP.keyOf, tempoOf=KilnDSP.tempoOf, pcOfHz=KilnDSP.pcOfHz, PC=KilnDSP.PC;

/* ============================ UI ============================ */
var $=function(id){return document.getElementById(id);};
var drop=$("drop"), fileIn=$("file"), msgEl=$("msg");
var loadedBox=$("loaded"), nameEl=$("srcName"), statsEl=$("srcStats");
var srcDurEl=$("srcDur"), outDurEl=$("outDur");
var waveC=$("wave"), specC=$("spec"), dotEl=$("dot"), stageEl=$("stageState");
var playBtn=$("play"), recBtn=$("rec"), recMeta=$("recMeta");
var sStretch=$("stretch"), sSmear=$("smear"), sWin=$("win"), sGain=$("gain");
var vStretch=$("stretchV"), vSmear=$("smearV"), vWin=$("winV");

var ctx=null, node=null, engine=null, analyser=null, gainNode=null, limiter=null;
var streamDest=null, recorder=null, chunks=[], recBytes=0, recStart=0, recTimer=null, recFmt=null;
var downloads=null;
var buffer=null, playing=false;
var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function say(t){msgEl.textContent=t||""; if(t===""||t==null) clearProblem();}
var problemEl=$("problem");
function clearProblem(){if(problemEl) problemEl.textContent="";}
/* what happened / why / do this, inline under the source panel (apk-softapp.js) */
function problem(code,opts){
  opts=opts||{};
  if(window.APKSoftapp){opts.into=problemEl;APKSoftapp.showProblem(code,opts);say(" ");}
  else say((opts.detail||code)+((opts.fix&&opts.fix[0])?" — "+opts.fix[0]:""));
}
if(window.APKSoftapp) APKSoftapp.describe({
  name:"Drone Kiln",
  does:"Paulstretch in the browser: stretches a song into a standing drone and measures source and drone with the same assay.",
  inputs:[
    {name:"Audio file",from:"Choose a file / Replace, or drop it on the page (WAV, MP3, M4A, FLAC, OGG) — decoded locally, never uploaded",kind:"file"},
    {name:"Demo phrase",from:"Use the demo phrase — a D minor 9 figure synthesised offline in the page"}
  ],
  outputs:[
    {name:"Drone audio",to:"the speakers (Web Audio), at the Level slider"},
    {name:"Assay",to:"the Assay table and pitch-class bars: source measured on load, drone measured live"},
    {name:"Recorded take",to:"a .webm/.mp4 download (only where the host offers downloads; Record take button)",kind:"file"}
  ],
  controls:[
    {name:"Stretch",how:"slider — how far apart the windows are laid down"},
    {name:"Smear",how:"slider — how much each bin's phase is scrambled"},
    {name:"Window",how:"slider — slice length"},
    {name:"Play / Stop",how:"button — starts and stops the kiln"},
    {name:"Level",how:"slider — output gain"},
    {name:"Waveform",how:"click — moves the stretch head"},
    {name:"Record take / Stop & save",how:"button — records the drone and offers the file"}
  ],
  problems:["file_unreadable","unsupported_browser","save_failed","script_error"]
});
function fmt(sec){
  sec=Math.max(0,Math.round(sec));
  var h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), s=sec%60;
  return h ? h+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")
           : m+":"+String(s).padStart(2,"0");
}
/* log-mapped sliders */
function logMap(t,lo,hi){return lo*Math.pow(hi/lo,t);}
function logInv(v,lo,hi){return Math.log(v/lo)/Math.log(hi/lo);}
var STRETCH_LO=2, STRETCH_HI=128, WIN_LO=0.03, WIN_HI=2.0;

function readStretch(){return logMap(parseFloat(sStretch.value),STRETCH_LO,STRETCH_HI);}
function readWin(){return logMap(parseFloat(sWin.value),WIN_LO,WIN_HI);}

function refreshLabels(){
  var st=readStretch();
  vStretch.textContent=(st<10?st.toFixed(1):Math.round(st))+"×";
  vSmear.textContent=parseFloat(sSmear.value).toFixed(2);
  var w=engine?engine.actualWindow():readWin();
  vWin.textContent=w.toFixed(3)+" s";
  if(buffer){
    srcDurEl.textContent=fmt(buffer.duration);
    outDurEl.textContent=fmt(buffer.duration*st);
  }
  renderFacts();
}

/* ---------- theme-aware colour ramp ---------- */
var ramp=[];
function readRamp(){
  var cs=getComputedStyle(document.documentElement);
  ramp=["--spec-0","--spec-1","--spec-2","--spec-3","--spec-4"].map(function(k){
    return parseColor(cs.getPropertyValue(k).trim());
  });
}
function parseColor(c){
  var d=document.createElement("canvas").getContext("2d");
  d.fillStyle="#000"; d.fillStyle=c;
  var hex=d.fillStyle;
  if(hex[0]==="#") return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
  var m=hex.match(/\d+/g); return [ +m[0], +m[1], +m[2] ];
}
function rampAt(v){
  v=Math.max(0,Math.min(1,v))*(ramp.length-1);
  var i=Math.min(ramp.length-2,Math.floor(v)), f=v-i;
  var a=ramp[i], b=ramp[i+1];
  return "rgb("+Math.round(a[0]+(b[0]-a[0])*f)+","+Math.round(a[1]+(b[1]-a[1])*f)+","+Math.round(a[2]+(b[2]-a[2])*f)+")";
}
readRamp();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){setTimeout(function(){readRamp();paintWave();clearSpec();},60);});
new MutationObserver(function(){readRamp();paintWave();clearSpec();})
  .observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});

/* ---------- canvas sizing ---------- */
function fit(c){
  var dpr=Math.min(2,window.devicePixelRatio||1);
  var r=c.getBoundingClientRect();
  var w=Math.max(1,Math.round(r.width*dpr)), h=Math.max(1,Math.round(r.height*dpr));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;return true;}
  return false;
}
function clearSpec(){
  fit(specC);
  var g=specC.getContext("2d");
  g.fillStyle=rampAt(0); g.fillRect(0,0,specC.width,specC.height);
}
clearSpec();

/* ---------- source waveform ---------- */
var peaks=null;
function buildPeaks(){
  if(!buffer){peaks=null;return;}
  var n=1200, d=buffer.getChannelData(0), step=Math.max(1,Math.floor(d.length/n));
  peaks=new Float32Array(n);
  for(var i=0;i<n;i++){
    var s=i*step, e=Math.min(d.length,s+step), m=0;
    for(var j=s;j<e;j+=Math.max(1,(e-s)>>7|0)){var a=Math.abs(d[j]); if(a>m)m=a;}
    peaks[i]=m;
  }
}
function paintWave(){
  if(!peaks) return;
  fit(waveC);
  var g=waveC.getContext("2d"), W=waveC.width, H=waveC.height, mid=H/2;
  var cs=getComputedStyle(document.documentElement);
  g.fillStyle=cs.getPropertyValue("--panel-2").trim(); g.fillRect(0,0,W,H);
  g.fillStyle=cs.getPropertyValue("--faint").trim();
  var bw=W/peaks.length;
  for(var i=0;i<peaks.length;i++){
    var h=Math.max(1,peaks[i]*mid*0.94);
    g.fillRect(i*bw,mid-h,Math.max(1,bw*0.8),h*2);
  }
  if(engine){
    var x=(engine.pos/engine.len)*W;
    g.fillStyle=cs.getPropertyValue("--rose").trim();
    g.fillRect(x-1,0,2.5,H);
  }
}
waveC.addEventListener("click",function(e){
  if(!engine) return;
  var r=waveC.getBoundingClientRect();
  var frac=(e.clientX-r.left)/r.width;
  engine.seek(frac);
  kilnSend("seek",frac);
  paintWave();
});
window.addEventListener("resize",function(){paintWave();clearSpec();});

/* ---------- spectrogram ---------- */
var freqData=null, lastCol=0;
function drawFrame(){
  if(!playing) return;
  requestAnimationFrame(drawFrame);
  if(!analyser) return;
  analyser.getByteFrequencyData(freqData);
  fit(specC);
  var g=specC.getContext("2d"), W=specC.width, H=specC.height;
  var dpr=Math.min(2,window.devicePixelRatio||1);

  if(reduce){
    // static bar spectrum, no horizontal motion
    var now=performance.now();
    if(now-lastCol<70) return; lastCol=now;
    g.fillStyle=rampAt(0); g.fillRect(0,0,W,H);
    var bars=96, bw=W/bars;
    for(var b=0;b<bars;b++){
      var f=b/bars, idx=binFor(f), v=freqData[idx]/255;
      var h=Math.pow(v,0.8)*H;
      g.fillStyle=rampAt(0.15+v*0.85);
      g.fillRect(b*bw,H-h,Math.max(1,bw-dpr),h);
    }
    return;
  }
  var col=Math.max(1,Math.round(1.5*dpr));
  g.drawImage(specC,-col,0);
  for(var y=0;y<H;y++){
    var f=1-(y/H);                       // top = high frequency
    var v=freqData[binFor(f)]/255;
    g.fillStyle=rampAt(Math.pow(v,0.85));
    g.fillRect(W-col,y,col,1);
  }
}
function binFor(f){
  if(!analyser) return 0;
  var nyq=ctx.sampleRate/2, bins=analyser.frequencyBinCount;
  var hz=30*Math.pow(nyq/30,f);          // log frequency axis
  return Math.min(bins-1,Math.max(0,Math.round(hz/nyq*bins)));
}

/* ---------- audio graph ---------- */
function ensureCtx(){
  if(ctx) return;
  ctx=new (window.AudioContext||window.webkitAudioContext)();
  analyser=ctx.createAnalyser();
  analyser.fftSize=2048; analyser.smoothingTimeConstant=0.75;
  freqData=new Uint8Array(analyser.frequencyBinCount);
  anL=ctx.createAnalyser(); anR=ctx.createAnalyser();
  anL.fftSize=ASSAY_N; anR.fftSize=ASSAY_N;
  anL.smoothingTimeConstant=0; anR.smoothingTimeConstant=0;
  tdL=new Float32Array(ASSAY_N); tdR=new Float32Array(ASSAY_N);
  buildMeter(ctx.sampleRate);
  gainNode=ctx.createGain(); gainNode.gain.value=parseFloat(sGain.value);
  limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-2; limiter.knee.value=0; limiter.ratio.value=20;
  limiter.attack.value=0.003; limiter.release.value=0.25;
  gainNode.connect(limiter);
  limiter.connect(analyser);
  analyser.connect(ctx.destination);
  splitter=ctx.createChannelSplitter(2);
  limiter.connect(splitter);
  splitter.connect(anL,0); splitter.connect(anR,1);
  if(ctx.createMediaStreamDestination){
    streamDest=ctx.createMediaStreamDestination();
    limiter.connect(streamDest);
  }
}
/* ---------- the kiln, off the main thread ----------
   The stretcher runs in an AudioWorklet, on the render thread, with its own
   copy of the source. It used to run in a ScriptProcessor, whose callback is on
   THIS thread: a spectrogram frame, a GC pause or a slider drag landed in the
   same queue as the next 4096 samples, and the drone glitched while the page
   froze. The engine object on this side stays as the mirror the UI reads —
   window size, read head — and every change to it is posted across.

   The worklet module is built from the same FFT and Stretcher source above, so
   there is one kiln and not two. A page served from a context with no
   AudioWorklet (plain http off localhost) falls back to the ScriptProcessor
   rather than making no sound. PLAN-3315.01. */
var kilnReady=null;
function kilnModule(){
  var src=[
    "var FFT="+FFT.toString()+";",
    "FFT.prototype.transform="+FFT.prototype.transform.toString()+";",
    "var Stretcher="+Stretcher.toString()+";",
    ["setWindow","actualWindow","seek","grain","pull"].map(function(k){
      return "Stretcher.prototype."+k+"="+Stretcher.prototype[k].toString()+";";
    }).join("\n"),
    "class KilnProcessor extends AudioWorkletProcessor{",
    "  constructor(){super();this.engine=null;this.blocks=0;var self=this;",
    "    this.port.onmessage=function(e){var m=e.data;",
    "      if(m.cmd==='load'){",
    "        var chans=m.channels;",
    "        self.engine=new Stretcher(m.sr,{numberOfChannels:chans.length,length:m.len,getChannelData:function(c){return chans[c];}});",
    "        self.engine.stretch=m.stretch;self.engine.smear=m.smear;self.engine.setWindow(m.win);",
    "        if(m.pos) self.engine.pos=m.pos;",
    "      } else if(self.engine){",
    "        if(m.cmd==='stretch') self.engine.stretch=m.value;",
    "        else if(m.cmd==='smear') self.engine.smear=m.value;",
    "        else if(m.cmd==='win') self.engine.setWindow(m.value);",
    "        else if(m.cmd==='seek') self.engine.seek(m.value);",
    "      }",
    "    };",
    "  }",
    "  process(inputs,outputs){",
    "    var out=outputs[0];",
    "    try{",
    "      if(this.engine) this.engine.pull(out,out[0].length);",
    "      else for(var c=0;c<out.length;c++) out[c].fill(0);",
    "      for(var c2=0;c2<out.length;c2++){var ch=out[c2];for(var i=0;i<ch.length;i++){if(!Number.isFinite(ch[i]))ch[i]=0;}}",
    "    }catch(err){for(var c3=0;c3<out.length;c3++) out[c3].fill(0);}",
    "    if(this.engine && ++this.blocks%16===0) this.port.postMessage({pos:this.engine.pos});",
    "    return true;",
    "  }",
    "}",
    "registerProcessor('drone-kiln',KilnProcessor);"
  ].join("\n");
  return URL.createObjectURL(new Blob([src],{type:"application/javascript"}));
}
function kilnSend(cmd,value){
  if(node&&node.port) node.port.postMessage({cmd:cmd,value:value});
}
function kilnLoad(){
  if(!node||!node.port||!engine) return;
  var chans=[];
  for(var c=0;c<engine.ch;c++) chans.push(new Float32Array(engine.src[c]));
  node.port.postMessage({cmd:"load",sr:engine.sr,len:engine.len,channels:chans,
    stretch:engine.stretch,smear:engine.smear,win:engine.actualWindow(),pos:engine.pos},
    chans.map(function(a){return a.buffer;}));
}
function makeScriptNode(){
  var sp=ctx.createScriptProcessor(4096,0,2);
  sp.onaudioprocess=function(ev){
    var o=ev.outputBuffer;
    var outs=[o.getChannelData(0),o.getChannelData(1)];
    if(engine) engine.pull(outs,o.length);
    else {outs[0].fill(0);outs[1].fill(0);}
  };
  return sp;
}
function start(){
  ensureCtx();
  if(ctx.state==="suspended") ctx.resume();
  if(!node){
    if(ctx.audioWorklet&&window.AudioWorkletNode){
      if(!kilnReady) kilnReady=ctx.audioWorklet.addModule(kilnModule());
      kilnReady.then(function(){
        if(!playing||node) return;
        node=new AudioWorkletNode(ctx,"drone-kiln",{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});
        node.port.onmessage=function(e){if(engine&&e.data&&typeof e.data.pos==="number") engine.pos=e.data.pos;};
        node.onprocessorerror=function(){stop();problem("script_error",{subject:"Audio thread",detail:"The kiln stopped on the audio thread.",
          fix:["Press Play to start it again; if it keeps stopping, lower Window (shorter slices cost less CPU)."],onRetry:start});};
        kilnLoad();
        node.connect(gainNode);
      }).catch(function(){
        if(!playing||node) return;
        node=makeScriptNode();
        node.connect(gainNode);
      });
    } else {
      node=makeScriptNode();
      node.connect(gainNode);
    }
  }
  playing=true;
  playBtn.textContent="Stop";
  dotEl.classList.add("live");
  stageEl.textContent="stretching";
  requestAnimationFrame(drawFrame);
  tickHead();
  startMeter();
}
function stop(){
  playing=false;
  playBtn.textContent="Play";
  dotEl.classList.remove("live");
  stageEl.textContent="idle";
  stopMeter();
  if(node){node.disconnect();if(node.port)node.port.onmessage=null;node.onaudioprocess=null;node=null;}
  if(recorder&&recorder.state==="recording") toggleRec();
}
var headTimer=null;
function tickHead(){
  clearInterval(headTimer);
  headTimer=setInterval(function(){
    if(!playing){clearInterval(headTimer);return;}
    paintWave();
  },250);
}
playBtn.addEventListener("click",function(){playing?stop():start();});

/* ---------- parameters ---------- */
sStretch.addEventListener("input",function(){if(engine){engine.stretch=readStretch();kilnSend("stretch",engine.stretch);}refreshLabels();});
sSmear.addEventListener("input",function(){if(engine){engine.smear=parseFloat(sSmear.value);kilnSend("smear",engine.smear);}refreshLabels();});
sWin.addEventListener("input",function(){
  if(engine){engine.setWindow(readWin());kilnSend("win",readWin());}
  refreshLabels();
});
sGain.addEventListener("input",function(){if(gainNode)gainNode.gain.value=parseFloat(sGain.value);});

/* ---------- loading ---------- */
function enable(){
  [sStretch,sSmear,sWin,sGain,playBtn].forEach(function(el){el.disabled=false;});
}
function adopt(buf,label,extra){
  buffer=buf;
  ensureCtx();
  engine=new Stretcher(ctx.sampleRate,buf);
  engine.stretch=readStretch();
  engine.smear=parseFloat(sSmear.value);
  engine.setWindow(readWin());
  kilnLoad();
  nameEl.textContent=label;
  statsEl.innerHTML="<b>"+Math.round(buf.sampleRate/100)/10+" kHz</b> · <b>"+
    (buf.numberOfChannels>1?"stereo":"mono")+"</b>"+(extra?" · "+extra:"");
  loadedBox.classList.add("on");
  drop.classList.add("hidden");
  buildPeaks(); paintWave(); refreshLabels(); enable(); say("");
  startAssay(buf);
}
function loadFile(f){
  if(!f) return;
  say("Decoding " + f.name + "…");
  ensureCtx();
  f.arrayBuffer().then(function(ab){
    return ctx.decodeAudioData(ab);
  }).then(function(buf){
    if(playing) stop();
    adopt(buf,f.name,(f.size/1048576).toFixed(1)+" MB");
  }).catch(function(err){
    problem("file_unreadable",{subject:f.name,detail:"The browser could not decode it"+(err&&err.message?": "+err.message:"."),
      fix:["Try WAV, MP3, M4A, FLAC or OGG — or convert the file to WAV and drop it again."]});
  });
}
$("pick").addEventListener("click",function(){fileIn.click();});
$("replace").addEventListener("click",function(){fileIn.click();});
fileIn.addEventListener("change",function(){loadFile(fileIn.files[0]);fileIn.value="";});
["dragenter","dragover"].forEach(function(t){
  drop.addEventListener(t,function(e){e.preventDefault();drop.classList.add("over");});
});
["dragleave","drop"].forEach(function(t){
  drop.addEventListener(t,function(e){e.preventDefault();drop.classList.remove("over");});
});
drop.addEventListener("drop",function(e){
  if(e.dataTransfer&&e.dataTransfer.files.length) loadFile(e.dataTransfer.files[0]);
});
document.addEventListener("dragover",function(e){e.preventDefault();});
document.addEventListener("drop",function(e){
  e.preventDefault();
  if(e.dataTransfer&&e.dataTransfer.files.length) loadFile(e.dataTransfer.files[0]);
});

/* ---------- demo phrase: a short Dm9 figure, rendered offline ---------- */
$("demo").addEventListener("click",function(){
  ensureCtx();
  say("Building the demo phrase…");
  var sr=ctx.sampleRate, dur=7;
  var oc=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(2,Math.ceil(sr*dur),sr);
  var master=oc.createGain(); master.gain.value=0.5; master.connect(oc.destination);
  var notes=KilnDSP.DEMO_NOTES;
  notes.forEach(function(nt,i){
    for(var h=1;h<=3;h++){
      var o=oc.createOscillator(), g=oc.createGain(), p=oc.createStereoPanner?oc.createStereoPanner():null;
      o.type = h===1 ? "triangle" : "sine";
      o.frequency.value=nt[0]*h*(1+(h-1)*0.0015);
      var amp=0.34/(h*h);
      g.gain.setValueAtTime(0,nt[1]);
      g.gain.linearRampToValueAtTime(amp,nt[1]+0.012);
      g.gain.exponentialRampToValueAtTime(0.0007,nt[1]+nt[2]);
      o.connect(g);
      if(p){p.pan.value=((i%3)-1)*0.35;g.connect(p);p.connect(master);}
      else g.connect(master);
      o.start(nt[1]); o.stop(Math.min(dur,nt[1]+nt[2]+0.05));
    }
  });
  oc.startRendering().then(function(buf){
    if(playing) stop();
    adopt(buf,"Demo phrase — D minor 9","synthesised here");
  }).catch(function(err){
    problem("unsupported_browser",{subject:"Demo phrase",detail:"Offline rendering failed"+(err&&err.message?": "+err.message:"."),
      fix:["Drop an audio file instead, or open the kiln in a current Chrome, Edge, Firefox or Safari."]});
  });
});

/* ---------- recording a take ---------- */
var FORMATS=[
  ["audio/webm;codecs=opus","webm"],["audio/webm","webm"],
  ["audio/mp4;codecs=mp4a.40.2","mp4"],["audio/mp4","mp4"]
];
var MAX_BYTES=15.4*1024*1024;

if(window.claude&&typeof window.claude.use==="function"){
  window.claude.use("downloads").then(function(d){
    if(!d) return;
    if(typeof MediaRecorder==="undefined") return;
    for(var i=0;i<FORMATS.length;i++){
      if(MediaRecorder.isTypeSupported(FORMATS[i][0])){recFmt=FORMATS[i];break;}
    }
    if(!recFmt) return;
    downloads=d;
    recBtn.classList.remove("hidden");
    recMeta.classList.remove("hidden");
  }).catch(function(){});
}

function toggleRec(){
  if(!downloads) return;
  if(recorder&&recorder.state==="recording"){
    recorder.stop();
    return;
  }
  if(!playing) start();
  if(!streamDest){problem("unsupported_browser",{subject:"Record take",detail:"Recording is not available in this browser."});return;}
  chunks=[]; recBytes=0; recStart=performance.now();
  recorder=new MediaRecorder(streamDest.stream,{mimeType:recFmt[0],audioBitsPerSecond:128000});
  recorder.ondataavailable=function(e){
    if(!e.data||!e.data.size) return;
    chunks.push(e.data); recBytes+=e.data.size;
    if(recBytes>=MAX_BYTES && recorder.state==="recording") recorder.stop();
  };
  recorder.onstop=function(){
    clearInterval(recTimer);
    recBtn.setAttribute("aria-pressed","false");
    recBtn.textContent="Record take";
    recMeta.classList.remove("hot");
    var blob=new Blob(chunks,{type:recFmt[0]});
    if(!blob.size){say("Nothing was captured.");return;}
    var st=readStretch();
    var fn="drone-"+(st<10?st.toFixed(1):Math.round(st))+"x."+recFmt[1];
    say("Offering "+fn+" ("+(blob.size/1048576).toFixed(1)+" MB)…");
    downloads.save({filename:fn,data:blob}).then(function(){
      say("Saved "+fn+".");
    }).catch(function(err){
      var code=err&&err.code;
      if(code==="declined") say("Save cancelled — the take is gone.");
      else if(code==="too_large") problem("save_failed",{subject:fn,detail:"That take is over 16 MB.",fix:["Record a shorter take (it stops itself near 15 MB)."]});
      else problem("save_failed",{subject:fn,detail:"The file could not be saved"+(err&&err.message?": "+err.message:".")});
    });
  };
  recorder.start(1000);
  recBtn.setAttribute("aria-pressed","true");
  recBtn.textContent="Stop & save";
  recMeta.classList.add("hot");
  recTimer=setInterval(function(){
    var s=(performance.now()-recStart)/1000;
    recMeta.textContent=fmt(s)+" · "+(recBytes/1048576).toFixed(1)+" MB";
  },400);
}
recBtn.addEventListener("click",toggleRec);

/* ============================ Assay ============================ */
/* Measures the source once on load, and the drone live while it plays,
   using the same set of measures so the two columns are comparable.     */

var assayState=$("assayState"), verdictEl=$("verdict");
var mrows=$("mrows"), chromaBars=$("chromaBars"), factsEl=$("facts");

var ASSAY_N=2048;
var anL=null, anR=null, splitter=null, tdL=null, tdR=null;
var mFFT=null, mRe=null, mIm=null, mHan=null, mPC=null, mHz=null;
var srcA=null, droneA=null, assayJob=null;
var droneChroma=new Float64Array(12), dronePeakHold=0, meterTimer=null;


var METRICS=[
  {k:"peak",  label:"Peak",               note:"loudest single sample"},
  {k:"rms",   label:"RMS level",          note:"average energy"},
  {k:"crest", label:"Crest factor",       note:"how far peaks sit above the average"},
  {k:"cent",  label:"Spectral centroid",  note:"where the brightness sits"},
  {k:"flat",  label:"Spectral flatness",  note:"pure tone (0) to noise (1)"},
  {k:"corr",  label:"Stereo correlation", note:"mono (+1) to fully decorrelated (0)"},
  {k:"tempo", label:"Tempo",              note:"pulse found in the onset envelope"},
  {k:"key",   label:"Key",                note:"pitch-class profile against key templates"}
];

function dbOf(x){return x>1e-9 ? 20*Math.log10(x) : -Infinity;}
function dbTxt(x){return isFinite(x) ? x.toFixed(1)+" dBFS" : "−∞";}
function hzTxt(f){
  if(!isFinite(f)||f<=0) return "—";
  return f>=1000 ? (f/1000).toFixed(2)+" kHz" : Math.round(f)+" Hz";
}
function signed(x,d){return (x>=0?"+":"−")+Math.abs(x).toFixed(d);}
function flatTxt(v){
  if(!isFinite(v)) return "—";
  return v>=0.01 ? v.toFixed(3) : v.toPrecision(2);
}
function buildMeter(sr){
  var N=ASSAY_N, half=N>>1, i;
  mFFT=new FFT(N);
  mRe=new Float64Array(N); mIm=new Float64Array(N);
  mHan=new Float64Array(N);
  for(i=0;i<N;i++) mHan[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
  mPC=new Int8Array(half); mHz=new Float64Array(half);
  for(i=0;i<half;i++){ mHz[i]=i*sr/N; mPC[i]=pcOfHz(mHz[i]); }
}

/* ---------- source pass ---------- */
function startAssay(buf){
  if(assayJob) assayJob.cancel=true;
  srcA=null; droneA=null; dronePeakHold=0; droneChroma.fill(0);
  renderAssay();

  var job={cancel:false}; assayJob=job;
  var sr=buf.sampleRate, len=buf.length;
  var L=buf.getChannelData(0);
  var R=buf.numberOfChannels>1?buf.getChannelData(1):null;
  var i,a,b;

  assayState.textContent="measuring · 0%";

  /* pass 1 — time domain */
  var peak=0,sq=0,sll=0,srr=0,slr=0;
  for(i=0;i<len;i++){
    a=L[i]; b=R?R[i]:a;
    var mo=(a+b)*0.5, aa=a<0?-a:a;
    if(aa>peak) peak=aa;
    if(R){var bb=b<0?-b:b; if(bb>peak) peak=bb;}
    sq+=mo*mo; sll+=a*a; srr+=b*b; slr+=a*b;
  }
  var rms=Math.sqrt(sq/Math.max(1,len));
  var corr = R ? ((sll>0&&srr>0)?slr/Math.sqrt(sll*srr):0) : 1;

  /* pass 2 — STFT, sliced across frames so the page stays responsive */
  var N=ASSAY_N;
  while(N>256 && N*2>len) N>>=1;
  var hop=N>>1;
  var nf=Math.max(1,Math.floor((len-N)/hop)+1);
  var capped=false;
  if(nf>9000){ hop=Math.ceil((len-N)/9000); nf=Math.floor((len-N)/hop)+1; capped=true; }
  var frameRate=sr/hop, half=N>>1;

  var fft=new FFT(N), re=new Float64Array(N), im=new Float64Array(N);
  var han=new Float64Array(N);
  for(i=0;i<N;i++) han[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
  var pcTab=new Int8Array(half);
  for(i=0;i<half;i++) pcTab[i]=pcOfHz(i*sr/N);

  var mag=new Float64Array(half), prev=new Float64Array(half);
  var flux=new Float32Array(nf), chroma=new Float64Array(12);
  var cenN=0,cenD=0,flatS=0,flatW=0,fi=0;

  function step(){
    if(job.cancel) return;
    var t0=performance.now(),k;
    while(fi<nf && performance.now()-t0<11){
      var off=fi*hop;
      for(i=0;i<N;i++){
        var pp=off+i;
        var v = pp<len ? (R?(L[pp]+R[pp])*0.5:L[pp]) : 0;
        re[i]=v*han[i]; im[i]=0;
      }
      fft.transform(re,im);
      var e=0,cn=0,lg=0;
      for(k=1;k<half;k++){
        var mg=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
        mag[k]=mg; e+=mg; cn+=(k*sr/N)*mg; lg+=Math.log(mg+1e-12);
      }
      var fl=0;
      for(k=1;k<half;k++){var d=mag[k]-prev[k]; if(d>0) fl+=d;}
      flux[fi]=fl;
      if(e>0){
        cenN+=cn; cenD+=e;
        var am=e/(half-1), gm=Math.exp(lg/(half-1));
        flatS+=(am>0?gm/am:0)*e; flatW+=e;
        for(k=1;k<half;k++){var pc=pcTab[k]; if(pc>=0) chroma[pc]+=mag[k];}
      }
      prev.set(mag);
      fi++;
    }
    if(fi<nf){
      assayState.textContent="measuring · "+Math.round(fi/nf*100)+"%";
      requestAnimationFrame(step);
      return;
    }
    var t=tempoOf(flux,frameRate);
    srcA={
      peak:dbOf(peak), rms:dbOf(rms), crest:dbOf(peak)-dbOf(rms),
      cent: cenD>0?cenN/cenD:NaN,
      flat: flatW>0?flatS/flatW:NaN,
      corr: corr, stereo: !!R,
      tempo: t, key: keyOf(chroma), chroma: chroma,
      frames: nf, frameRate: frameRate, capped: capped,
      dur: buf.duration
    };
    assayJob=null;
    assayState.textContent=nf+" frames · "+(hop/sr*1000).toFixed(0)+" ms hop"+(capped?" (thinned)":"");
    renderAssay();
  }
  requestAnimationFrame(step);
}

/* ---------- live drone pass ---------- */
function startMeter(){
  stopMeter();
  meterTimer=setInterval(meter,260);
  meter();
}
function stopMeter(){
  if(meterTimer){clearInterval(meterTimer);meterTimer=null;}
}
function meter(){
  if(!anL||!anR||!mFFT) return;
  anL.getFloatTimeDomainData(tdL);
  anR.getFloatTimeDomainData(tdR);
  var n=tdL.length,i,k,pk=0,sq=0,sll=0,srr=0,slr=0;
  for(i=0;i<n;i++){
    var a=tdL[i], b=tdR[i], mo=(a+b)*0.5;
    var aa=a<0?-a:a, bb=b<0?-b:b;
    if(aa>pk) pk=aa;
    if(bb>pk) pk=bb;
    sq+=mo*mo; sll+=a*a; srr+=b*b; slr+=a*b;
    mRe[i]=mo*mHan[i]; mIm[i]=0;
  }
  var rms=Math.sqrt(sq/n);
  if(pk>dronePeakHold) dronePeakHold=pk;
  var corr=(sll>1e-12&&srr>1e-12)?slr/Math.sqrt(sll*srr):0;
  var quiet=rms<1e-5;

  /* same window, same transform, same statistics as the source pass */
  mFFT.transform(mRe,mIm);
  var half=n>>1, cn=0,cd=0,lg=0;
  for(i=0;i<12;i++) droneChroma[i]*=0.94;
  for(k=1;k<half;k++){
    var mg=Math.sqrt(mRe[k]*mRe[k]+mIm[k]*mIm[k]);
    cn+=mHz[k]*mg; cd+=mg; lg+=Math.log(mg+1e-12);
    if(!quiet){var pc=mPC[k]; if(pc>=0) droneChroma[pc]+=mg;}
  }
  var am=cd/(half-1), gm=Math.exp(lg/(half-1));
  droneA={
    peak:dbOf(dronePeakHold), rms:dbOf(rms), crest:dbOf(pk)-dbOf(rms),
    cent: cd>0?cn/cd:NaN,
    flat: am>0?gm/am:NaN,
    corr: corr,
    key: keyOf(droneChroma),
    silent: quiet
  };
  renderAssay();
}

/* ---------- rendering ---------- */
var assay=kilnAssayTable(mrows, METRICS);   /* APKTable 'dronekiln-assay' (kiln-table.js) */
(function buildRows(){
  for(var i=0;i<12;i++){
    var d=document.createElement("div");
    d.className="pc";
    d.innerHTML='<div class="col"><div class="fill"></div><div class="mark"></div></div>'+
                '<span class="lab">'+PC[i]+'</span>';
    chromaBars.appendChild(d);
  }
})();

function fateOf(k){
  if(!srcA||!droneA||droneA.silent) return null;
  var d=droneA;
  if(k==="crest") return d.crest<srcA.crest-2 ? ["flattened","burn"] : ["held","keep"];
  if(k==="cent"){
    var r=d.cent/srcA.cent;
    return (r>0.65&&r<1.5) ? ["held","keep"] : [r>1?"brighter":"darker","shift"];
  }
  if(k==="flat") return d.flat>srcA.flat*1.5 ? ["noisier","burn"] : ["held","keep"];
  if(k==="corr") return Math.abs(d.corr)<Math.abs(srcA.corr)-0.15 ? ["widened","shift"] : ["held","keep"];
  if(k==="tempo") return ["dissolved","burn"];
  if(k==="key"){
    if(!d.key||!srcA.key) return null;
    return (d.key.pc===srcA.key.pc&&d.key.mode===srcA.key.mode) ? ["held","keep"] : ["drifted","shift"];
  }
  return null;
}

function renderAssay(){
  var s=srcA, d=droneA, live=d&&!d.silent;

  METRICS.forEach(function(m){
    var sv="—", dv="—";
    if(s){
      if(m.k==="peak") sv=dbTxt(s.peak);
      else if(m.k==="rms") sv=dbTxt(s.rms);
      else if(m.k==="crest") sv=isFinite(s.crest)?s.crest.toFixed(1)+" dB":"—";
      else if(m.k==="cent") sv=hzTxt(s.cent);
      else if(m.k==="flat") sv=flatTxt(s.flat);
      else if(m.k==="corr") sv=s.stereo?signed(s.corr,2):"mono";
      else if(m.k==="tempo") sv=s.tempo?(s.tempo.conf<1.6?"~":"")+Math.round(s.tempo.bpm)+" BPM":"none found";
      else if(m.k==="key") sv=s.key?s.key.name:"—";
    }
    if(live){
      if(m.k==="peak") dv=dbTxt(d.peak);
      else if(m.k==="rms") dv=dbTxt(d.rms);
      else if(m.k==="crest") dv=isFinite(d.crest)?d.crest.toFixed(1)+" dB":"—";
      else if(m.k==="cent") dv=hzTxt(d.cent);
      else if(m.k==="flat") dv=flatTxt(d.flat);
      else if(m.k==="corr") dv=signed(d.corr,2);
      else if(m.k==="tempo") dv="none";
      else if(m.k==="key") dv=d.key?d.key.name:"—";
    }
    var f=fateOf(m.k)||["—","none"];
    assay.set(m.k,sv,dv,!s,!live,f[0],f[1]);
  });
  assay.draw();

  /* chroma */
  var maxS=0,maxD=0,i;
  if(s) for(i=0;i<12;i++) if(s.chroma[i]>maxS) maxS=s.chroma[i];
  for(i=0;i<12;i++) if(droneChroma[i]>maxD) maxD=droneChroma[i];
  var kids=chromaBars.children;
  for(i=0;i<12;i++){
    var el=kids[i];
    var fill=el.firstChild.firstChild, mark=el.firstChild.children[1];
    fill.style.height=(maxS>0?(s.chroma[i]/maxS)*100:0).toFixed(1)+"%";
    if(live&&maxD>0){
      mark.style.opacity="1";
      mark.style.bottom="calc("+((droneChroma[i]/maxD)*100).toFixed(1)+"% - 1px)";
    } else {
      mark.style.opacity="0";
    }
    el.classList.toggle("tonic", !!(s&&s.key&&s.key.pc===i));
  }

  /* verdict */
  if(!s){
    verdictEl.classList.add("waiting");
    return;
  }
  verdictEl.classList.remove("waiting");
  var bits=[];
  if(s.key) bits.push("<em>"+s.key.name+"</em>");
  bits.push(s.tempo?Math.round(s.tempo.bpm)+" BPM":"no steady pulse");
  bits.push("centroid "+hzTxt(s.cent));
  var line="The song reads "+bits.join(" · ")+". ";
  if(live){
    var same=s.key&&d.key&&d.key.pc===s.key.pc&&d.key.mode===s.key.mode;
    line+="The drone reads "+(d.key?"<em>"+d.key.name+"</em>":"no clear key")+
          (same?" — the same chord":" — a different reading")+
          ", flatness "+flatTxt(s.flat)+" → "+flatTxt(d.flat)+
          ", correlation "+(s.stereo?signed(s.corr,2):"+1.00")+" → "+signed(d.corr,2)+
          ". The pitch came through; the pulse did not.";
  } else {
    line+="Press play to measure what comes out the other side.";
  }
  verdictEl.innerHTML=line;
}

/* ---------- derived facts, straight from the settings ---------- */
function renderFacts(){
  if(!factsEl) return;
  if(!engine||!ctx){factsEl.innerHTML="";return;}
  var sr=ctx.sampleRate, N=engine.N, half=engine.half;
  var st=readStretch(), win=engine.actualWindow();
  var f=[
    [half+" bins", "scattered per grain"],
    [(sr/N).toFixed(1)+" Hz", "bin width"],
    [(sr/half).toFixed(1)+" /s", "grains laid down"],
    [fmt(win*st), "reach of one window"]
  ];
  factsEl.innerHTML=f.map(function(x){
    return '<div class="fact"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';
  }).join("");
}

/* ---------- keyboard ---------- */
document.addEventListener("keydown",function(e){
  if(e.code==="Space" && !/INPUT|BUTTON|TEXTAREA/.test(e.target.tagName)){
    if(!playBtn.disabled){e.preventDefault();playing?stop():start();}
  }
});

refreshLabels();
})();
