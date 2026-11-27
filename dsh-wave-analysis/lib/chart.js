const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const n=(v,name)=>{if(!Number.isFinite(v))throw Error(`INVALID_${name.toUpperCase()}`);return v;};

export function validateChartBars(bars){
 if(!Array.isArray(bars)||bars.length<2||bars.length>3000)throw Error('CHART_REQUIRES_2_TO_3000_BARS');
 let prior='';
 for(const b of bars){const time=String(b.time??b.day??'');if(!time||time<=prior)throw Error('CHART_BARS_MUST_HAVE_ORDERED_TIME');prior=time;
  const o=n(b.open,'open'),h=n(b.high,'high'),l=n(b.low,'low'),c=n(b.close,'close');if(l<=0||h<Math.max(o,c)||l>Math.min(o,c))throw Error('INVALID_CHART_OHLC');
  if(b.volume!=null&&(!Number.isFinite(b.volume)||b.volume<0))throw Error('INVALID_CHART_VOLUME');
 }
 return true;
}

export function renderCandlestickSvg({symbol='MARKET',timeframe='day',bars,pivots=[],annotations=[],width=1100,height=620}){
 validateChartBars(bars);if(!Number.isInteger(width)||width<600||width>2400||!Number.isInteger(height)||height<360||height>1600)throw Error('CHART_DIMENSIONS_OUT_OF_RANGE');
 const left=72,right=28,top=60,bottom=76,volumeH=Math.round(height*.18),gap=18,priceBottom=height-bottom-volumeH-gap,plotW=width-left-right,plotH=priceBottom-top;
 const highs=bars.map(b=>b.high),lows=bars.map(b=>b.low),lo=Math.min(...lows),hi=Math.max(...highs),pad=(hi-lo)*.06||Math.max(1,hi*.02),min=lo-pad,max=hi+pad,range=max-min;
 const x=i=>left+(i+.5)*plotW/bars.length,y=p=>top+(max-p)*plotH/range;
 const maxV=Math.max(1,...bars.map(b=>Number(b.volume)||0)),vy=v=>priceBottom+gap+volumeH*(1-(Number(v)||0)/maxV),step=plotW/bars.length,cw=Math.max(2,Math.min(15,step*.62));
 const grid=Array.from({length:6},(_,i)=>{const yy=top+plotH*i/5,price=max-range*i/5;return `<line x1="${left}" y1="${yy}" x2="${width-right}" y2="${yy}" stroke="#263448"/><text x="${left-9}" y="${yy+4}" text-anchor="end" fill="#a9b8ca" font-size="12">${price.toFixed(price<10?3:2)}</text>`}).join('');
 const candles=bars.map((b,i)=>{const xx=x(i),yo=y(b.open),yc=y(b.close),yh=y(b.high),yl=y(b.low),up=b.close>=b.open,color=up?'#32c48d':'#f06d78',body=Math.max(1,Math.abs(yc-yo)),v=Number(b.volume)||0;return `<g><line x1="${xx}" y1="${yh}" x2="${xx}" y2="${yl}" stroke="${color}" stroke-width="1.3"/><rect x="${xx-cw/2}" y="${Math.min(yo,yc)}" width="${cw}" height="${body}" fill="${color}"/><rect x="${xx-cw/2}" y="${vy(v)}" width="${cw}" height="${Math.max(1,priceBottom+gap+volumeH-vy(v))}" fill="${color}" opacity=".62"/></g>`}).join('');
 const stride=Math.max(1,Math.ceil(bars.length/8)),ticks=bars.map((b,i)=>i%stride===0||i===bars.length-1?`<text x="${x(i)}" y="${height-32}" text-anchor="middle" fill="#a9b8ca" font-size="11">${esc(String(b.time??b.day).replace('T',' ').slice(0,16))}</text>`:'').join('');
 const validPivots=pivots.filter(p=>Number.isInteger(p.index)&&p.index>=0&&p.index<bars.length&&Number.isFinite(p.price));
 const pivotLine=validPivots.map((p,i)=>`${i?'L':'M'} ${x(p.index)} ${y(p.price)}`).join(' ');
 const psvg=validPivots.map((p,i)=>`<g><circle cx="${x(p.index)}" cy="${y(p.price)}" r="5" fill="#ffd166" stroke="#111827" stroke-width="2"/><text x="${x(p.index)}" y="${y(p.price)+(p.type==='low'?20:-10)}" text-anchor="middle" fill="#ffe29a" font-size="12">${esc(p.label||`P${i+1}`)}</text></g>`).join('');
 const asvg=annotations.filter(a=>Number.isInteger(a.index)&&a.index>=0&&a.index<bars.length&&Number.isFinite(a.price)).map(a=>`<g><circle cx="${x(a.index)}" cy="${y(a.price)}" r="6" fill="#76b7ff" stroke="#101827" stroke-width="2"/><text x="${x(a.index)+8}" y="${y(a.price)-8}" fill="#b8dcff" font-size="13">${esc(a.label||'标注')}</text></g>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(symbol)} ${esc(timeframe)} K线及浪型图"><rect width="100%" height="100%" fill="#101827"/><text x="${left}" y="28" fill="#f0f5fb" font-size="18" font-weight="700">${esc(symbol)} · ${esc(timeframe)} · K线 / 波浪结构</text><text x="${left}" y="47" fill="#93a4b8" font-size="11">${bars.length} bars · ${esc(String(bars[0].time??bars[0].day))} — ${esc(String(bars.at(-1).time??bars.at(-1).day))}</text>${grid}<line x1="${left}" y1="${priceBottom+gap}" x2="${width-right}" y2="${priceBottom+gap}" stroke="#516174"/><text x="${left}" y="${priceBottom+gap+13}" fill="#9eb0c6" font-size="11">VOLUME</text>${candles}${validPivots.length>1?`<path d="${pivotLine}" fill="none" stroke="#ffd166" stroke-width="1.5" stroke-dasharray="5 4"/>`:''}${psvg}${asvg}${ticks}<text x="${width-right}" y="${height-10}" text-anchor="end" fill="#687b92" font-size="10">Research chart · pivots are hypotheses</text></svg>`;
}
