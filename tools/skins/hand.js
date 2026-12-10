// 手繪筆觸：用低頻雜訊把輪廓推成柔和的波浪（每個圖示不同 seed）；臉（g.fc）不抖，保持端正
function handDrawn(svg, seed, strength, freq = 0.035) {
  if (!strength) return svg;
  const id = `hd${seed}x${String(strength).replace('.', '_')}`;
  const faces = [];
  const body = svg.replace(/<g class="fc">[\s\S]*?<\/g>/g, m => { faces.push(m); return ''; });
  return body.replace(/<svg viewBox="0 0 48 48">/, `<svg viewBox="0 0 48 48"><defs><filter id="${id}" x="-8%" y="-8%" width="116%" height="116%">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="1" seed="${seed}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/></filter></defs><g filter="url(#${id})">`)
    .replace(/<\/svg>$/, '</g>' + faces.join('') + '</svg>');
}
module.exports = { handDrawn };
