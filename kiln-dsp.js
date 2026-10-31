// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/*
 * THE KILN'S NUMERIC CORE — FFT, the Paulstretch Stretcher and the assay math
 * (pitch class, Krumhansl–Schmuckler key, onset-envelope tempo).
 *
 * No DOM, no Web Audio, no build. It is a classic script, not an ES module, so
 * index.html still opens from disk (file:// refuses module imports); it sets
 * `KilnDSP` on the page and `module.exports` under node, where
 * tests/dsp.test.mjs loads this same file. index.html's AudioWorklet is still
 * assembled from these very functions (FFT.toString(), Stretcher.prototype.*),
 * so there is one kiln, not two: anything the Stretcher calls must be on FFT
 * or the Stretcher itself.
 */
(function(root){
"use strict";

/* ============================ FFT ============================ */
function FFT(n){
  this.n=n;
  var levels=Math.round(Math.log(n)/Math.LN2);
  this.rev=new Uint32Array(n);
  for(var i=0;i<n;i++){var x=i,r=0;for(var j=0;j<levels;j++){r=(r<<1)|(x&1);x>>=1;}this.rev[i]=r>>>0;}
  this.cos=new Float64Array(n>>1); this.sin=new Float64Array(n>>1);
  for(var k=0;k<(n>>1);k++){this.cos[k]=Math.cos(2*Math.PI*k/n);this.sin[k]=Math.sin(2*Math.PI*k/n);}
}
FFT.prototype.transform=function(re,im){
  var n=this.n,rev=this.rev,co=this.cos,si=this.sin,i,j,t;
  for(i=0;i<n;i++){j=rev[i];if(j>i){t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(var size=2;size<=n;size<<=1){
    var half=size>>1, step=n/size;
    for(i=0;i<n;i+=size){
      for(j=i,k=0;j<i+half;j++,k+=step){
        var l=j+half, c=co[k], s=si[k];
        var tre=re[l]*c+im[l]*s, tim=-re[l]*s+im[l]*c;
        re[l]=re[j]-tre; im[l]=im[j]-tim;
        re[j]+=tre; im[j]+=tim;
      }
    }
  }
  var k;
};

/* ======================= Paulstretch core ======================= */
function Stretcher(sampleRate, buffer){
  this.sr=sampleRate;
  this.ch=Math.min(2,buffer.numberOfChannels);
  this.src=[];
  for(var c=0;c<this.ch;c++) this.src.push(buffer.getChannelData(c));
  this.len=buffer.length;
  this.stretch=32;
  this.smear=0.9;
  this.pos=0;              // fractional read head in source samples
  this.queue=[[],[]];      // per-channel chunk queues
  this.qOff=0;
  this.qLen=0;
  this.setWindow(0.25);
}
Stretcher.prototype.setWindow=function(sec){
  var target=Math.max(256, Math.min(65536, sec*this.sr));
  var n=1<<Math.round(Math.log(target)/Math.LN2);
  if(n===this.N) return;
  this.N=n; this.half=n>>1;
  this.fft=new FFT(n);
  this.win=new Float64Array(n);
  for(var i=0;i<n;i++){
    var x=(2*i/(n-1))-1;              // -1 .. 1
    this.win[i]=Math.pow(1-x*x,1.25); // Paulstretch bell
  }
  this.re=new Float64Array(n);
  this.im=new Float64Array(n);
  this.tail=[];
  for(var c=0;c<this.ch;c++) this.tail.push(new Float64Array(this.half));
  this.queue=[[],[]]; this.qOff=0; this.qLen=0;
};
Stretcher.prototype.actualWindow=function(){return this.N/this.sr;};
Stretcher.prototype.seek=function(frac){
  this.pos=Math.max(0,Math.min(0.999,frac))*this.len;
  for(var c=0;c<this.ch;c++) this.tail[c].fill(0);
  this.queue=[[],[]]; this.qOff=0; this.qLen=0;
};
Stretcher.prototype.grain=function(){
  var n=this.N, half=this.half, win=this.win, re=this.re, im=this.im;
  var smear=this.smear, PI=Math.PI, len=this.len;
  var base=this.pos;
  for(var c=0;c<this.ch;c++){
    var d=this.src[c], i, s;
    for(i=0;i<n;i++){
      var p=base+i;
      if(p>=len) p-=len*Math.floor(p/len);   // loop the source
      var i0=p|0, fr=p-i0, i1=i0+1; if(i1>=len) i1=0;
      s=d[i0]*(1-fr)+d[i1]*fr;
      re[i]=s*win[i]; im[i]=0;
    }
    this.fft.transform(re,im);
    // magnitude kept, phase scattered; rebuild a Hermitian spectrum
    for(var k=1;k<half;k++){
      var a=re[k], b=im[k];
      var mag=Math.sqrt(a*a+b*b);
      var ph;
      if(smear>=1) ph=Math.random()*2*PI;
      else ph=Math.atan2(b,a)+(Math.random()*2-1)*PI*smear;
      var rr=mag*Math.cos(ph), ii=mag*Math.sin(ph);
      re[k]=rr; im[k]=ii;
      re[n-k]=rr; im[n-k]=-ii;
    }
    im[0]=0; im[half]=0;
    this.fft.transform(im,re);              // real part of the inverse lands in re
    var inv=1/n, tail=this.tail[c];
    var out=new Float32Array(half);
    for(i=0;i<half;i++) out[i]=tail[i]+re[i]*inv*win[i];
    for(i=0;i<half;i++) tail[i]=re[half+i]*inv*win[half+i];
    this.queue[c].push(out);
  }
  this.qLen+=half;
  this.pos+=half/this.stretch;
  if(this.pos>=len) this.pos-=len;
};
Stretcher.prototype.pull=function(outs,frames){
  while(this.qLen<frames) this.grain();
  var written=0;
  while(written<frames){
    var chunkLen=this.queue[0][0].length;
    var take=Math.min(frames-written, chunkLen-this.qOff);
    for(var c=0;c<outs.length;c++){
      var src=this.queue[Math.min(c,this.ch-1)][0];
      var dst=outs[c];
      for(var i=0;i<take;i++) dst[written+i]=src[this.qOff+i];
    }
    this.qOff+=take; written+=take; this.qLen-=take;
    if(this.qOff>=chunkLen){
      for(var c2=0;c2<this.ch;c2++) this.queue[c2].shift();
      this.qOff=0;
    }
  }
};

/* ============================ Assay math ============================ */
var PC=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
var KS_MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
var KS_MIN=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];

function pcOfHz(f){
  if(f<55||f>2200) return -1;
  return ((Math.round(12*Math.log(f/440)/Math.LN2)%12)+21)%12;
}

/* Krumhansl-Schmuckler: correlate the profile against all 24 key templates */
function keyOf(chroma){
  var i,r,m,mean=0,tot=0;
  for(i=0;i<12;i++){mean+=chroma[i];tot+=chroma[i];}
  if(tot<=0) return null;
  mean/=12;
  var best=null;
  for(r=0;r<12;r++){
    for(m=0;m<2;m++){
      var prof=m?KS_MIN:KS_MAJ, pm=0;
      for(i=0;i<12;i++) pm+=prof[i];
      pm/=12;
      var sn=0,d1=0,d2=0;
      for(i=0;i<12;i++){
        var x=chroma[(r+i)%12]-mean, y=prof[i]-pm;
        sn+=x*y; d1+=x*x; d2+=y*y;
      }
      var c=(d1>0&&d2>0)?sn/Math.sqrt(d1*d2):0;
      if(!best||c>best.c) best={c:c,pc:r,mode:m};
    }
  }
  return {pc:best.pc, mode:best.mode, conf:best.c,
          name:PC[best.pc]+(best.mode?" minor":" major")};
}

/* autocorrelation of the onset envelope */
function tempoOf(flux,frameRate){
  var n=flux.length,i;
  if(n<80||!isFinite(frameRate)) return null;
  var pre=new Float64Array(n+1);
  for(i=0;i<n;i++) pre[i+1]=pre[i]+flux[i];
  var w=Math.max(4,Math.round(frameRate*0.5));
  var env=new Float64Array(n);
  for(i=0;i<n;i++){
    var a=Math.max(0,i-w), b=Math.min(n,i+w+1);
    env[i]=Math.max(0,flux[i]-(pre[b]-pre[a])/(b-a));
  }
  var lagLo=Math.max(2,Math.round(frameRate*60/200));
  var lagHi=Math.min(n-4,Math.round(frameRate*60/50));
  if(lagHi<=lagLo) return null;
  var best=-1,bestLag=0,tot=0,cnt=0;
  for(var lag=lagLo;lag<=lagHi;lag++){
    var sum=0;
    for(i=0;i+lag<n;i++) sum+=env[i]*env[i+lag];
    sum/=(n-lag);
    tot+=sum; cnt++;
    if(sum>best){best=sum;bestLag=lag;}
  }
  if(bestLag<=0||best<=0) return null;
  var bpm=60*frameRate/bestLag;
  while(bpm<70) bpm*=2;
  while(bpm>180) bpm/=2;
  return {bpm:bpm, conf: tot>0 ? best/(tot/cnt) : 0};
}

/* the demo phrase: [Hz, start s, length s] — a short D minor 9 figure (index.html renders it offline) */
var DEMO_NOTES=[
    [146.83,0.0,2.6],[220.00,0.35,2.4],[349.23,0.7,2.2],[523.25,1.05,2.0],[659.25,1.4,2.4],
    [130.81,2.9,2.6],[196.00,3.25,2.4],[329.63,3.6,2.2],[493.88,3.95,2.6],
    [174.61,5.2,1.8],[261.63,5.5,1.7]
];

var KilnDSP={FFT:FFT, Stretcher:Stretcher, PC:PC, KS_MAJ:KS_MAJ, KS_MIN:KS_MIN,
  pcOfHz:pcOfHz, keyOf:keyOf, tempoOf:tempoOf, DEMO_NOTES:DEMO_NOTES};
if(typeof module==="object" && module.exports) module.exports=KilnDSP;
else root.KilnDSP=KilnDSP;
})(typeof globalThis!=="undefined" ? globalThis : this);
