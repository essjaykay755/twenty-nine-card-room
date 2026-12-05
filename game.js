'use strict';
const suits=['S','H','D','C'], symbols={S:'♠',H:'♥',D:'♦',C:'♣'}, suitNames={S:'spades',H:'hearts',D:'diamonds',C:'clubs'};
const ranks=['J','9','A','10','K','Q','8','7'], values=[3,2,1,1,0,0,0,0], people=['You','Bela','Mira','Ravi'];
const deck=suits.flatMap(s=>ranks.map((r,n)=>({id:r+s,s,r,n,v:values[n]})));
const cardById=id=>deck.find(c=>c.id===id);
const sort=arr=>arr.sort((a,b)=>suits.indexOf(a.s)-suits.indexOf(b.s)||a.n-b.n);
const team=p=>p%2, names=['You & Mira','Bela & Ravi'];
const red=s=>s==='H'||s==='D'?'red':'';
function winning(trick,trump){
  if(!trick.length)return null;
  const lead=trick[0].card.s, cls=c=>c.s===trump?2:c.s===lead?1:0;
  return trick.reduce((a,b)=>cls(b.card)>cls(a.card)||(cls(b.card)===cls(a.card)&&b.card.n<a.card.n)?b:a);
}
function allowed(hand,trick,trump,asked){
  if(!trick.length)return hand;
  const ofSuit=s=>hand.filter(c=>c.s===s), followers=ofSuit(trick[0].card.s);
  if(followers.length)return followers;
  const required=asked&&ofSuit(trump);
  return required&&required.length?required:hand;
}
function shuffled(){
  const set=[...deck];for(let i=set.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[set[i],set[j]]=[set[j],set[i]]}return set;
}
function demoDeal(){
  const initial=[['7S','JD','9D','JC'],['JS','JH','9H','7D'],['AS','9S','AD','AC'],['8S','AH','10H','9C']];
  const rest=[['10D','KD','10C','KC'],['10S','KS','KH','QH'],['QS','8H','QD','8D'],['7H','QC','8C','7C']];
  return initial.map((h,i)=>[...h,...rest[i]].map(cardById));
}
const engine={deck,winning,allowed,demoDeal};
if(typeof module!=='undefined')module.exports=engine;
if(typeof document!=='undefined'){
const app=document.querySelector('#app'), rules=document.querySelector('#rules');
let lastPlayed=null, lastHandKey='', g=null, epoch=0, timer=0, sound=false, audio, bonus=true, hint=false, restoreFocus=false, botDelay=430;
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const delay=(fn,ms=botDelay)=>{clearTimeout(timer);const ticket=epoch;timer=setTimeout(()=>{if(ticket===epoch)fn()},reduce()?Math.min(ms,95):ms)};
const btn=(txt,act,extra='',style='quiet')=>'<button class="'+style+'" data-act="'+act+'" '+extra+'>'+txt+'</button>';
const sp=s=>'<span class="'+red(s)+'">'+symbols[s]+'</span>';
const suitLabel=s=>symbols[s]+' '+suitNames[s];
function card(c,opt={}){
  const tag=opt.action?'button':'div';
  const accessible=opt.action?'aria-label="'+c.r+' of '+suitNames[c.s]+', '+c.v+' '+(c.v===1?'point':'points')+'"':'aria-hidden="true"';
  return '<'+tag+' class="card '+red(c.s)+(opt.suggest?' suggested':'')+'" '+accessible+
   (opt.action?' data-act="card" data-value="'+c.id+'" style="--i:'+opt.i+'" '+(opt.disabled?'disabled':''):'')+
   '><span class="corner">'+c.r+'<small>'+symbols[c.s]+'</small></span><span class="pip">'+symbols[c.s]+'</span><span class="corner">'+c.r+'<small>'+symbols[c.s]+'</small></span></'+tag+'>';
}
function ping(kind){
  if(!sound||!audio||audio.state!=='running')return;
  const now=audio.currentTime;
  (kind==='win'?[392,523.25,659.25]:kind==='trump'?[293.66,440]:[195.99]).forEach((hz,i)=>{
    const o=audio.createOscillator(),v=audio.createGain(),t=now+i*.075;o.type=kind==='tap'?'triangle':'sine';o.frequency.value=hz;v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.055,t+.014);v.gain.exponentialRampToValueAtTime(.001,t+.15);o.connect(v).connect(audio.destination);o.start(t);o.stop(t+.16);
  });
}
function home(moveFocus=false){
  clearTimeout(timer);epoch++;g=null;
  app.innerHTML='<section class="intro"><div class="intro-copy"><p class="eyebrow">THE CARD ROOM / ONE CLASSIC, FOUR SEATS</p><h1>Twenty-<br>Nine.</h1><p>Win the cards that count. Learn to bid, call trump and play with a partner in a classic South Asian card game.</p><div class="actions">'+btn('Start guided hand','guide','','primary')+btn('Play a practice match','practice')+'</div><div class="facts"><span><b>32</b> CARDS</span><span><b>4</b> PLAYERS</span><span><b>2</b> TEAMS</span></div></div><div class="art" aria-hidden="true">'+['AC','9S','JH'].map(id=>card(cardById(id))).join('')+'</div></section><div class="learn-tip"><span class="token">✦</span><p><b>First surprise:</b> the Jack beats the Nine, and the Nine beats the Ace. <a href="#rules" id="rules-link">See the card ranks</a>.</p></div><label class="settings"><input id="bonus" type="checkbox" '+(bonus?'checked':'')+'> Practice: award 1 point for the final trick</label>';
  if(moveFocus)app.querySelector('[data-act="guide"]').focus({preventScroll:true});
}
function start(guided,previous=null){
  lastPlayed=null;lastHandKey='';
  clearTimeout(timer);epoch++;hint=guided;
  const all=guided?demoDeal():(()=>{let d=shuffled();return Array.from({length:4},(_,i)=>d.slice(i*8,i*8+8))})();
  const first=guided?0:previous?(previous.first+1)%4:0;
  g={guided,all,hands:all.map(h=>sort(h.slice(0,4))),stage:'bid',turn:first,first,live:[true,true,true,true],bids:[null,null,null,null],target:0,bidder:null,trump:null,shown:false,asked:false,points:[0,0],match:[...(previous?.match||[0,0])],bonus:guided?true:bonus,number:(previous?.number||0)+1,trick:[],history:[],recent:[],result:null,revealNote:''};
  render();drive();
}
function estimate(h){
  const total=h.reduce((v,c)=>v+c.v,0);
  const best=Math.max(...suits.map(s=>h.filter(c=>c.s===s).reduce((a,c)=>a+c.v+1,0)));
  return Math.min(27,Math.max(0,Math.round(11+.67*total+.41*best)));
}
function trumpFor(h){
  return suits.reduce((a,b)=>trumpWeight(h,b)>trumpWeight(h,a)?b:a);
}
function trumpWeight(h,s){return h.filter(c=>c.s===s).reduce((a,c)=>a+2+c.v+(c.n===0?1:0),0)}
function log(line){g.recent.unshift(line);g.recent.length=Math.min(g.recent.length,4)}
function auction(amount){
  if(g.stage!=='bid'||!g.live[g.turn])return;
  const p=g.turn;
  if(amount===0){g.live[p]=false;g.bids[p]='Pass';log(people[p]+(p===0?' pass.':' passes.'))}
  else {
    if(amount<Math.max(16,g.target+1)||amount>28)return;
    g.target=amount;g.bidder=p;g.bids[p]='Bid '+amount;log(people[p]+(p===0?' bid ':' bids ')+amount+'.');
  }
  if(!g.live.some(Boolean)){g.stage='redeal';render();return}
  if(g.bidder!==null&&(g.live.filter(Boolean).length===1||g.target===28)){
    g.stage='trump';g.turn=g.bidder;render();drive();return;
  }
  for(let delta=1;delta<=4;delta++){const next=(p+delta)%4;if(g.live[next]&&next!==g.bidder){g.turn=next;break}}
  render();drive();
}
function choose(s){
  if(g.stage!=='trump'||!suits.includes(s)||!g.hands[g.bidder].some(c=>c.s===s))return;
  g.trump=s;g.hands=g.all.map(h=>sort([...h]));g.stage='play';g.turn=g.first;
  log((g.bidder===0?'You chose':people[g.bidder]+' chose')+' a secret trump. Four more cards are dealt.');render();drive();
}
function canReveal(){return g.stage==='play'&&!g.shown&&g.trick.length>0&&!g.hands[g.turn].some(c=>c.s===g.trick[0].card.s)}
function legal(){
  const cards=allowed(g.hands[g.turn],g.trick,g.shown?g.trump:null,g.asked);
  if(g.guided&&g.turn===0){
    if(!g.history.length&&!g.trick.length)return cards.filter(c=>c.id==='7S');
    if(g.history.length===1&&canReveal())return [];
  }
  return cards;
}
function reveal(){
  if(!canReveal())return;
  g.shown=true;g.asked=true;g.revealNote=(g.turn===0?'You called':people[g.turn]+' called')+' trump: '+suitLabel(g.trump)+'.';
  log(g.revealNote);ping('trump');render();
}
function aiCard(p){
  const cards=legal(), current=winning(g.trick,g.shown?g.trump:null);
  const cheap=(a,b)=>a.v-b.v||b.n-a.n;
  if(!current){
    if(g.guided&&p===1&&g.history.length===1&&cards.some(c=>c.id==='JH'))return cardById('JH');
    return [...cards].sort((a,b)=>a.n-b.n||a.v-b.v)[0];
  }
  if(team(current.p)===team(p))return [...cards].sort(g.trick.length===3?(a,b)=>b.v-a.v:cheap)[0];
  const wins=cards.filter(c=>winning([...g.trick,{p,card:c}],g.shown?g.trump:null).p===p);
  return (wins.length?wins:cards).slice().sort(cheap)[0];
}
function recommendation(){
  if(!g||g.stage!=='play'||g.turn!==0)return null;
  if(g.guided&&!g.history.length&&!g.trick.length)return legal().find(c=>c.id==='7S');
  return legal().length?aiCard(0):null;
}
function play(id){
  if(g.stage!=='play')return;
  const p=g.turn,c=legal().find(c=>c.id===id);if(!c)return;
  g.hands[p]=g.hands[p].filter(item=>item.id!==id);g.asked=false;lastPlayed=c.id;g.trick.push({p,card:c});ping('tap');
  if(g.trick.length===4){
    const w=winning(g.trick,g.shown?g.trump:null), last=g.history.length===7&&g.bonus;
    const count=g.trick.reduce((a,x)=>a+x.card.v,0)+(last?1:0);
    g.result={p:w.p,count,card:w.card,last};g.points[team(w.p)]+=count;
    g.history.push(g.result);g.stage='trick';g.turn=w.p;
    if(team(w.p)===0)ping('win');
  }else g.turn=(p+1)%4;
  render();drive();
}
function advance(){
  if(g.stage!=='trick')return;
  if(g.history.length===8){
    const biddingTeam=team(g.bidder);g.made=g.points[biddingTeam]>=g.target;
    g.match[biddingTeam]+=g.made?1:-1;
    g.matchOver=g.match.some(v=>Math.abs(v)>=6);
    g.stage='finish';render();return;
  }
  g.stage='play';g.trick=[];g.result=null;g.revealNote='';render();drive();
}
function drive(){
  if(!g)return;
  if(g.stage==='bid'&&g.turn!==0){delay(()=>{
    const min=Math.max(16,g.target+1);
    auction(!g.guided&&min<=estimate(g.hands[g.turn])?min:0);
  });return}
  if(g.stage==='trump'&&g.turn!==0){delay(()=>choose(trumpFor(g.hands[g.turn])));return}
  if(g.stage==='play'&&g.turn!==0){delay(()=>{
    const own=g.turn===g.bidder, current=winning(g.trick,null);
    if(canReveal()&&current&&team(current.p)!==team(g.turn)&&(own?g.hands[g.turn].some(c=>c.s===g.trump):g.trick.reduce((a,x)=>a+x.card.v,0)>=3||g.history.length>=3))reveal();
    play(aiCard(g.turn).id);
  })}
}
function seat(p){
  const role=['South','Rival','Partner','Rival'][p];
  const marker=g.stage==='bid'?g.bids[p]:(g.turn===p&&g.stage==='play'?'Playing':g.bidder===p?'Bid '+g.target:null);
  const active=g.turn===p&&['bid','play','trump'].includes(g.stage);
  const backs=p===0?'':'<span class="mini" aria-label="'+g.hands[p].length+' cards">'+Array.from({length:Math.min(8,g.hands[p].length)},()=>'<i></i>').join('')+'</span>';
  return '<div class="seat p'+p+(active?' active':'')+'"><b>'+people[p]+'</b><br>'+role+backs+'<em>'+(marker||'')+'</em></div>';
}
function sidebar(){
  let title='',body='',action='',label=g.guided?'GUIDED HAND':'PRACTICE MATCH';
  if(g.stage==='redeal'){title='Everybody passed';body='The next player opens a fresh deal. The match score stays the same.';action=btn('Redeal','next','','primary')}
  else if(g.stage==='bid'){
    if(g.turn===0){
      title=g.guided?'1 · Make the bid':'Your bid';
      body=g.guided?'You see only four cards. The Jack and Nine of diamonds make a strong start. Bid 16: you and Mira are promising at least 16 card points together.':'You’ve seen four cards. Bid card points for your team, not tricks. A Jack and Nine in the same suit are a strong reason to bid.';
      const lo=Math.max(16,g.target+1);
      if(g.guided)action=btn('Bid 16','bid','data-value="16"','primary');
      else action='<select id="bid-value" aria-label="Bid amount">'+Array.from({length:29-lo},(_,i)=>'<option>'+String(lo+i)+'</option>').join('')+'</select>'+btn('Bid','bid','','primary')+btn('Pass','pass');
    }else {title=people[g.turn]+' is bidding';body=g.target?'The current bid is '+g.target+'. Someone must raise or pass.':'The opening bid is 16 points.'}
  }else if(g.stage==='trump'){
    if(g.turn===0){
      title=g.guided?'2 · Choose trump':'Choose secret trump';
      body=g.guided?'Pick diamonds. Once revealed, a diamond beats any non-diamond. Until then, it acts like an ordinary suit.':'Pick a suit from your first four cards. Your opponents and partner won’t see it until someone asks.';
      action=suits.filter(s=>g.hands[0].some(c=>c.s===s)&&(!g.guided||s==='D')).map(s=>btn(symbols[s],'trump','data-value="'+s+'" aria-label="Choose '+suitNames[s]+'"','chip suit '+red(s))).join('');
    }else {title=people[g.bidder]+' is choosing';body='The trump suit stays hidden. You’ll get your other four cards next.'}
  }else if(g.stage==='play'){
    const lead=g.trick[0]?.card.s;
    if(g.turn!==0){
      title=people[g.turn]+' to play';body=lead?'The lead suit is '+suitLabel(lead)+'. Watch which cards players must follow with.':'The winner of the last trick leads. Watch the suit they choose.';
    }else if(!g.history.length&&!lead&&g.guided){
      title='3 · Lead a card';body='Play the 7 of spades for this example. Everyone with spades must follow. Watch who wins and gets to lead next.';
    }else if(canReveal()){
      title=g.guided?'4 · Call trump':'You’re out of '+suitNames[lead];
      body=g.guided&&g.history.length===1?'You’re out of '+suitNames[lead]+'. Tap Reveal trump to see how diamonds can win this trick. In practice you could discard instead.':'You have no '+suitNames[lead]+'. Discard freely or reveal trump. If you ask and hold trump, you must play one now.';
      action=btn('Reveal trump','reveal','','primary');
    }else if(g.asked){
      title='Trump is '+suitLabel(g.trump);body=legal().every(c=>c.s===g.trump)?'You called trump and hold '+suitNames[g.trump]+'. Play one of the highlighted legal cards.':'You called trump but don’t hold any. You may discard any card.';
    }else if(lead){
      const follow=g.hands[0].some(c=>c.s===lead);
      title=follow?'Follow '+suitLabel(lead):'Discard or trump';
      body=follow?'You have '+suitNames[lead]+', so you must follow. Remember: Jack beats Nine, then Ace.':'You have no '+suitNames[lead]+'. A revealed trump can win the trick, or you can discard.';
    }else {title='Lead any suit';body='You won the previous trick, so you choose the next lead. Cash in a strong card or save it to protect points later.'}
    if(g.turn===0)action+=btn(hint?'Hide hint':'Show hint','hint','aria-pressed="'+hint+'"');
  }else if(g.stage==='trick'){
    const r=g.result,trumped=g.shown&&r.card.s===g.trump&&g.trick[0].card.s!==g.trump;
    title=(r.p===0?'You win':people[r.p]+' wins')+' trick '+g.history.length;
    body=r.card.r+symbols[r.card.s]+' wins '+(trumped?'as a trump':'in the lead suit')+'. '+names[team(r.p)]+' collect '+r.count+' '+(r.count===1?'point':'points')+(r.last?', including the last-trick bonus.':'.');
    action=btn(g.history.length===8?'See results':'Next trick','advance','','primary');
  }
  const trump=g.shown?'Revealed: '+sp(g.trump)+' '+suitNames[g.trump]:g.trump?(g.bidder===0?'Your secret trump: '+sp(g.trump)+' '+suitNames[g.trump]:'Trump is hidden'):'Trump not chosen';
  return '<aside class="side"><p class="eyebrow">'+label+'</p><h2 tabindex="-1" id="turn-heading" aria-live="polite" aria-atomic="true">'+title+'</h2><p id="turn-help">'+body+'</p><div class="actions">'+action+'</div><div class="readout"><p><b>'+trump+'</b> · '+(g.bonus?'29':'28')+' points in play</p><p>J = 3 · 9 = 2 · A = 1 · 10 = 1</p>'+(g.recent[0]?'<p>'+g.recent[0]+'</p>':'')+'</div></aside>';
}
function resultScreen(){
  const bt=team(g.bidder), winner=g.matchOver?(g.match.findIndex(v=>v>=6)!==-1?g.match.findIndex(v=>v>=6):1-g.match.findIndex(v=>v<=-6)):null;
  app.innerHTML='<section class="finish"><p class="eyebrow">'+(g.guided?'LESSON COMPLETE':g.matchOver?'MATCH COMPLETE':'HAND '+g.number+' COMPLETE')+'</p><h2 tabindex="-1" id="turn-heading">'+(winner!==null?names[winner]+' win the match':g.made?'Contract made.':'Contract missed.')+'</h2><p>'+names[bt]+' bid '+g.target+' and took '+g.points[bt]+' card points. '+(g.made?'That earns +1 match point.':'That costs −1 match point.')+' Trump was '+suitLabel(g.trump)+'.</p><p><strong>You &amp; Mira: '+g.points[0]+' card points</strong> · Bela &amp; Ravi: '+g.points[1]+' card points<br>Match score: '+g.match.join(' / ')+'</p><ol class="summary">'+g.history.map((x,i)=>'<li>Trick '+(i+1)+' · '+people[x.p]+' · '+x.count+' pts</li>').join('')+'</ol><div class="actions">'+btn(g.guided?'Play a practice match':g.matchOver?'New match':'Deal next hand',g.guided||g.matchOver?'practice':'next','','primary')+btn('Back to card room','home')+'</div></section>';
}
function render(){
  const focus=document.activeElement?.dataset?.act, value=document.activeElement?.dataset?.value;
  if(g.stage==='finish'){resultScreen()}
  else{
    const handKey=g.hands[0].map(c=>c.id).join(',');const newDeal=handKey!==lastHandKey&&[4,8].includes(g.hands[0].length)&&(lastHandKey===''||g.hands[0].length===8);lastHandKey=handKey;
    const relevant=g.stage==='play'&&g.turn===0, legalIds=relevant?legal().map(c=>c.id):[], rec=hint?recommendation():null, lead=g.trick[0]?.card.s;
    app.innerHTML='<div class="game"><section class="game-left" aria-label="Card table"><div class="score"><div><small>YOU + MIRA · MATCH '+g.match[0]+'</small><strong>'+g.points[0]+' pts</strong></div><div class="contract"><small>'+(g.stage==='bid'?'AUCTION':'CONTRACT')+'</small><strong>'+(g.target?g.target+' · '+(g.bidder===0?'You':people[g.bidder]):'No bid yet')+'</strong></div><div><small>BELA + RAVI · MATCH '+g.match[1]+'</small><strong>'+g.points[1]+' pts</strong></div></div><div class="table"><div class="compass" aria-hidden="true">✧</div>'+people.map((_,i)=>seat(i)).join('')+g.trick.map(x=>'<div class="trickcard p'+x.p+(lastPlayed===x.card.id?' arriving':'')+(g.result?.p===x.p?' win':'')+'" role="img" aria-label="'+people[x.p]+' played '+x.card.r+' of '+suitNames[x.card.s]+'">'+card(x.card)+'</div>').join('')+'</div><div class="hand-area"><div class="hand-label"><b>Your hand · '+g.hands[0].length+' cards</b><span>'+(lead?'Lead: '+sp(lead):g.stage==='bid'?'First four cards':'Trick '+Math.min(8,g.history.length+(g.stage==='trick'?0:1))+'/8')+'</span></div><div class="hand'+(newDeal?' dealing':'')+'" aria-describedby="turn-help">'+g.hands[0].map((c,i)=>card(c,{action:true,i,disabled:!legalIds.includes(c.id),suggest:rec?.id===c.id})).join('')+'</div></div></section>'+sidebar()+'</div><div class="actions" style="padding:0 0 12px">'+btn('Leave table','leave')+'</div>';
  }
  lastPlayed=null;
  if(restoreFocus){
    restoreFocus=false;
    const same=[...app.querySelectorAll('[data-act]:not([disabled])')].find(el=>el.dataset.act===focus&&el.dataset.value===value);
    (same||document.querySelector('#turn-heading'))?.focus({preventScroll:true});
  }
}
app.addEventListener('change',e=>{if(e.target.id==='bonus')bonus=e.target.checked});
app.addEventListener('click',e=>{
  if(e.target.closest('#rules-link')){e.preventDefault();rules.showModal();return}
  const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
  const a=b.dataset.act;restoreFocus=e.detail===0;
  switch(a){
    case 'guide':start(true);break;
    case 'practice':start(false);break;
    case 'bid':if(g?.stage==='bid'&&g.turn===0)auction(Number(b.dataset.value||document.querySelector('#bid-value')?.value));break;
    case 'pass':if(g?.stage==='bid'&&g.turn===0)auction(0);break;
    case 'trump':if(g?.turn===0)choose(b.dataset.value);break;
    case 'reveal':if(g?.turn===0)reveal();break;
    case 'card':if(g?.turn===0)play(b.dataset.value);break;
    case 'advance':advance();break;
    case 'hint':hint=!hint;render();break;
    case 'next':if(g?.stage==='redeal'||g?.stage==='finish')start(false,g);break;
    case 'leave':
      restoreFocus=false;
      if(g&&confirm('Leave this table? The current match will end.'))home(true);
      break;
    case 'home':restoreFocus=false;home(true);break;
  }
});
document.querySelector('#rule').addEventListener('click',()=>rules.showModal());
document.querySelector('#sound').addEventListener('click',async e=>{
  const b=e.currentTarget;sound=!sound;
  if(sound){try{audio??=new (window.AudioContext||window.webkitAudioContext)();await audio.resume();ping('win')}catch{sound=false}}
  b.textContent=sound?'Sound on':'Sound off';b.setAttribute('aria-pressed',String(sound));
});
home();
}
