import {readFileSync,writeFileSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8').replace(/^\uFEFF/,'');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const official=r=>!r.draft&&!r.prerelease&&/^v\d+\.\d+\.\d+$/.test(r.tag_name);
const latest=JSON.parse(read('latest.json'));
const all=JSON.parse(read('releases.json')).filter(official);
const tag=latest.tag_name;
const name='VPace-Setup-'+tag.slice(1)+'.exe';
const asset=latest.assets.find(a=>a.name===name&&a.state==='uploaded'&&a.size>0);
if(!official(latest)||!asset||!['latest.json','latest.json.sig'].every(f=>latest.assets.some(a=>a.name===f&&a.state==='uploaded'))) throw Error('Incomplete release');
const base='https://github.com/SEVEN-XIAOEN/VPace-Releases/releases';
const log=[latest,...all.filter(r=>r.tag_name!==tag)].slice(0,3).map(r=>{
  const title=r.name.replace(/^VPace [\d.]+\s*·\s*/,'');
  const notes=(r.body||'').split('\n').filter(l=>l.startsWith('- ')).slice(0,2).map(l=>l.slice(2).replace(/[*`]/g,'')).join(' ');
  return '<article class="log"><div><b>'+r.tag_name+'</b><small>'+escape(r.published_at.slice(0,10))+'</small></div><div><h3>'+escape(title)+'</h3><p>'+escape(notes||'查看完整更新说明和下载附件。')+'</p><a href="'+base+'/tag/'+r.tag_name+'">查看发行说明 ↗</a></div></article>';
}).join('\n');
const path='docs/index.html';
const html=read(path).replace('class="btn primary download" href="'+base+'/latest"', 'class="btn primary download" href="'+base+'/download/'+tag+'/'+name+'"')
.replace('>最新正式版<','>'+tag+' · '+(asset.size/1048576).toFixed(1)+' MB<')
.replace(/<div id="releases">.*?<\/div>/,()=>'<div id="releases">'+log+'</div>');
if(!html.includes('/download/'+tag+'/'+name)||!html.includes('class="log"')) throw Error('Missing HTML anchors');
writeFileSync(path,html);
console.log('Site prepared for',tag,asset.size);
