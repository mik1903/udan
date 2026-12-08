import React, { useState } from 'react';
import { WebView } from 'react-native-webview';

export function BusinessCardPreview({ html, onPick, onElementChange }: { html: string; onPick?: (id: string) => void; onElementChange?: (id: string, x?: number, y?: number) => void }) {
  const [height, setHeight] = useState(onPick ? 400 : 220);
  const script = `(function(){
    function size(){ var content = document.getElementById('business-card'); if(content) window.ReactNativeWebView.postMessage(JSON.stringify({height: Math.ceil(content.getBoundingClientRect().height)})); }
    document.addEventListener('click', function(e){ var button=e.target.closest('[data-template]'); if(button){ window.ReactNativeWebView.postMessage(JSON.stringify({pick:button.dataset.template})); } });
    ${onElementChange ? `
    var active, sx, sy, ox, oy, width, moved;
    document.addEventListener('touchstart', function(e){
      var el=e.target.closest('[data-element]'); if(!el) return;
      active=el; moved=false; sx=e.touches[0].clientX; sy=e.touches[0].clientY;
      ox=parseFloat(el.style.getPropertyValue('--dx'))||0; oy=parseFloat(el.style.getPropertyValue('--dy'))||0;
      width=document.querySelector('.card-face').getBoundingClientRect().width;
      e.preventDefault();
    }, {passive:false});
    document.addEventListener('touchmove', function(e){ if(!active || !width) return; e.preventDefault();
      var dx=(e.touches[0].clientX-sx)*100/width, dy=(e.touches[0].clientY-sy)*100/width;
      if(Math.abs(dx)+Math.abs(dy)>0.5) moved=true;
      active.style.setProperty('--dx', Math.max(-100,Math.min(100,ox+dx))+'vw');
      active.style.setProperty('--dy', Math.max(-100,Math.min(100,oy+dy))+'vw');
    }, {passive:false});
    document.addEventListener('touchend', function(e){ if(active){
      var last=e.changedTouches && e.changedTouches[0];
      if(last && width){ var dx=(last.clientX-sx)*100/width, dy=(last.clientY-sy)*100/width;
        if(Math.abs(dx)+Math.abs(dy)>0.5){ moved=true; active.style.setProperty('--dx',Math.max(-100,Math.min(100,ox+dx))+'vw'); active.style.setProperty('--dy',Math.max(-100,Math.min(100,oy+dy))+'vw'); }
      }
      window.ReactNativeWebView.postMessage(JSON.stringify(moved ? {element:active.dataset.element,x:parseFloat(active.style.getPropertyValue('--dx')),y:parseFloat(active.style.getPropertyValue('--dy'))} : {element:active.dataset.element}));
    } active=null; });
    ` : ''}
    window.addEventListener('load', size); var content = document.getElementById('business-card'); if(content) new ResizeObserver(size).observe(content); size();
  })(); true;`;
  return <WebView key={onElementChange ? 'editing' : 'preview'} originWhitelist={['*']} source={{ html }} scrollEnabled={false}
    injectedJavaScript={script} onMessage={event => {
      try { const message = JSON.parse(event.nativeEvent.data); if (message.pick) onPick?.(message.pick); if (message.element) onElementChange?.(message.element, message.x, message.y); if (message.height > 0) setHeight(Math.ceil(message.height)); } catch {}
    }} style={{ width: '100%', height: Math.max(height, onPick ? 100 : 160), flex: 0, backgroundColor: 'transparent' }} />;
}
