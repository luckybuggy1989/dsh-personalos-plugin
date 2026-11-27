window.__ModuleLoader__.load({
  id: 'dsh-wave-analysis',
  factory: function (require) {
    const React = require('react');
    const h = React.createElement;
    const PERIODS = [
      ['60m', '小时（60分钟）'], ['day', '日线'], ['week', '周线'], ['month', '月线'],
    ];
    const css = {
      page: { color: 'var(--dsw-text-primary, #e8edf5)', padding: '12px 8px 28px', maxWidth: 1120, margin: '0 auto', fontFamily: 'system-ui, sans-serif' },
      row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 12 },
      control: { border: '1px solid #526071', background: 'var(--dsw-bg-secondary, #202a38)', color: 'inherit', borderRadius: 8, padding: '8px 10px', fontSize: 14 },
      button: { border: '1px solid #526071', background: '#263548', color: '#f5f7fa', borderRadius: 8, padding: '9px 12px', fontSize: 14 },
      help: { color: 'var(--dsw-text-secondary, #9eacbe)', fontSize: 13, lineHeight: 1.55 },
      chip: { border: '1px solid #39495e', borderRadius: 999, padding: '4px 9px', color: '#c9d7e8', fontSize: 12 },
    };
    function dateKey(x) { return String(x.time ?? x.day ?? x.date ?? ''); }
    function normalizeBars(input) {
      const raw = Array.isArray(input) ? input : input?.rows;
      if (!Array.isArray(raw) || raw.length < 2) throw Error('至少需要两根 OHLC K 线');
      const rows = raw.map(r => ({
        time: String(r.time ?? r.day ?? r.date ?? ''),
        open: Number(r.open), high: Number(r.high), low: Number(r.low), close: Number(r.close),
        volume: Number(r.volume ?? 0),
      }));
      for (let i = 0; i < rows.length; i++) {
        const b = rows[i];
        if (!b.time || ![b.open,b.high,b.low,b.close].every(Number.isFinite) || b.low <= 0 || b.high < Math.max(b.open,b.close) || b.low > Math.min(b.open,b.close)) throw Error(`第 ${i+1} 根 K 线字段无效`);
        if (i && b.time <= rows[i-1].time) throw Error('K 线必须按时间升序且不能重复');
      }
      return rows;
    }
    function pivotsFor(bars, threshold=5, minBars=2) {
      if (bars.length < 5) return { points: [], tail: null };
      const out=[]; let trend=0, extreme=bars[0], ei=0, anchor=bars[0], ai=0;
      for (let i=1;i<bars.length;i++) {
        const b=bars[i];
        if (trend >= 0) {
          if (b.high > extreme.high) { extreme=b; ei=i; }
          if (i>ei && (extreme.high-b.low)/extreme.high*100>=threshold && ei-ai>=minBars) {
            out.push({index:ei,time:dateKey(extreme),price:extreme.high,type:'high',label:`H${out.filter(p=>p.type==='high').length+1}`,confirmedAt:dateKey(b)});
            anchor=b; ai=i; extreme=b; ei=i; trend=-1; continue;
          }
        }
        if (trend <= 0) {
          if (b.low < extreme.low) { extreme=b; ei=i; }
          if (i>ei && (b.high-extreme.low)/extreme.low*100>=threshold && ei-ai>=minBars) {
            out.push({index:ei,time:dateKey(extreme),price:extreme.low,type:'low',label:`L${out.filter(p=>p.type==='low').length+1}`,confirmedAt:dateKey(b)});
            anchor=b; ai=i; extreme=b; ei=i; trend=1;
          }
        }
      }
      const tail={index:ei,time:dateKey(extreme),price:trend>=0?extreme.high:extreme.low,type:trend>=0?'candidate_high':'candidate_low'};
      return {points:out,tail};
    }
    function makeSvg(bars, symbol, timeframe, pivots, annotations, showVolume, showPivots) {
      const W=Math.max(760,Math.min(1400,bars.length*15)),H=490,left=68,right=24,top=48,bottom=58,volH=showVolume?76:0,gap=showVolume?16:0;
      const highs=bars.map(b=>b.high), lows=bars.map(b=>b.low), lo=Math.min(...lows), hi=Math.max(...highs), pad=(hi-lo)*.06||Math.max(1,hi*.02), min=lo-pad,max=hi+pad,range=max-min;
      const plotBottom=H-bottom-volH-gap,plotH=plotBottom-top,plotW=W-left-right,step=plotW/bars.length,cw=Math.max(2,Math.min(16,step*.62));
      const x=i=>left+(i+.5)*step, y=p=>top+(max-p)*plotH/range, maxV=Math.max(1,...bars.map(b=>b.volume||0)),vy=v=>plotBottom+gap+volH*(1-(v||0)/maxV);
      const children=[]; const add=(tag,props,key)=>children.push(h(tag,{...props,key}));
      add('rect',{x:0,y:0,width:W,height:H,fill:'#101827'},'bg');
      add('text',{x:left,y:26,fill:'#eff4fa',fontSize:17,fontWeight:700},'title',`${symbol || 'K线'} · ${timeframe} · ${bars.length} 根`);
      for(let i=0;i<6;i++){const yy=top+plotH*i/5,price=max-range*i/5;add('line',{x1:left,y1:yy,x2:W-right,y2:yy,stroke:'#2a394c',strokeWidth:1},`grid${i}`);add('text',{x:left-8,y:yy+4,textAnchor:'end',fill:'#aab8c9',fontSize:11},`price${i}`,price.toFixed(price<10?3:2));}
      bars.forEach((b,i)=>{const xx=x(i),yo=y(b.open),yc=y(b.close),color=b.close>=b.open?'#38c991':'#f1717b';add('line',{x1:xx,y1:y(b.high),x2:xx,y2:y(b.low),stroke:color,strokeWidth:1.3},`wick${i}`);add('rect',{x:xx-cw/2,y:Math.min(yo,yc),width:cw,height:Math.max(1,Math.abs(yc-yo)),fill:color},`body${i}`);if(showVolume)add('rect',{x:xx-cw/2,y:vy(b.volume),width:cw,height:Math.max(1,plotBottom+gap+volH-vy(b.volume)),fill:color,opacity:.55},`vol${i}`);});
      if(showVolume)add('text',{x:left,y:plotBottom+gap+12,fill:'#94a5ba',fontSize:10},'volume','VOLUME');
      const stride=Math.max(1,Math.ceil(bars.length/8));bars.forEach((b,i)=>{if(i%stride===0||i===bars.length-1)add('text',{x:x(i),y:H-24,textAnchor:'middle',fill:'#aab8c9',fontSize:10},`date${i}`,dateKey(b).replace('T',' ').slice(0,16));});
      if(showPivots){const p=pivots.points; if(p.length>1)add('polyline',{points:p.map(v=>`${x(v.index)},${y(v.price)}`).join(' '),fill:'none',stroke:'#ffd166',strokeWidth:1.5,strokeDasharray:'5 4'},'pivotline');p.forEach((v,i)=>{add('circle',{cx:x(v.index),cy:y(v.price),r:5,fill:'#ffd166',stroke:'#101827',strokeWidth:2},`piv${i}`);add('text',{x:x(v.index),y:y(v.price)+(v.type==='low'?19:-9),textAnchor:'middle',fill:'#ffe29a',fontSize:11},`pivlab${i}`,v.label);}); if(pivots.tail){const t=pivots.tail;add('circle',{cx:x(t.index),cy:y(t.price),r:4,fill:'none',stroke:'#f5b942',strokeDasharray:'3 2'},'tail');}}
      annotations.forEach((a,i)=>{if(a.index<0||a.index>=bars.length)return;const py=y(a.price);add('circle',{cx:x(a.index),cy:py,r:6,fill:'#69b7ff',stroke:'#101827',strokeWidth:2},`ann${i}`);add('text',{x:x(a.index)+8,y:py-8,fill:'#b8dcff',fontSize:12},`annlabel${i}`,a.label);});
      add('text',{x:W-right,y:H-7,textAnchor:'end',fill:'#74849a',fontSize:9},'foot','Research only · pivots require confirmation');
      return h('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:`0 0 ${W} ${H}`,width:W,height:H,style:{display:'block',maxWidth:'100%',height:'auto',background:'#101827',borderRadius:10,touchAction:'pan-x pan-y'}},children);
    }
    function ChartPanel() {
      const [bars,setBars]=React.useState([]),[source,setSource]=React.useState(''),[symbol,setSymbol]=React.useState(''),[timeframe,setTimeframe]=React.useState('day'),[text,setText]=React.useState(''),[error,setError]=React.useState(''),[label,setLabel]=React.useState('1'),[annotations,setAnnotations]=React.useState([]),[showPivots,setShowPivots]=React.useState(true),[showVolume,setShowVolume]=React.useState(true),[threshold,setThreshold]=React.useState(5),[chartRef,setChartRef]=React.useState(null);
      const pivots=React.useMemo(()=>bars.length? pivotsFor(bars,Number(threshold)||5):{points:[],tail:null},[bars,threshold]);
      function importValue(value){try{const parsed=typeof value==='string'?JSON.parse(value):value;const rows=normalizeBars(parsed);setBars(rows);setSymbol(parsed?.symbol||symbol||'');setSource(parsed?.source||'用户导入');if(PERIODS.some(p=>p[0]===parsed?.timeframe))setTimeframe(parsed.timeframe);setAnnotations([]);setError('');}catch(e){setError(e.message||'导入失败');}}
      async function onFile(e){const f=e.target.files?.[0];if(!f)return;try{importValue(await f.text());}catch(err){setError(err.message||'无法读取文件');}}
      function addAtClick(e){if(!chartRef||!bars.length)return;const svg=chartRef.querySelector('svg');if(!svg)return;const rect=svg.getBoundingClientRect(),viewX=(e.clientX-rect.left)/rect.width*Math.max(760,Math.min(1400,bars.length*15)),plotLeft=68,plotW=Math.max(760,Math.min(1400,bars.length*15))-68-24,ratio=(viewX-plotLeft)/plotW;const idx=Math.max(0,Math.min(bars.length-1,Math.round(ratio*(bars.length-1))));const b=bars[idx];setAnnotations(a=>[...a,{index:idx,time:dateKey(b),price:b.close,label:label||`P${a.length+1}`}]);}
      function saveSvg(){const svg=chartRef?.querySelector('svg');if(!svg)return;const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${symbol||'chart'}-${timeframe}-wave.svg`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
      function saveJson(){const body={symbol,timeframe,source,bars,detectedPivots:pivots.points,manualAnnotations:annotations};const blob=new Blob([JSON.stringify(body,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${symbol||'chart'}-${timeframe}-wave.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
      const last=bars.at(-1),first=bars[0],change=first&&last?(last.close/first.close-1)*100:null;
      return h('div',{style:css.page},
        h('h2',{style:{margin:'2px 0 4px',fontSize:21}},'多周期波浪图表'),
        h('div',{style:css.help},'导入行情插件返回的 K 线 JSON，查看小时、日、周、月图。点击图表可追加手工浪型点位；自动枢轴仅是候选。'),
        h('div',{style:{...css.row,marginTop:14}},h('label',{style:css.help},'周期'),h('select',{style:css.control,value:timeframe,onChange:e=>setTimeframe(e.target.value)},PERIODS.map(p=>h('option',{key:p[0],value:p[0]},p[1]))),h('input',{style:{...css.control,minWidth:110,flex:'1 1 120px'},value:symbol,onChange:e=>setSymbol(e.target.value),placeholder:'代码 / 名称'}),h('label',{style:{...css.control,cursor:'pointer'}},'导入 JSON',h('input',{type:'file',accept:'.json,application/json',onChange:onFile,style:{display:'none'}}))),
        h('div',{style:css.row},h('input',{style:{...css.control,flex:'1 1 250px'},value:source,onChange:e=>setSource(e.target.value),placeholder:'行情来源，例如 Eastmoney / 同花顺导出'}),h('label',{style:css.help},'反转阈值 %'),h('input',{style:{...css.control,width:70},type:'number',min:0.5,max:30,step:0.5,value:threshold,onChange:e=>setThreshold(e.target.value)}),h('label',{style:{...css.chip,cursor:'pointer'}},h('input',{type:'checkbox',checked:showPivots,onChange:e=>setShowPivots(e.target.checked)}),' 枢轴'),h('label',{style:{...css.chip,cursor:'pointer'}},h('input',{type:'checkbox',checked:showVolume,onChange:e=>setShowVolume(e.target.checked)}),' 成交量')),
        h('div',{style:{...css.row,alignItems:'stretch'}},h('textarea',{style:{...css.control,flex:'1 1 280px',minHeight:72,resize:'vertical',fontFamily:'monospace',fontSize:12},value:text,onChange:e=>setText(e.target.value),placeholder:'也可粘贴 ashare_kline_fetch 返回的完整 JSON 或 rows 数组'}),h('button',{style:css.button,onClick:()=>importValue(text)},'载入数据')),
        error?h('div',{role:'alert',style:{color:'#ff929b',margin:'6px 0 12px'}},error):null,
        bars.length?h('div',null,
          h('div',{style:{...css.row,marginTop:8}},h('span',{style:css.chip},`${bars.length} 根 K`),h('span',{style:css.chip},`${first.time} — ${last.time}`),h('span',{style:css.chip},`区间 ${change>=0?'+':''}${change.toFixed(2)}%`),h('span',{style:css.chip},`确认枢轴 ${pivots.points.length}`)),
          h('div',{style:{overflowX:'auto',border:'1px solid #34445a',borderRadius:10,background:'#101827'},ref:setChartRef,onClick:addAtClick,title:'点击图表添加手工浪型点位'},makeSvg(bars,symbol,timeframe,pivots,annotations,showVolume,showPivots)),
          h('div',{style:{...css.row,marginTop:10}},h('input',{style:{...css.control,width:100},value:label,onChange:e=>setLabel(e.target.value),placeholder:'标注，如 1 / A'}),h('span',{style:css.help},'点图后按该标签记录当前位置收盘价'),h('button',{style:css.button,onClick:saveSvg},'导出 SVG 图'),h('button',{style:css.button,onClick:saveJson},'导出分析 JSON')),
          annotations.length?h('div',{style:{...css.row,alignItems:'flex-start'}},h('span',{style:css.help},'手工浪型点：'),...annotations.map((a,i)=>h('button',{key:`rm${i}`,style:{...css.chip,background:'transparent',cursor:'pointer'},onClick:()=>setAnnotations(xs=>xs.filter((_,j)=>j!==i))},`${a.label} ${a.time} @ ${a.price} ×`))):null,
          h('div',{style:{...css.help,marginTop:8}},`自动枢轴使用 ${threshold}% 反转和 2 根 K 最小间隔；每个点须等反向波动确认后才标记。末端波峰/波谷尚未确认。图表时间与行情源时区保持原样。`),
        ):h('div',{style:{marginTop:14,padding:18,border:'1px dashed #526071',borderRadius:10,...css.help}},'还没有 K 线。可先让行情插件调用 ashare_kline_fetch，选择 60m、day、week 或 month，再将返回的 JSON 粘贴到上方，或保存为 JSON 文件导入。'),
      );
    }
    return {
      inject: ['slots'],
      apply: function (ctx) {
        ctx.slots.inject('settings.section', function () {
          return ctx.slots.register({ name: 'settings.section', id: 'dsh-wave-analysis-chart', order: 80, label: '波浪图表' }, ChartPanel);
        });
      },
    };
  },
});
